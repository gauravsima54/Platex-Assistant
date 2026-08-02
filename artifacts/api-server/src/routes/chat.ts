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
  const params = GetMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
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

  // Validate the conversation exists
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId));

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // ── Step 1: Persist the user message ────────────────────────────────────
  const [userMessage] = await db
    .insert(messagesTable)
    .values({
      conversationId,
      role: "user",
      content,
      mode: "offline",
      searchUsed: false,
    })
    .returning();

  // ── Step 2: Check connectivity ───────────────────────────────────────────
  const online = forceOffline ? false : await checkOnlineStatus();
  const mode = online ? "online" : "offline";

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
      req.log.warn({ err }, "Search failed, continuing without live data");
    }
  }

  // ── Step 4: Build message history for the LLM ──────────────────────────
  const priorMessages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversationId))
    .orderBy(messagesTable.createdAt)
    .limit(20); // cap history to last 20 messages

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

  // ── Step 5: Call the local LLM ──────────────────────────────────────────
  const llmResponse = await callLocalLLM(llmMessages);

  req.log.info(
    { provider: llmResponse.provider, mode, searchUsed },
    "AI response generated",
  );

  // ── Step 6: Persist the assistant message ───────────────────────────────
  const [assistantMessage] = await db
    .insert(messagesTable)
    .values({
      conversationId,
      role: "assistant",
      content: llmResponse.content,
      mode,
      searchUsed,
      searchQuery,
      searchSnippet,
    })
    .returning();

  // Update conversation timestamp
  await db
    .update(conversationsTable)
    .set({ updatedAt: new Date(), personaId: activePersonaId })
    .where(eq(conversationsTable.id, conversationId));

  const result = SendMessageResponse.parse({
    message: { ...assistantMessage, createdAt: assistantMessage.createdAt.toISOString() },
    mode,
    searchUsed,
    searchQuery,
    searchSnippet,
  });

  res.json(result);
});

// GET /stats — usage summary
router.get("/stats", async (_req, res): Promise<void> => {
  const [stats] = await db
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

  const result = GetStatsResponse.parse({
    totalConversations: stats.totalConversations,
    totalMessages: stats.totalMessages,
    onlineMessages: stats.onlineMessages,
    offlineMessages: stats.offlineMessages,
    searchesPerformed: stats.searchesPerformed,
  });

  res.json(result);
});

export default router;
