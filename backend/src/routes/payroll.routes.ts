// src/routes/payroll.routes.ts
import { Router } from "express";
import { 
    initPayroll,
    updateDailySave,
    finalizePayroll,
    listPayrolls,
    previewPayroll,
    savingsPlan,
    saveAll,
    takeBack } from "../controllers/payroll.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { allowRoles } from "../middlewares/role.middleware";

const router = Router();

router.use(authenticate);

// Preview a suggested gross pay for commission-based employees before confirming
router.get("/preview", allowRoles("ADMIN", "FINANCE"), previewPayroll);
// How much to put aside today for this month's salaries
router.get("/savings-plan", allowRoles("ADMIN", "FINANCE"), savingsPlan);
// Put one amount aside across everyone's salaries
router.post("/save-for-everyone", allowRoles("ADMIN", "FINANCE"), saveAll);
// Take money back out of savings, to fix a mistake or cover an emergency
router.post("/take-back", allowRoles("ADMIN", "FINANCE"), takeBack);
// Only Admin and Finance can initialize payroll
router.post("/init", allowRoles("ADMIN", "FINANCE"), initPayroll);
// Admin & Finance can update daily saved amount
router.post("/daily-save", allowRoles("ADMIN", "FINANCE"), updateDailySave);
// Admin & Finance can finalize payroll
router.put("/finalize", allowRoles("ADMIN", "FINANCE"), finalizePayroll);
// Admin & Finance can list all payrolls
router.get("/", allowRoles("ADMIN", "FINANCE"), listPayrolls);

export default router;