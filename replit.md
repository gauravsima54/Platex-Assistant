# Platex AI

A premium hybrid local/online AI assistant with a strict black-and-white minimalist design. Runs locally via a pluggable LLM engine (MLC LLM, llama.cpp, Ollama) and enriches responses with live DuckDuckGo search data when online.

## Run & Operate

- `pnpm --filter @workspace/platex-ai run dev` — run the frontend (Vite, port assigned by workflow)
- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)

## LLM Configuration (optional)

Set these to connect a real local model:

| Variable | Description |
|---|---|
| `LLM_ENDPOINT` | URL of the model server (e.g. `http://localhost:8000/v1/chat/completions`) |
| `LLM_MODEL` | Model identifier (e.g. `Qwen2.5-7B-Instruct`) |
| `LLM_PROVIDER` | Provider type: `openai-compat` (default), `llamacpp`, or `ollama` |

Without these set, the server returns placeholder mock responses.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS (mobile-first, 430px column)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Animations: Framer Motion

## Where things live

| Path | Purpose |
|---|---|
| `artifacts/platex-ai/src/pages/` | Chat, Conversations, Personas, Settings pages |
| `artifacts/platex-ai/src/lib/store.tsx` | Global app state (active persona, offline toggle) |
| `artifacts/api-server/src/lib/personas.ts` | Persona definitions + system prompt builder |
| `artifacts/api-server/src/lib/search.ts` | DuckDuckGo search tool + connectivity check |
| `artifacts/api-server/src/lib/llm.ts` | Local LLM adapters (MLC LLM / llama.cpp / Ollama / mock) |
| `artifacts/api-server/src/routes/chat.ts` | Hybrid chat handler (search injection + LLM call) |
| `lib/api-spec/openapi.yaml` | OpenAPI contract — source of truth |
| `lib/db/src/schema/` | Drizzle schema: conversations, messages |

## Architecture decisions

- **No integer types in OpenAPI spec** — Orval v8 emits `zod.int()` for `type: integer` which doesn't exist in Zod v3. All integer fields use `type: number` instead.
- **Hybrid routing in chat handler** — connectivity is checked per-request (not cached globally) so the mode switches instantly. `shouldSearchForQuery()` uses keyword heuristics to decide when to call DuckDuckGo.
- **LLM mock fallback** — if `LLM_ENDPOINT` is not set, the server returns structured mock responses so the full API surface works without a real model.
- **Persona system is pure server-side** — system prompts are injected in the API route, not the frontend, so personas work identically regardless of client.

## Product

- **Chat screen** (`/`) — mobile-first chat UI, fixed bottom input, auto-scroll, typing indicator, message history
- **Conversations** (`/conversations`) — list of all past chats with timestamps and message counts
- **Personas** (`/personas`) — 6 AI moods: Professional, Energetic, Uncensored, Fantasy, Supportive, Creative
- **Settings** (`/settings`) — connectivity status, active persona, usage stats

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After changing `lib/api-spec/openapi.yaml`, always run `pnpm --filter @workspace/api-spec run codegen` before touching backend routes.
- After changing `lib/db/src/schema/`, run `pnpm run typecheck:libs` to rebuild declarations before the API server can see the new exports.
- The `type: integer` → `type: number` substitution in OpenAPI is intentional — do not revert it.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
