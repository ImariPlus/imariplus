import {
  PayrollStatus, Prisma, PrismaClient, ReferenceType, TimelineAction, TimelineType,
} from "@prisma/client";
import { daysLeftToSave, getMonthRange } from "../utils/payroll.math";

const prisma = new PrismaClient();

/**
 * Records money put aside for one salary. The timeline entry says who saved
 * what, and is how today's savings are counted towards the daily target.
 */
export const recordSaving = async (
  tx: Prisma.TransactionClient,
  payrollId: string,
  amount: number,
  userId: string
) => {
  const updated = await tx.staffPayroll.update({
    where: { id: payrollId },
    data: {
      savedAmount: { increment: amount },
      remainingAmount: { decrement: amount },
    },
    include: { employee: { select: { name: true } } },
  });
  await tx.timelineEntry.create({
    data: {
      type: TimelineType.PAYROLL,
      action: TimelineAction.UPDATED,
      performedById: userId,
      referenceId: updated.id,
      referenceType: ReferenceType.PAYROLL,
      metadata: {
        employeeName: updated.employee.name,
        month: `${updated.month}/${updated.year}`,
        savedAmount: amount,
        netPayable: updated.netPayable,
      },
    },
  });
  return updated;
};

/**
 * Splits an amount in proportion to what each one needs, in whole francs,
 * without giving anyone more than they need.
 */
export const splitByNeed = (amount: number, needs: number[]) => {
  const total = needs.reduce((s, n) => s + n, 0);
  if (amount >= total) return [...needs];
  const shares = needs.map((n) => Math.floor((amount * n) / total));
  let left = Math.round(amount - shares.reduce((s, n) => s + n, 0));
  for (let i = 0; left > 0 && i < shares.length; i++) {
    const extra = Math.min(left, 1, needs[i] - shares[i]);
    shares[i] += extra;
    left -= extra;
  }
  return shares;
};

/** Net amount put aside since a moment, per payroll. Money taken back counts as negative. */
const savedSince = async (db: Prisma.TransactionClient, since: Date) => {
  const entries = await db.timelineEntry.findMany({
    where: { type: TimelineType.PAYROLL, createdAt: { gte: since } },
  });
  const byId: Record<string, number> = {};
  for (const entry of entries) {
    const saved = (entry.metadata as { savedAmount?: number } | null)?.savedAmount;
    if (!entry.referenceId || typeof saved !== "number") continue;
    byId[entry.referenceId] = (byId[entry.referenceId] ?? 0) + saved;
  }
  return byId;
};

interface DayTarget {
  target: number;
  savedToday: number;
  leftToday: number;
}

/**
 * How much to put aside today so this month's salaries can be paid on time.
 *
 * Each target is based on what was still owed at the start of the day, so
 * saving during the day counts towards it instead of moving it.
 */
export const getSavingsPlan = async (today = new Date()) => {
  const month = today.getMonth() + 1;
  const year = today.getFullYear();
  const startOfToday = new Date(year, month - 1, today.getDate());
  const { start: startOfMonth } = getMonthRange(month, year);
  const daysLeft = daysLeftToSave(month, year, today);

  const [payrolls, savedTodayById, withoutPayroll, transactions, expenses] = await Promise.all([
    prisma.staffPayroll.findMany({ where: { month, year, status: PayrollStatus.PENDING } }),
    savedSince(prisma, startOfToday),
    prisma.employee.count({ where: { active: true, payrolls: { none: { month, year } } } }),
    prisma.transaction.findMany({
      where: { createdAt: { gte: startOfMonth, lte: today } },
      select: { amount: true, discount: true, createdAt: true },
    }),
    prisma.expense.findMany({
      where: { createdAt: { gte: startOfMonth, lte: today } },
      select: { amount: true, createdAt: true },
    }),
  ]);

  const byPayroll: Record<string, DayTarget> = {};
  let target = 0;
  let savedToday = 0;
  let leftToday = 0;
  let stillNeeded = 0;
  let savedThisMonth = 0;
  for (const p of payrolls) {
    // Taking out money saved on earlier days raises what's needed over the rest
    // of the month, instead of all of it being due back today.
    const saved = Math.max(savedTodayById[p.id] ?? 0, 0);
    const dayTarget = Math.ceil((p.remainingAmount + saved) / daysLeft);
    // Never ask for more than is still owed.
    const left = Math.min(Math.max(dayTarget - saved, 0), Math.ceil(p.remainingAmount));
    byPayroll[p.id] = { target: dayTarget, savedToday: saved, leftToday: left };
    target += dayTarget;
    savedToday += saved;
    leftToday += left;
    stillNeeded += p.remainingAmount;
    savedThisMonth += p.savedAmount;
  }

  // What the clinic usually has left after expenses, from the finished days
  // of this month. There is nothing to go on yet on the 1st.
  const received = (list: typeof transactions) =>
    list.reduce((s, t) => s + t.amount - (t.discount ?? 0), 0);
  const spent = (list: typeof expenses) => list.reduce((s, e) => s + e.amount, 0);
  const before = <T extends { createdAt: Date }>(list: T[]) => list.filter((x) => x.createdAt < startOfToday);
  const finishedDays = today.getDate() - 1;
  const averageLeftPerDay =
    finishedDays > 0
      ? Math.round((received(before(transactions)) - spent(before(expenses))) / finishedDays)
      : null;

  return {
    daysLeft,
    target,
    savedToday,
    leftToday,
    stillNeeded,
    savedThisMonth,
    startedCount: payrolls.length,
    withoutPayroll,
    receivedToday: received(transactions.filter((t) => t.createdAt >= startOfToday)),
    averageLeftPerDay,
    byPayroll,
  };
};

