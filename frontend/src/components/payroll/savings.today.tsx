import { Link, useLocation } from "react-router-dom";
import type { SavingsPlan } from "../../api/payroll";
import "../../styles/Savings.css";

const rwf = (n: number) => `${Math.round(n).toLocaleString()} RWF`;

// The heart of Imari+: how much to put aside today so salaries are paid on time.
export default function SavingsToday({ plan }: { plan: SavingsPlan }) {
  const onPayrollPage = useLocation().pathname === "/payroll";
  const { daysLeft, target, savedToday, leftToday, stillNeeded, averageLeftPerDay } = plan;

  const missing = plan.withoutPayroll > 0 && (
    <p className="savings-today__note">
      {plan.withoutPayroll === 1 ? "1 employee has" : `${plan.withoutPayroll} employees have`} no payroll
      for this month yet, so the real amount is higher.
    </p>
  );

  if (plan.startedCount === 0) {
    return (
      <section className="savings-today">
        <h3>Put aside for salaries today</h3>
        <p className="savings-today__text">
          {plan.withoutPayroll > 0
            ? "Start this month's payroll to see how much to save each day."
            : "There are no salaries left to save for this month."}
        </p>
      </section>
    );
  }

  const covered = stillNeeded <= 0;
  const done = leftToday <= 0;
  const progress = target > 0 ? Math.min(Math.round((savedToday / target) * 100), 100) : 100;
  // At the usual pace, what would still be missing on payday?
  const shortfall = averageLeftPerDay === null
    ? 0
    : stillNeeded + savedToday - Math.max(averageLeftPerDay, 0) * daysLeft;

  return (
    <section className={`savings-today ${done ? "savings-today--done" : ""}`}>
      <h3>Put aside for salaries today</h3>
      <p className="savings-today__amount">
        {covered ? "All salaries are covered" : done ? "Done for today" : rwf(leftToday)}
      </p>

      {!covered && (
        <>
          <div className="savings-today__track" role="progressbar" aria-label="Saved today" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="savings-today__fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="savings-today__text">
            {rwf(savedToday)} of {rwf(target)} saved today · {rwf(plan.receivedToday)} received today
          </p>
          <p className="savings-today__text">
            {rwf(stillNeeded)} still needed, with {daysLeft === 1 ? "today the last day" : `${daysLeft} days left counting today`}.
          </p>
        </>
      )}

      {!covered && shortfall > 0 && averageLeftPerDay !== null && (
        <p className="savings-today__warning" role="note">
          {averageLeftPerDay > 0
            ? `This month you've had about ${rwf(averageLeftPerDay)} a day left after expenses.`
            : "This month your expenses have been as high as your income, or higher."}
          {" "}At that pace, salaries would be about {rwf(shortfall)} short, unless you have money from
          earlier or insurance payments coming in.
        </p>
      )}

      {missing}

      {!onPayrollPage && !covered && (
        <Link to="/payroll" className="btn-primary savings-today__link">{done ? "See payroll" : "Record savings"}</Link>
      )}
    </section>
  );
}
