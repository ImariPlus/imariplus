import { Request, Response } from "express";
import { PrismaClient, PayrollStatus, ReferenceType, TimelineAction, TimelineType } from "@prisma/client";
import { getSavingsPlan } from "../services/savings.service";
import {
  calculatePayrollFigures,
  calculateMonthlyAdvances,
  suggestGrossPay,
  syncPayrollAdvances,
} from "../utils/payroll.math";

const prisma = new PrismaClient();

const SAFE_EMPLOYEE_INCLUDE = {
  physician: true,
  user: { select: { id: true, name: true, role: true } },
} as const;

/**
 * GET /api/payroll/preview?employeeId=&month=&year=
 * Returns a suggested gross pay for commission-based employees so the
 * finance officer can review the number before confirming it. Returns
 * suggestion: null for fixed-pay staff, meaning "enter it manually".
 */
export const previewPayroll = async (req: Request, res: Response) => {
  try {
    const employeeId = req.query.employeeId as string;
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);

    if (!employeeId || !month || !year) {
      return res.status(400).json({ message: "employeeId, month and year are required" });
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { physician: true },
    });

    if (!employee) return res.status(404).json({ message: "Employee not found" });

    const suggestion = await suggestGrossPay(employee, month, year);

    res.json({
      employeeId,
      payType: employee.physician?.payType ?? "FIXED",
      suggestion, // null => manual entry, otherwise { suggestedGrossPay, revenue }
    });
  } catch (err) {
    console.error("Payroll preview error:", err);
    res.status(500).json({ message: "Failed to preview payroll" });
  }
};

/**
 * GET /api/payroll/savings-plan
 * How much to put aside today for this month's salaries.
 */
export const savingsPlan = async (_req: Request, res: Response) => {
  try {
    res.json(await getSavingsPlan());
  } catch (err) {
    console.error("Savings plan error:", err);
    res.status(500).json({ message: "Failed to work out the savings plan" });
  }
};

/**
 * Initialize/update payroll for an employee (Admin/Finance only)
 */
export const initPayroll = async (req: Request, res: Response) => {
  try {
    const { employeeId, month, year, grossPay } = req.body;

    if (!employeeId || !month || !year || grossPay == null) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    let payroll = await prisma.staffPayroll.findUnique({
      where: { employeeId_month_year: { employeeId, month, year } },
    });

    if (payroll && payroll.status !== PayrollStatus.PENDING) {
      return res.status(400).json({ message: `Payroll already settled (${payroll.status})` });
    }

    // Someone who left can still have a started payroll settled, but not a new one.
    if (!payroll) {
      const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
      if (!employee) return res.status(404).json({ message: "Employee not found" });
      if (!employee.active) {
        return res.status(400).json({ message: `${employee.name} has been removed. Restore them to start payroll.` });
      }
    }

    const advancesTaken = await calculateMonthlyAdvances(employeeId, month, year);
    const savedAmountValue = payroll?.savedAmount ?? 0;

    const { netPayable, remainingAmount } = calculatePayrollFigures({
      grossPay,
      advancesTaken,
      savedAmount: savedAmountValue,
      month,
      year,
    });

    if (!payroll) {
      payroll = await prisma.staffPayroll.create({
        data: {
          employeeId,
          month,
          year,
          grossPay,
          advancesTaken,
          savedAmount: savedAmountValue,
          remainingAmount,
          netPayable,
          status: PayrollStatus.PENDING,
        },
      });
    } else {
      payroll = await prisma.staffPayroll.update({
        where: { employeeId_month_year: { employeeId, month, year } },
        data: {
          grossPay,
          advancesTaken,
          savedAmount: savedAmountValue,
          remainingAmount,
          netPayable,
        },
      });
    }

    return res.json(payroll);
  } catch (error) {
    console.error("Payroll init error:", error);
    return res.status(500).json({ message: "Failed to initialize payroll" });
  }
};

/**
 * Update daily saved amount for payroll (Admin/Finance only)
 */
