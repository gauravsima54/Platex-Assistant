import { Router, type IRouter } from "express";
import { searchDuckDuckGo, checkOnlineStatus } from "../lib/search";
import { LiveSearchBody, LiveSearchResponse } from "@workspace/api-zod";

const router: IRouter = Router();

// POST /search — perform a live DuckDuckGo search
router.post("/search", async (req, res): Promise<void> => {
  const parsed = LiveSearchBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const online = await checkOnlineStatus();
  if (!online) {
    res.status(503).json({ error: "Search unavailable in offline mode" });
    return;
  }

  const { query, maxResults } = parsed.data;

  try {
    const searchResult = await searchDuckDuckGo(query, maxResults ?? 5);
    const result = LiveSearchResponse.parse(searchResult);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Search failed");
    res.status(503).json({ error: "Search service temporarily unavailable" });
  }
});

export default router;