/**
 * Puts one amount aside across all of this month's unpaid salaries. It covers
 * today's targets first, then anything extra goes towards what is still owed.
 */
export const saveForEveryone = async (amount: number, userId: string) => {
  const today = new Date();
  const { byPayroll } = await getSavingsPlan(today);

  return prisma.$transaction(async (tx) => {
    const payrolls = await tx.staffPayroll.findMany({
      where: { id: { in: Object.keys(byPayroll) }, status: PayrollStatus.PENDING, remainingAmount: { gt: 0 } },
      orderBy: { createdAt: "asc" },
    });

    const forToday = payrolls.map((p) => Math.min(byPayroll[p.id].leftToday, p.remainingAmount));
    const first = splitByNeed(amount, forToday);
    const extra = Math.max(amount - forToday.reduce((s, n) => s + n, 0), 0);
    const second = splitByNeed(extra, payrolls.map((p, i) => p.remainingAmount - first[i]));

    let saved = 0;
    let employees = 0;
    for (const [i, p] of payrolls.entries()) {
      const share = first[i] + second[i];
      if (share <= 0) continue;
      await recordSaving(tx, p.id, share, userId);
      saved += share;
      employees += 1;
    }
    return { saved, employees };
  });
};

/**
 * Takes money back out of savings, from one employee or from everyone whose
 * salary is unpaid. Money saved today goes first, so a typing mistake is
 * undone where it was made. The original savings stay in the timeline.
 */
export const takeBackSavings = async ({ amount, reason, userId, month, year, employeeId }: {
  amount: number;
  reason: string;
  userId: string;
  month: number;
  year: number;
  employeeId?: string;
}) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  return prisma.$transaction(async (tx) => {
    const payrolls = await tx.staffPayroll.findMany({
      where: { month, year, status: PayrollStatus.PENDING, savedAmount: { gt: 0 }, ...(employeeId && { employeeId }) },
      include: { employee: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    });
    const available = payrolls.reduce((s, p) => s + p.savedAmount, 0);
    if (amount > available) return { available, takenBack: 0 };

    const savedToday = await savedSince(tx, startOfToday);
    const fromToday = payrolls.map((p) => Math.min(Math.max(savedToday[p.id] ?? 0, 0), p.savedAmount));
    const first = splitByNeed(amount, fromToday);
    const rest = Math.max(amount - fromToday.reduce((s, n) => s + n, 0), 0);
    const second = splitByNeed(rest, payrolls.map((p, i) => p.savedAmount - first[i]));

    let takenBack = 0;
    for (const [i, p] of payrolls.entries()) {
      const share = first[i] + second[i];
      if (share <= 0) continue;
      const savedAmount = p.savedAmount - share;
      await tx.staffPayroll.update({
        where: { id: p.id },
        data: { savedAmount, remainingAmount: Math.max(p.netPayable - savedAmount, 0) },
      });
      await tx.timelineEntry.create({
        data: {
          type: TimelineType.PAYROLL,
          action: TimelineAction.UPDATED,
          performedById: userId,
          referenceId: p.id,
          referenceType: ReferenceType.PAYROLL,
          metadata: {
            employeeName: p.employee.name,
            month: `${month}/${year}`,
            savedAmount: -share,
            netPayable: p.netPayable,
            reason,
          },
        },
      });
      takenBack += share;
    }
    return { available, takenBack };
  });
};
