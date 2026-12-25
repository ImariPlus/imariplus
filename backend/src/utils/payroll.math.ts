import { PayrollStatus, Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const getMonthRange = (month: number, year: number) => {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  return { start, end };
};

/**
 * Days left to save for a month's salaries, counting today. Later months count
 * every day; a month that is over leaves just today.
 */
export const daysLeftToSave = (month: number, year: number, today = new Date()) => {
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthsAhead = (year - today.getFullYear()) * 12 + (month - 1 - today.getMonth());
  if (monthsAhead > 0) return daysInMonth;
  if (monthsAhead < 0) return 1;
  return daysInMonth - today.getDate() + 1;
};

export const calculateMonthlyAdvances = async (
  employeeId: string,
  month: number,
  year: number,
  db: Prisma.TransactionClient = prisma
) => {
  const { start, end } = getMonthRange(month, year);

  const result = await db.expense.aggregate({
    _sum: { amount: true },
    where: {
      category: "ADVANCE",
      employeeId,
      createdAt: { gte: start, lte: end },
    },
  });

  return result._sum.amount ?? 0;
};

export const calculatePayrollFigures = ({
  grossPay,
  advancesTaken,
  savedAmount,
  today = new Date(),
  month,
  year,
}: {
  grossPay: number;
  advancesTaken: number;
  savedAmount: number;
  today?: Date;
  month: number;
  year: number;
}) => {
  const netPayable = grossPay - advancesTaken;
  // Savings can exceed what's owed if an advance is recorded later in the month.
  const remainingAmount = Math.max(netPayable - savedAmount, 0);

  const dailySaveTarget = Math.ceil(remainingAmount / daysLeftToSave(month, year, today));

  return {
    netPayable,
    remainingAmount,
    dailySaveTarget,
  };
};

/**
 * Recalculates an employee's payroll for a month from their recorded advances.
 * Call after anything that changes those advances. Does nothing if payroll
 * hasn't been started, or is already settled (PAID/CLOSED).
 */
export const syncPayrollAdvances = async (
  employeeId: string,
  month: number,
  year: number,
  db: Prisma.TransactionClient = prisma
) => {
  const payroll = await db.staffPayroll.findUnique({
    where: { employeeId_month_year: { employeeId, month, year } },
  });
  if (!payroll || payroll.status !== PayrollStatus.PENDING) return payroll;

  const advancesTaken = await calculateMonthlyAdvances(employeeId, month, year, db);
  const { netPayable, remainingAmount } = calculatePayrollFigures({
    grossPay: payroll.grossPay,
    advancesTaken,
    savedAmount: payroll.savedAmount,
    month,
    year,
  });

  return db.staffPayroll.update({
    where: { id: payroll.id },
    data: { advancesTaken, netPayable, remainingAmount },
  });
};

/**
 * How much revenue a physician personally brought in for a given month,
 * based on the transactions attributed to them. Discounts are taken off, so
 * commission is paid on what the clinic actually received. This matches
 * "revenue by clinician" in reports.
 */
export const calculatePhysicianRevenue = async (
  physicianId: string,
  month: number,
  year: number
) => {
  const { start, end } = getMonthRange(month, year);

  const result = await prisma.transaction.aggregate({
    _sum: { amount: true, discount: true },
    where: {
      physicianId,
      createdAt: { gte: start, lte: end },
    },
  });

  return (result._sum.amount ?? 0) - (result._sum.discount ?? 0);
};

/**
 * Suggests a gross pay figure for an employee for the given month.
 * - FIXED-pay physicians and non-physician employees: no suggestion, the
 *   figure is entered manually.
 * - COMMISSION_ONLY: revenue * commissionRate
 * - BASE_PLUS_COMMISSION: basePay + revenue * commissionRate
 *
 * Returns null when there's nothing to suggest (manual entry required).
 */
export const suggestGrossPay = async (
  employee: {
    physician: {
      id: string;
      payType: "FIXED" | "COMMISSION_ONLY" | "BASE_PLUS_COMMISSION";
      commissionRate: number;
      basePay: number;
    } | null;
  },
  month: number,
  year: number
): Promise<{ suggestedGrossPay: number; revenue: number } | null> => {
  const physician = employee.physician;
  if (!physician || physician.payType === "FIXED") return null;

  const revenue = await calculatePhysicianRevenue(physician.id, month, year);
  const commission = Math.round(revenue * physician.commissionRate); // whole francs

  const suggestedGrossPay =
    physician.payType === "BASE_PLUS_COMMISSION" ? physician.basePay + commission : commission;

  return { suggestedGrossPay, revenue };
};