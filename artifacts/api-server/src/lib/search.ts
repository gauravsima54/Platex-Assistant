/**
 * Platex AI — Live Search Tool (DuckDuckGo)
 *
 * Fetches live web results via DuckDuckGo's Instant Answer API.
 * Used when the server has internet connectivity to enrich AI responses
 * with real-time data (sports scores, news, weather, etc.)
 *
 * This module is intentionally decoupled from the AI layer so it can be
 * swapped for another search provider without touching chat logic.
 */

import { logger } from "./logger";

export interface SearchResultItem {
  title: string;
  snippet: string;
  url: string;
}

export interface SearchResult {
  query: string;
  results: SearchResultItem[];
  fetchedAt: string;
}

/**
 * DuckDuckGo Instant Answer API endpoint.
 * Returns structured data — no HTML scraping required.
 */
const DDG_API = "https://api.duckduckgo.com/";

/**
 * Detect whether the server currently has internet connectivity
 * by performing a lightweight HEAD request to a reliable host.
 */
export async function checkOnlineStatus(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const res = await fetch("https://duckduckgo.com/favicon.ico", {
      method: "HEAD",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Query DuckDuckGo for structured results.
 * Returns up to `maxResults` items (default 5).
 *
 * DuckDuckGo's Instant Answer API returns:
 *  - AbstractText / AbstractSource / AbstractURL for Wikipedia-style summaries
 *  - RelatedTopics[] for a list of related results
 *
 * We flatten both into a unified SearchResultItem list.
 */
export async function searchDuckDuckGo(
  query: string,
  maxResults = 5,
): Promise<SearchResult> {
  const params = new URLSearchParams({
    q: query,
    format: "json",
    no_html: "1",
    skip_disambig: "1",
  });

  const url = `${DDG_API}?${params.toString()}`;

  logger.info({ query }, "Performing DuckDuckGo search");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Platex-AI/1.0 (hybrid AI assistant)" },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`DuckDuckGo API returned ${res.status}`);
    }

    // DuckDuckGo returns a JSONP callback by default — we use format=json
    // which returns clean JSON.
    const data = (await res.json()) as DdgResponse;
    const results: SearchResultItem[] = [];

    // Primary abstract (e.g. Wikipedia summary)
    if (data.AbstractText && data.AbstractURL) {
      results.push({
        title: data.Heading || query,
        snippet: data.AbstractText,
        url: data.AbstractURL,
      });
    }

    // Related topics (a mix of subtopic links and category pages)
    for (const topic of data.RelatedTopics ?? []) {
      if (results.length >= maxResults) break;

      // Topics have either a direct Text or nested Topics (subtopics)
      if ("Text" in topic && topic.Text && topic.FirstURL) {
        results.push({
          title: topic.Text.split(" - ")[0] ?? topic.Text,
          snippet: topic.Text,
          url: topic.FirstURL,
        });
      }
    }

    logger.info({ query, resultCount: results.length }, "DuckDuckGo search complete");

    return {
      query,
      results: results.slice(0, maxResults),
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    clearTimeout(timeoutId);
    logger.error({ err, query }, "DuckDuckGo search failed");
    throw err;
  }
}

/**
 * Format search results into a concise text snippet suitable for
 * injection into an LLM system prompt or user context block.
 */
export function formatSearchSnippet(result: SearchResult): string {
  if (result.results.length === 0) {
    return `No results found for: "${result.query}"`;
  }

  return result.results
    .slice(0, 3)
    .map((r, i) => `[${i + 1}] ${r.title}: ${r.snippet}`)
    .join("\n");
}

/**
 * Decide whether a user message likely needs live web data.
 * Heuristic: check for temporal keywords and named entities that
 * change frequently (sports, stock prices, news, weather, etc.)
 */
export function shouldSearchForQuery(message: string): boolean {
  const lower = message.toLowerCase();
  const liveDataKeywords = [
    "latest", "current", "today", "right now", "score",
    "weather", "news", "breaking", "live", "update",
    "price", "stock", "market", "standings",
    "who won", "result", "game", "match", "season",
  ];
  return liveDataKeywords.some((kw) => lower.includes(kw));
}

// ─── DuckDuckGo API types ──────────────────────────────────────────────────

interface DdgTopic {
  Text?: string;
  FirstURL?: string;
  Topics?: DdgTopic[];
}

interface DdgResponse {
  Heading?: string;
  AbstractText?: string;
  AbstractURL?: string;
  AbstractSource?: string;
  RelatedTopics?: DdgTopic[];
}
