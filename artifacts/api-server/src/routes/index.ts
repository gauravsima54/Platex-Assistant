import { Router, type IRouter } from "express";
import healthRouter from "./health";
import connectivityRouter from "./connectivity";
import personasRouter from "./personas";
import conversationsRouter from "./conversations";
import searchRouter from "./search";
import chatRouter from "./chat";

const router: IRouter = Router();

router.use(healthRouter);
router.use(connectivityRouter);
router.use(personasRouter);
router.use(conversationsRouter);
router.use(searchRouter);
router.use(chatRouter);

export default router;
