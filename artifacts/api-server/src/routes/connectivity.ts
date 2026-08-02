import { Router, type IRouter } from "express";
import { checkOnlineStatus } from "../lib/search";
import { GetConnectivityResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/connectivity", async (req, res): Promise<void> => {
  const online = await checkOnlineStatus();
  const result = GetConnectivityResponse.parse({
    online,
    mode: online ? "online" : "offline",
    checkedAt: new Date().toISOString(),
  });
  res.json(result);
});

export default router;
