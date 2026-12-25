import { Request, Response } from "express";
import {
  Prisma,
  PrismaClient,
  ExpenseCategory,
  TimelineType,
  TimelineAction,
  ReferenceType,
} from "@prisma/client";
import { syncPayrollAdvances } from "../utils/payroll.math";

const prisma = new PrismaClient();

interface JwtAuth {
  id: string;
  role: "ADMIN" | "FINANCE" | "USER";
}

// Keeps payroll in step when an advance is added, changed or removed.
const syncPayrollForExpense = async (
  tx: Prisma.TransactionClient,
  expense: { employeeId: string | null; createdAt: Date }
) => {
  if (!expense.employeeId) return;
  const { createdAt } = expense;
  await syncPayrollAdvances(
    expense.employeeId,
    createdAt.getMonth() + 1,
    createdAt.getFullYear(),
    tx
  );
};

// Advances can only be given to people who still work here.
const canReceiveAdvance = async (employeeId: string) =>
  !!(await prisma.employee.findFirst({ where: { id: employeeId, active: true } }));

// GET /expenses
export const getExpenses = async (req: Request, res: Response) => {
  const { from, to } = req.query;

  const expenses = await prisma.expense.findMany({
    where: {
      createdAt: {
        gte: from ? new Date(String(from)) : undefined,
        lte: to ? new Date(String(to)) : undefined,
      },
    },
    orderBy: { createdAt: "desc" },
    include: {
      recordedBy: {
        select: { id: true, name: true, role: true },
      },
      employee: {
        select: { id: true, name: true },
      },
    },
  });

  res.json(expenses);
};

// POST /expenses
export const createExpense = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  const auth = req.auth;
  if (!auth) return res.status(401).json({ message: "Unauthenticated" });

  const { title, amount, category, notes, employeeId } = req.body;

  if (!title || !amount || !category) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  if (!Object.values(ExpenseCategory).includes(category)) {
    return res.status(400).json({ message: "Invalid expense category" });
  }

  if (category === ExpenseCategory.ADVANCE && !employeeId) {
    return res.status(400).json({ message: "employeeId is required for staff advances" });
  }

  try {
    if (category === ExpenseCategory.ADVANCE && !(await canReceiveAdvance(employeeId))) {
      return res.status(400).json({ message: "Choose a current employee for this advance" });
    }

    const result = await prisma.$transaction(async (tx) => {
      const expense = await tx.expense.create({
        data: {
          title,
          amount,
          category,
          notes,
          employeeId: category === ExpenseCategory.ADVANCE ? employeeId : null,
          recordedById: auth.id,
        },
      });

      await tx.timelineEntry.create({
        data: {
          type: TimelineType.EXPENSE,
          action: TimelineAction.CREATED,
          performedById: auth.id,
          referenceId: expense.id,
          referenceType: ReferenceType.EXPENSE,
          metadata: {
            title,
            amount,
            category,
            notes: notes || null,
          },
        },
      });

      await syncPayrollForExpense(tx, expense);

      return expense;
    });

    res.status(201).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create expense" });
  }
};

// PUT /expenses/:id
export const updateExpense = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  const auth = req.auth;
  if (!auth) return res.status(401).json({ message: "Unauthenticated" });

  const { id } = req.params;
  const { title, amount, category, notes, employeeId } = req.body;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findUnique({ where: { id } });
      if (!existing) throw new Error("NOT_FOUND");

      if (category && !Object.values(ExpenseCategory).includes(category)) {
        throw new Error("INVALID_CATEGORY");
      }

      // Only advances belong to an employee, and every advance must have one.
      const isAdvance = (category ?? existing.category) === ExpenseCategory.ADVANCE;
      const nextEmployeeId = isAdvance ? employeeId || existing.employeeId : null;
      if (isAdvance && !nextEmployeeId) throw new Error("EMPLOYEE_REQUIRED");
      // An old advance can stay with someone who has since left.
      if (nextEmployeeId && nextEmployeeId !== existing.employeeId) {
        const employee = await tx.employee.findFirst({ where: { id: nextEmployeeId, active: true } });
        if (!employee) throw new Error("EMPLOYEE_NOT_ACTIVE");
      }

      const updated = await tx.expense.update({
        where: { id },
        data: { title, amount, category, notes, employeeId: nextEmployeeId },
      });

      await tx.timelineEntry.create({
        data: {
          type: TimelineType.EXPENSE,
          action: TimelineAction.UPDATED,
          performedById: auth.id,
          referenceId: id,
          referenceType: ReferenceType.EXPENSE,
          metadata: {
            title,
            amount,
            category,
            notes,
          },
        },
      });

      // The advance may have moved from one employee to another.
      await syncPayrollForExpense(tx, updated);
      if (existing.employeeId !== updated.employeeId) {
        await syncPayrollForExpense(tx, existing);
      }

      return updated;
    });

    res.json(result);
  } catch (err: any) {
    if (err.message === "NOT_FOUND") {
      return res.status(404).json({ message: "Expense not found" });
    }
    if (err.message === "INVALID_CATEGORY") {
      return res.status(400).json({ message: "Invalid expense category" });
    }
    if (err.message === "EMPLOYEE_NOT_ACTIVE") {
      return res.status(400).json({ message: "Choose a current employee for this advance" });
    }
    if (err.message === "EMPLOYEE_REQUIRED") {
      return res.status(400).json({ message: "employeeId is required for staff advances" });
    }
    console.error(err);
    res.status(500).json({ message: "Failed to update expense" });
  }
};

// DELETE /expenses/:id
export const deleteExpense = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  const auth = req.auth;
  if (!auth) return res.status(401).json({ message: "Unauthenticated" });

  const { id } = req.params;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.timelineEntry.create({
        data: {
          type: TimelineType.EXPENSE,
          action: TimelineAction.DELETED,
          performedById: auth.id,
          referenceId: id,
          referenceType: ReferenceType.EXPENSE,
        },
      });

      const deleted = await tx.expense.delete({ where: { id } });
      await syncPayrollForExpense(tx, deleted);
    });

    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete expense" });
  }
};