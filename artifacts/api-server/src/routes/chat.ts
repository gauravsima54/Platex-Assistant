import { Router, type IRouter } from "express";
import { eq, count, sql } from "drizzle-orm";
import { db, conversationsTable, messagesTable } from "@workspace/db";
import {
  SendMessageBody,
  SendMessageResponse,
  GetMessagesParams,
  GetMessagesResponse,
  GetStatsResponse,
} from "@workspace/api-zod";
import {
  checkOnlineStatus,
  searchDuckDuckGo,
  shouldSearchForQuery,
  formatSearchSnippet,
} from "../lib/search";
import { buildSystemPrompt } from "../lib/personas";
import { callLocalLLM } from "../lib/llm";
import type { ChatMessage } from "../lib/llm";

const router: IRouter = Router();

// GET /conversations/:id/messages
router.get("/conversations/:id/messages", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetMessagesParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: "Invalid conversation ID" });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, params.data.id))
    .orderBy(messagesTable.createdAt);

  const result = GetMessagesResponse.parse(
    messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
  );

  res.json(result);
});

// POST /chat — hybrid AI message handler
router.post("/chat", async (req, res): Promise<void> => {
  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { content, conversationId, personaId, forceOffline } = parsed.data;

  // Guard against NaN / non-integer IDs that pass Zod's number check
  if (!Number.isFinite(conversationId) || conversationId <= 0) {
    res.status(400).json({ error: "Invalid conversationId" });
    return;
  }

  // Validate the conversation exists
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, Math.trunc(conversationId)));

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // ── Step 1: Check connectivity first so user message gets the right mode ──
  const online = forceOffline ? false : await checkOnlineStatus();
  const mode = online ? "online" : "offline";

  // ── Step 2: Persist the user message (with correct mode) ─────────────────
  await db.insert(messagesTable).values({
    conversationId,
    role: "user",
    content,
    mode,
    searchUsed: false,
  });

  // ── Step 3: Optionally fetch live search data ────────────────────────────
  let searchUsed = false;
  let searchQuery: string | null = null;
  let searchSnippet: string | null = null;

  if (online && shouldSearchForQuery(content)) {
    try {
      const searchResult = await searchDuckDuckGo(content, 3);
      if (searchResult.results.length > 0) {
        searchUsed = true;
        searchQuery = searchResult.query;
        searchSnippet = formatSearchSnippet(searchResult);
        req.log.info({ query: searchQuery }, "Injecting live search data into prompt");
      }
    } catch (err) {
      // Non-fatal: continue without search context
      req.log.warn({ err }, "DuckDuckGo search failed, continuing without live data");
    }
  }

  // ── Step 4: Build message history for the LLM ────────────────────────────
  // Fetch AFTER inserting the user message so it's included in context
  const priorMessages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversationId))
    .orderBy(messagesTable.createdAt)
    .limit(20); // cap history to last 20 messages to control context size

  const activePersonaId = personaId ?? conv.personaId ?? "professional";
  const systemPrompt = buildSystemPrompt(
    activePersonaId,
    searchUsed && searchQuery && searchSnippet
      ? { query: searchQuery, snippet: searchSnippet }
      : null,
  );

  const llmMessages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...priorMessages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
  ];

  // ── Step 5: Call the LLM (local engine or mock) ──────────────────────────
  let llmContent: string;
  let llmProvider: string;

  try {
    const llmResponse = await callLocalLLM(llmMessages);
    llmContent = llmResponse.content;
    llmProvider = llmResponse.provider;
  } catch (err) {
    // callLocalLLM already falls back to mock internally, but guard here too
    req.log.error({ err }, "Unexpected LLM failure");
    llmContent =
      "I encountered an internal error while generating a response. Please try again.";
    llmProvider = "error";
  }

  req.log.info({ provider: llmProvider, mode, searchUsed }, "AI response generated");

  // ── Step 6: Persist the assistant message ───────────────────────────────
  const [assistantMessage] = await db
    .insert(messagesTable)
    .values({
      conversationId,
      role: "assistant",
      content: llmContent,
      mode,
      searchUsed,
      searchQuery,
      searchSnippet,
    })
    .returning();

  // Keep conversation.updatedAt current and record last-used persona
  await db
    .update(conversationsTable)
    .set({ updatedAt: new Date(), personaId: activePersonaId })
    .where(eq(conversationsTable.id, conversationId));

  const result = SendMessageResponse.parse({
    message: {
      ...assistantMessage,
      createdAt: assistantMessage.createdAt.toISOString(),
    },
    mode,
    searchUsed,
    searchQuery,
    searchSnippet,
  });

  res.json(result);
});

// GET /stats — usage summary
router.get("/stats", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      totalConversations: count(sql`DISTINCT ${conversationsTable.id}`),
      totalMessages: count(messagesTable.id),
      onlineMessages: count(
        sql`CASE WHEN ${messagesTable.mode} = 'online' THEN 1 END`,
      ),
      offlineMessages: count(
        sql`CASE WHEN ${messagesTable.mode} = 'offline' THEN 1 END`,
      ),
      searchesPerformed: count(
        sql`CASE WHEN ${messagesTable.searchUsed} = true THEN 1 END`,
      ),
    })
    .from(conversationsTable)
    .leftJoin(messagesTable, eq(messagesTable.conversationId, conversationsTable.id));

  // count() always returns a row even on an empty table, but guard for safety
  const stats = rows[0] ?? {
    totalConversations: 0,
    totalMessages: 0,
    onlineMessages: 0,
    offlineMessages: 0,
    searchesPerformed: 0,
  };

  res.json(GetStatsResponse.parse(stats));
});

export default router;
