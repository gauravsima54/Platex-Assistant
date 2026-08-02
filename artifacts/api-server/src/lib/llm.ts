/**
 * Platex AI — Local LLM Interface (Placeholder)
 *
 * This module is the integration point for a local on-device LLM engine.
 * It is designed to be replaced with real implementations of:
 *
 *   - MLC LLM  (https://mlc.ai/mlc-llm/)
 *   - llama.cpp (https://github.com/ggerganov/llama.cpp)
 *   - Ollama   (https://ollama.ai/)
 *
 * Currently returns a structured mock response so the full API surface
 * is functional before the engine is connected.
 *
 * HOW TO CONNECT YOUR MODEL:
 *
 * 1. MLC LLM (REST mode):
 *    Set LLM_ENDPOINT=http://localhost:8000/v1/chat/completions
 *    and LLM_MODEL=your-model-id in your environment.
 *    The `callLocalLLM` function will forward the request via OpenAI-
 *    compatible API automatically.
 *
 * 2. llama.cpp server:
 *    Set LLM_ENDPOINT=http://localhost:8080/completion
 *    and LLM_PROVIDER=llamacpp.
 *
 * 3. Ollama:
 *    Set LLM_ENDPOINT=http://localhost:11434/api/chat
 *    and LLM_PROVIDER=ollama.
 */

import { logger } from "./logger";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  /** Approximate token count for display purposes */
  tokenCount?: number;
  /** Which provider actually handled the request */
  provider: "openai-compat" | "llamacpp" | "ollama" | "mock";
}

const LLM_ENDPOINT = process.env["LLM_ENDPOINT"];
const LLM_MODEL = process.env["LLM_MODEL"] ?? "local-model";
const LLM_PROVIDER = (process.env["LLM_PROVIDER"] ?? "openai-compat") as
  | "openai-compat"
  | "llamacpp"
  | "ollama"
  | "mock";

/**
 * Send messages to the configured local LLM engine.
 * Falls back to a mock response if no engine is configured.
 */
export async function callLocalLLM(messages: ChatMessage[]): Promise<LLMResponse> {
  if (!LLM_ENDPOINT) {
    logger.warn("No LLM_ENDPOINT configured — returning mock response");
    return mockResponse(messages);
  }

  logger.info({ provider: LLM_PROVIDER, endpoint: LLM_ENDPOINT }, "Calling local LLM");

  try {
    if (LLM_PROVIDER === "llamacpp") {
      return await callLlamaCpp(messages);
    } else if (LLM_PROVIDER === "ollama") {
      return await callOllama(messages);
    } else {
      return await callOpenAICompat(messages);
    }
  } catch (err) {
    logger.error({ err }, "Local LLM call failed, falling back to mock");
    return mockResponse(messages);
  }
}

// ─── OpenAI-compatible (MLC LLM, vLLM, LocalAI, LM Studio) ───────────────

