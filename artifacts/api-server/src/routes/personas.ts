import { Router, type IRouter } from "express";
import { PERSONAS } from "../lib/personas";
import { GetPersonasResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/personas", async (_req, res): Promise<void> => {
  const result = GetPersonasResponse.parse(PERSONAS);
  res.json(result);
});

export default router;
