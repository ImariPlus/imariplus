import { Request, Response } from "express";
import { PaymentMethod, PrismaClient, TimelineType, TimelineAction, ReferenceType } from "@prisma/client";

const prisma = new PrismaClient();

interface JwtAuth {
  id: string;
  role: "ADMIN" | "FINANCE" | "USER";
}

const transactionError = (t: {
  clientName: unknown;
  amount: unknown;
  discount: unknown;
  paymentMethod: unknown;
}) => {
  if (typeof t.clientName !== "string" || !t.clientName.trim()) return "Client name is required";
  if (typeof t.amount !== "number" || !Number.isFinite(t.amount) || t.amount <= 0) {
    return "Amount must be more than 0";
  }
  if (typeof t.discount !== "number" || !(t.discount >= 0 && t.discount <= t.amount)) {
    return "Discount must be between 0 and the amount";
  }
  if (!Object.values(PaymentMethod).includes(t.paymentMethod as PaymentMethod)) {
    return "Select a payment method";
  }
  return null;
};

// GET /transactions
export const getTransactions = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  try {
    const transactions = await prisma.transaction.findMany({
      // Cashiers only see the transactions they recorded themselves.
      where: req.auth!.role === "USER" ? { createdById: req.auth!.id } : {},
      orderBy: { createdAt: "desc" },
      include: {
        physician: { select: { id: true, name: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });
    res.json(transactions);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch transactions" });
  }
};

// POST /transactions
export const createTransaction = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  try {
    const { clientName, amount, paymentMethod, physicianId, notes, discount } = req.body;

    const invalid = transactionError({ clientName, amount, discount: discount ?? 0, paymentMethod });
    if (invalid) return res.status(400).json({ message: invalid });

    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          clientName,
          amount,
          paymentMethod,
          physicianId,
          discount: discount || 0,
          notes,
          createdById: req.auth!.id,
        },
      });

      await tx.timelineEntry.create({
        data: {
          type: TimelineType.TRANSACTION,
          action: TimelineAction.CREATED,
          performedById: req.auth!.id,
          referenceId: transaction.id,
          referenceType: ReferenceType.TRANSACTION,
          metadata: {
            clientName,
            amount,
            discount: discount || 0,
            paymentMethod,
            physicianId,
            notes: notes || null,
          },
        },
      });

      return transaction;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create transaction" });
  }
};

// PUT /transactions/:id
export const updateTransaction = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  try {
    const { id } = req.params;
    const existing = await prisma.transaction.findUnique({
      where: { id },
      include: { physician: { select: { name: true } } },
    });
    if (!existing) return res.status(404).json({ message: "Transaction not found" });

    const before = {
      clientName: existing.clientName,
      amount: existing.amount,
      discount: existing.discount ?? 0,
      paymentMethod: existing.paymentMethod,
      notes: existing.notes ?? "",
    };
    const after: typeof before = {
      clientName: req.body.clientName ?? before.clientName,
      amount: req.body.amount ?? before.amount,
      discount: req.body.discount ?? before.discount,
      paymentMethod: req.body.paymentMethod ?? before.paymentMethod,
      notes: req.body.notes ?? before.notes,
    };
    const invalid = transactionError(after);
    if (invalid) return res.status(400).json({ message: invalid });
    after.clientName = after.clientName.trim();

    const physicianId: string = req.body.physicianId ?? existing.physicianId;
    const physician = await prisma.physician.findUnique({ where: { id: physicianId } });
    if (!physician) return res.status(400).json({ message: "Clinician not found" });

    // Keep the old and new values, so the timeline shows what was corrected.
    const changes: { field: string; from: string | number; to: string | number }[] = (
      Object.keys(before) as (keyof typeof before)[]
    )
      .filter((field) => before[field] !== after[field])
      .map((field) => ({ field, from: before[field], to: after[field] }));
    if (physicianId !== existing.physicianId) {
      changes.push({ field: "physician", from: existing.physician.name, to: physician.name });
    }
    if (changes.length === 0) return res.json(existing);

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.transaction.update({
        where: { id },
        data: { ...after, notes: after.notes || null, physicianId },
      });

      await tx.timelineEntry.create({
        data: {
          type: TimelineType.TRANSACTION,
          action: TimelineAction.UPDATED,
          performedById: req.auth!.id,
          referenceId: id,
          referenceType: ReferenceType.TRANSACTION,
          metadata: { ...after, physicianName: physician.name, changes },
        },
      });

      return updated;
    });

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update transaction" });
  }
};

// DELETE /transactions/:id
export const deleteTransaction = async (
  req: Request & { auth?: JwtAuth },
  res: Response
) => {
  try {
    const { id } = req.params;
    const existing = await prisma.transaction.findUnique({
      where: { id },
      include: { physician: { select: { name: true } } },
    });
    if (!existing) return res.status(404).json({ message: "Transaction not found" });

    await prisma.$transaction(async (tx) => {
      await tx.timelineEntry.create({
        data: {
          type: TimelineType.TRANSACTION,
          action: TimelineAction.DELETED,
          performedById: req.auth!.id,
          referenceId: id,
          referenceType: ReferenceType.TRANSACTION,
          metadata: {
            clientName: existing.clientName,
            amount: existing.amount,
            discount: existing.discount ?? 0,
            paymentMethod: existing.paymentMethod,
            physicianName: existing.physician.name,
          },
        },
      });

      await tx.transaction.delete({ where: { id } });
    });

    res.json({ message: "Transaction deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to delete transaction" });
  }
};