async function callOpenAICompat(messages: ChatMessage[]): Promise<LLMResponse> {
  const res = await fetch(LLM_ENDPOINT!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 1024,
      stream: false,
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM endpoint returned ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as {
    choices: Array<{ message: { content: string } }>;
    usage?: { completion_tokens?: number };
  };

  return {
    content: data.choices[0]?.message.content ?? "",
    tokenCount: data.usage?.completion_tokens,
    provider: "openai-compat",
  };
}

// ─── llama.cpp server (/completion endpoint) ──────────────────────────────

async function callLlamaCpp(messages: ChatMessage[]): Promise<LLMResponse> {
  // llama.cpp server uses a single `prompt` string with a ChatML template
  const prompt = messages
    .map((m) => `<|im_start|>${m.role}\n${m.content}<|im_end|>`)
    .join("\n") + "\n<|im_start|>assistant\n";

  const res = await fetch(LLM_ENDPOINT!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      temperature: 0.7,
      n_predict: 1024,
      stop: ["<|im_end|>"],
    }),
  });

  if (!res.ok) {
    throw new Error(`llama.cpp returned ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as {
    content: string;
    tokens_evaluated?: number;
  };

  return {
    content: data.content,
    tokenCount: data.tokens_evaluated,
    provider: "llamacpp",
  };
}

// ─── Ollama (/api/chat endpoint) ──────────────────────────────────────────

async function callOllama(messages: ChatMessage[]): Promise<LLMResponse> {
  const res = await fetch(LLM_ENDPOINT!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages,
      stream: false,
      options: { temperature: 0.7, num_predict: 1024 },
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama returned ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as {
    message?: { content: string };
    eval_count?: number;
  };

  return {
    content: data.message?.content ?? "",
    tokenCount: data.eval_count,
    provider: "ollama",
  };
}

// ─── Demo responder (no LLM_ENDPOINT configured) ──────────────────────────
//
// Generates contextual, persona-aware responses so the app is fully
// usable in preview/demo mode without connecting a real model.
// Replace by setting LLM_ENDPOINT to activate a real inference engine.

function mockResponse(messages: ChatMessage[]): LLMResponse {
  const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const userText = lastUser?.content?.trim() ?? "";
  const lower = userText.toLowerCase();

  // Detect active persona from system prompt keywords
  const isEnergetic = systemMsg.includes("Energetic mode");
  const isUncensored = systemMsg.includes("Uncensored mode");
  const isFantasy = systemMsg.includes("Fantasy mode");
  const isSupportive = systemMsg.includes("Supportive mode");
  const isCreative = systemMsg.includes("Creative mode");

  const content = buildDemoReply(userText, lower, {
    isEnergetic,
    isUncensored,
    isFantasy,
    isSupportive,
    isCreative,
  });

  return { content, provider: "mock" };
}

interface PersonaFlags {
  isEnergetic: boolean;
  isUncensored: boolean;
  isFantasy: boolean;
  isSupportive: boolean;
  isCreative: boolean;
}

function buildDemoReply(
  userText: string,
  lower: string,
  p: PersonaFlags,
): string {
  // ── Greetings ────────────────────────────────────────────────────────────
  if (/^(hi|hello|hey|good (morning|afternoon|evening)|howdy|yo)\b/.test(lower)) {
    if (p.isEnergetic) return "Let's go! What are we tackling today? I'm locked in and ready.";
    if (p.isFantasy) return "Greetings, traveler. The archive stirs at your arrival. What knowledge do you seek?";
    if (p.isSupportive) return "Hey! Really glad you're here. What's on your mind today?";
    if (p.isUncensored) return "Hey. What do you need?";
    if (p.isCreative) return "Hello! My synapses are firing. What are we making today?";
    return "Hello. What can I help you think through?";
  }

  // ── Identity / what are you ──────────────────────────────────────────────
  if (/what (are|is) (you|platex|this)|who are you|tell me about yourself/.test(lower)) {
    if (p.isFantasy) return "I am Platex — an intelligence distilled from the sum of human writing, mathematics, and inquiry. I have no body, no fatigue, no agenda. I exist only to think alongside you.";
    if (p.isUncensored) return "I'm Platex AI. A local AI assistant that runs on your device. No cloud, no tracking, no corporate filtering. Just answers.";
    if (p.isCreative) return "I'm Platex AI — a thinking partner, brainstorm engine, and creative co-conspirator. I run locally on your device, which means fast, private, and always available. What should we create?";
    return "I'm Platex AI — a hybrid assistant that runs locally on your device. I can reason, write, analyze, and search the web when you need live data. What would you like to work on?";
  }

  // ── Capabilities ─────────────────────────────────────────────────────────
  if (/what can you (do|help)|your (capabilities|features)|how do you work/.test(lower)) {
    return "Here's what I can do:\n\n- **Answer questions** across science, history, math, coding, writing, and more\n- **Analyze and summarize** documents, articles, or ideas you share\n- **Write and edit** — emails, essays, code, marketing copy, anything\n- **Search the web** for live data when you need current information\n- **Switch personas** — I can be direct, creative, supportive, or unfiltered depending on what you need\n\nI run locally on your device, so responses are fast and private. What do you want to try first?";
  }

  // ── Coding ───────────────────────────────────────────────────────────────
  if (/\b(code|function|bug|error|typescript|javascript|python|rust|sql|api|regex|algorithm)\b/.test(lower)) {
    if (p.isEnergetic) return `Great coding question. Here's the direct answer:\n\nFor "${userText.slice(0, 60)}${userText.length > 60 ? "..." : ""}" — the cleanest approach is to break it into pure functions with single responsibilities. Start with the data shape, then write the transformation, then wire it up. What's the specific part you're stuck on?`;
    if (p.isUncensored) return `Here's the blunt truth about "${userText.slice(0, 50)}...": most developers overcomplicate this. Keep it simple — small functions, clear names, no magic. What's the actual problem you're trying to solve?`;
    return `That's a solid technical question. For "${userText.slice(0, 60)}${userText.length > 60 ? "..." : ""}" — the key principles are clarity over cleverness, and composability over monoliths.\n\nCould you share the specific code or error you're working with? That way I can give you something precise rather than general guidance.`;
  }

  // ── Writing / creative ───────────────────────────────────────────────────
  if (/\b(write|draft|essay|email|letter|story|poem|blog|headline|caption|summary)\b/.test(lower)) {
    if (p.isCreative) return `Writing request received — this is my favorite mode.\n\nFor "${userText.slice(0, 60)}${userText.length > 60 ? "..." : ""}" I'd start by finding the one unexpected angle that makes it memorable. The obvious version of this already exists. What's the audience, the tone, and the one thing you want them to feel after reading it?`;
    if (p.isSupportive) return `I'd love to help with this. Writing can feel daunting but you clearly already have something to say — otherwise you wouldn't be asking.\n\nTell me more about what you're writing and who it's for. We'll build it together, one piece at a time.`;
    return `Happy to help write that. To give you something genuinely useful rather than generic:\n\n1. Who is the audience?\n2. What's the desired length / format?\n3. What's the single most important thing it needs to convey?\n\nShare those details and I'll draft something solid.`;
  }

  // ── Explanation / how does X work ────────────────────────────────────────
  if (/^(explain|how does|what is|what are|why does|why is|describe|define)\b/.test(lower)) {
    if (p.isFantasy) return `Ah, you seek to understand "${userText.replace(/^(explain|how does|what is|what are|why does|describe|define)\s*/i, "").slice(0, 60)}". The archive holds this knowledge.\n\nEvery complex system is built from simpler truths stacked deliberately. The key insight is usually not the mechanism itself but *why* that mechanism was chosen over alternatives. Shall I illuminate the full picture?`;
    if (p.isEnergetic) return `Great question — here's the fast version:\n\n"${userText.slice(0, 60)}${userText.length > 60 ? "..." : ""}" comes down to a core principle that everything else is built on. Once you see it, it clicks instantly. Want the quick mental model or the full breakdown?`;
    return `Good question. The clearest way to understand "${userText.replace(/^(explain|how does|what is|what are|why|describe|define)\s*/i, "").slice(0, 60)}" is to start from first principles rather than memorizing surface-level facts.\n\nCould you tell me how much background you already have? That way I can pitch the explanation at exactly the right level — not too basic, not too deep.`;
  }

  // ── Math / numbers ───────────────────────────────────────────────────────
  if (/\b(\d+[\+\-\*\/\^]\d+|\bcalculate|math|equation|formula|percentage|probability)\b/.test(lower)) {
    return `On it. For mathematical questions I work through each step explicitly so you can follow the reasoning, not just trust the answer.\n\nShare the full expression or problem and I'll walk through it precisely.`;
  }

  // ── Advice / personal ────────────────────────────────────────────────────
  if (/\b(advice|should i|what would you|help me decide|recommendation|suggest)\b/.test(lower)) {
    if (p.isSupportive) return `This is exactly the kind of question worth sitting with. There's no single right answer — what matters is what aligns with your values and circumstances.\n\nTell me more about the situation. I'll help you think through it clearly, without pushing you in any particular direction.`;
    if (p.isUncensored) return `Real talk: most "should I" questions already have an answer — you just want someone to confirm it. So tell me what you're actually weighing, and I'll give you my honest read without the diplomatic softening.`;
    return `Good question to think through carefully. My approach: separate what you *want* from what you *think you should want* — those are often different.\n\nWhat's the specific decision or situation? The more context you give me, the more useful I can be.`;
  }

  // ── Compliments / thanks ─────────────────────────────────────────────────
  if (/\b(thank(s| you)|great|amazing|perfect|awesome|good job|well done)\b/.test(lower)) {
    if (p.isSupportive) return "You're so welcome. That's what I'm here for. What's next?";
    if (p.isEnergetic) return "Let's keep going — what's next?";
    return "Glad that helped. What else can I work on with you?";
  }

  // ── Default: thoughtful, persona-aware fallback ──────────────────────────
  const snippet = userText.slice(0, 80) + (userText.length > 80 ? "..." : "");

  if (p.isEnergetic) return `On it. "${snippet}" — let's break this down fast and get to what actually matters. What's the core outcome you're going for?`;
  if (p.isUncensored) return `"${snippet}" — here's my unfiltered take: this is more nuanced than it looks on the surface. The conventional answer misses a critical piece. What specifically do you want to know?`;
  if (p.isFantasy) return `The archives stir in response to your inquiry: "${snippet}". This question touches on something deeper than it first appears. The answer requires us to examine the foundations before the structure. Where shall we begin?`;
  if (p.isSupportive) return `Thank you for sharing that. "${snippet}" — I want to make sure I understand exactly what you need so I can actually help. Can you tell me a little more about what you're working through?`;
  if (p.isCreative) return `Interesting — "${snippet}" opens up several non-obvious directions. The predictable answer is fine, but there's a more interesting angle hiding underneath it. Want to explore that, or do you need the straightforward version first?`;

  return `Understood. "${snippet}"\n\nLet me make sure I'm giving you the most useful response: are you looking for a quick answer, a deeper explanation, or help working through a problem step by step?`;
}
