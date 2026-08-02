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

// ─── Mock response (no engine configured) ─────────────────────────────────

const MOCK_RESPONSES: string[] = [
  "I'm currently running in offline mode with no local model connected. To activate the full AI capabilities, set the LLM_ENDPOINT environment variable to point to your local model server (MLC LLM, llama.cpp, or Ollama).",
  "This is a placeholder response from the Platex AI service layer. The interface is fully functional — connect your local model via the LLM_ENDPOINT environment variable to enable real AI responses.",
  "Local model not yet connected. Set LLM_ENDPOINT, LLM_MODEL, and optionally LLM_PROVIDER in your environment to activate the local inference engine. Supported: MLC LLM, llama.cpp, Ollama, or any OpenAI-compatible API.",
];

let mockIndex = 0;

function mockResponse(messages: ChatMessage[]): LLMResponse {
  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  const response =
    lastUserMessage
      ? `[Mock response] You asked: "${lastUserMessage.content.slice(0, 100)}${lastUserMessage.content.length > 100 ? "..." : ""}". ${MOCK_RESPONSES[mockIndex % MOCK_RESPONSES.length]}`
      : MOCK_RESPONSES[mockIndex % MOCK_RESPONSES.length];

  mockIndex++;

  return {
    content: response,
    provider: "mock",
  };
}