export const updateDailySave = async (req: Request, res: Response) => {
  const { employeeId, month, year, amountSavedToday } = req.body;

  if (!employeeId || !month || !year || !amountSavedToday) {
    return res.status(400).json({ message: "Missing fields" });
  }
  if (typeof amountSavedToday !== "number" || !Number.isFinite(amountSavedToday) || amountSavedToday < 0) {
    return res.status(400).json({ message: "Enter an amount more than 0" });
  }

  try {
    const payrollRecord = await syncPayrollAdvances(employeeId, month, year);

    if (!payrollRecord) return res.status(404).json({ message: "Payroll not found" });

    if (payrollRecord.status === PayrollStatus.PAID || payrollRecord.status === PayrollStatus.CLOSED) {
      const dailyFigures = calculatePayrollFigures({
        grossPay: payrollRecord.grossPay,
        advancesTaken: payrollRecord.advancesTaken,
        savedAmount: payrollRecord.savedAmount,
        month,
        year,
      });

      return res.status(400).json({
        message: `Payroll already settled (${payrollRecord.status}). Money saved this month:`,
        moneySavedThisMonth: payrollRecord.savedAmount,
        ...dailyFigures,
      });
    }

    // Never save more than is still owed.
    const increment = Math.min(amountSavedToday, payrollRecord.remainingAmount);

    if (increment <= 0) {
      return res.status(400).json({ message: "This salary is already fully saved" });
    }

    // The timeline entry records who saved what, and is how today's savings
    // are counted towards the daily target.
    const updatedPayroll = await prisma.$transaction(async (tx) => {
      const updated = await tx.staffPayroll.update({
        where: { employeeId_month_year: { employeeId, month, year } },
        data: {
          savedAmount: { increment },
          remainingAmount: { decrement: increment },
        },
        include: { employee: { select: { name: true } } },
      });
      await tx.timelineEntry.create({
        data: {
          type: TimelineType.PAYROLL,
          action: TimelineAction.UPDATED,
          performedById: req.auth!.id,
          referenceId: updated.id,
          referenceType: ReferenceType.PAYROLL,
          metadata: {
            employeeName: updated.employee.name,
            month: `${month}/${year}`,
            savedAmount: increment,
            netPayable: updated.netPayable,
          },
        },
      });
      return updated;
    });

    const dailyFigures = calculatePayrollFigures({
      grossPay: updatedPayroll.grossPay,
      advancesTaken: updatedPayroll.advancesTaken,
      savedAmount: updatedPayroll.savedAmount,
      month,
      year,
    });

    res.json({ ...updatedPayroll, ...dailyFigures });
  } catch (err) {
    console.error("Daily save error:", err);
    res.status(500).json({ message: "Failed to update daily save" });
  }
};

/**
 * Finalize payroll (mark PAID or CLOSED) (Admin/Finance only)
 */
export const finalizePayroll = async (req: Request, res: Response) => {
  try {
    const { employeeId, month, year, status } = req.body;

    if (!employeeId || !month || !year || !status) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    if (![PayrollStatus.PAID, PayrollStatus.CLOSED].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const payrollRecord = await syncPayrollAdvances(employeeId, month, year);

    if (!payrollRecord) return res.status(404).json({ message: "Payroll not found" });

    const finalSavedAmount = Math.max(
      Math.min(payrollRecord.savedAmount, payrollRecord.netPayable),
      0
    );

    const updatedPayroll = await prisma.staffPayroll.update({
      where: { employeeId_month_year: { employeeId, month, year } },
      data: {
        status,
        savedAmount: finalSavedAmount,
        remainingAmount: Math.max(payrollRecord.netPayable - finalSavedAmount, 0),
      },
    });

    res.json(updatedPayroll);
  } catch (error) {
    console.error("Finalize payroll error:", error);
    res.status(500).json({ message: "Failed to finalize payroll" });
  }
};

/**
 * List all payrolls for a given month/year (Admin/Finance only).
 * Selects only safe fields off the related User — never the password hash.
 */
export const listPayrolls = async (req: Request, res: Response) => {
  try {
    const month = req.query.month ? parseInt(req.query.month as string) : undefined;
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;

    const payrolls = await prisma.staffPayroll.findMany({
      where: {
        ...(month ? { month } : {}),
        ...(year ? { year } : {}),
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      include: { employee: { include: SAFE_EMPLOYEE_INCLUDE } },
    });

    res.json(payrolls);
  } catch (error) {
    console.error("List payrolls error:", error);
    res.status(500).json({ message: "Failed to fetch payrolls" });
  }
};