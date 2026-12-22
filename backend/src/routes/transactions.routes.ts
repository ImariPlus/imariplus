import { Router } from "express";
import * as transactionsController from "../controllers/transactions.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { allowRoles, isAdmin } from "../middlewares/role.middleware";

const router = Router();

// Auth required for all transaction routes
router.use(authenticate);

router.get("/", transactionsController.getTransactions);
router.get("/:id", transactionsController.getTransactions);
router.post("/", transactionsController.createTransaction);
// Finance can correct payment details; only Admin can delete
router.put("/:id", allowRoles("ADMIN", "FINANCE"), transactionsController.updateTransaction);
router.delete("/:id", isAdmin, transactionsController.deleteTransaction);

export default router;
