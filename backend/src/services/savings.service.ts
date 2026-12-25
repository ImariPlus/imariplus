import { PayrollStatus, PrismaClient, TimelineType } from "@prisma/client";
import { daysLeftToSave, getMonthRange } from "../utils/payroll.math";

const prisma = new PrismaClient();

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

  const [payrolls, savesToday, withoutPayroll, transactions, expenses] = await Promise.all([
    prisma.staffPayroll.findMany({ where: { month, year, status: PayrollStatus.PENDING } }),
    prisma.timelineEntry.findMany({
      where: { type: TimelineType.PAYROLL, createdAt: { gte: startOfToday, lte: today } },
    }),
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

  const savedTodayById: Record<string, number> = {};
  for (const entry of savesToday) {
    const saved = (entry.metadata as { savedAmount?: number } | null)?.savedAmount;
    if (!entry.referenceId || typeof saved !== "number") continue;
    savedTodayById[entry.referenceId] = (savedTodayById[entry.referenceId] ?? 0) + saved;
  }

  const byPayroll: Record<string, DayTarget> = {};
  let target = 0;
  let savedToday = 0;
  let leftToday = 0;
  let stillNeeded = 0;
  for (const p of payrolls) {
    const saved = savedTodayById[p.id] ?? 0;
    const dayTarget = Math.ceil((p.remainingAmount + saved) / daysLeft);
    // Never ask for more than is still owed.
    const left = Math.min(Math.max(dayTarget - saved, 0), Math.ceil(p.remainingAmount));
    byPayroll[p.id] = { target: dayTarget, savedToday: saved, leftToday: left };
    target += dayTarget;
    savedToday += saved;
    leftToday += left;
    stillNeeded += p.remainingAmount;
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
    startedCount: payrolls.length,
    withoutPayroll,
    receivedToday: received(transactions.filter((t) => t.createdAt >= startOfToday)),
    averageLeftPerDay,
    byPayroll,
  };
};
