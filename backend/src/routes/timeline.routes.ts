import { Router } from "express";
import {
  getDailyTimeline,
  addTimelineEntry,
} from "../controllers/timeline.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { allowRoles } from "../middlewares/role.middleware";

const router = Router();
router.use(authenticate);

router.get("/", getDailyTimeline);
// The timeline is an audit log: notes can be added, but nothing can be
// edited or deleted afterwards.
router.post("/", allowRoles("ADMIN", "FINANCE"), addTimelineEntry);

export default router;