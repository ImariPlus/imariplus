import { Router } from "express";
import * as controller from "../controllers/physicians.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { allowRoles, isAdmin } from "../middlewares/role.middleware";

const router = Router();

router.get("/", authenticate, controller.getPhysicians);
router.get("/:id", authenticate, controller.getPhysician);
router.post("/", authenticate, isAdmin, controller.createPhysician);
router.put("/:id", authenticate, isAdmin, controller.updatePhysician);
router.delete("/:id", authenticate, isAdmin, controller.deletePhysician);
// Revenue and pay figures are for Finance + Admin only
router.get("/:id/stats", authenticate, allowRoles("ADMIN", "FINANCE"), controller.getPhysicianStats);
router.get("/:id/transactions", authenticate, allowRoles("ADMIN", "FINANCE"), controller.getPhysicianTransactions);
router.get("/:id/payroll-review", authenticate, allowRoles("ADMIN", "FINANCE"), controller.getPhysicianPayrollReview);
router.get("/payroll-summary", authenticate, allowRoles("ADMIN", "FINANCE"), controller.getPhysicianPayrollSummary);

export default router;
