import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { saveForEveryone, type SavingsPlan } from "../../api/payroll";
import { askToConfirm } from "../../utils/popup";
import TakeBack from "./take.back";
import "../../styles/Savings.css";

const rwf = (n: number) => `${Math.round(n).toLocaleString()} RWF`;

interface Props {
  plan: SavingsPlan;
  onSaved: () => void;
}

function SaveForEveryone({ plan, onSaved }: Props) {
  const { leftToday, stillNeeded, startedCount } = plan;
  const [amount, setAmount] = useState<number | "">(leftToday || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const people = startedCount === 1 ? "1 salary" : `${startedCount} salaries`;
    const confirmed = await askToConfirm({
      title: `Put aside ${rwf(Number(amount))}?`,
      message: `It will be shared across ${people}. If something goes wrong, you can take money back out later.`,
      confirmLabel: "Save",
    });
    if (!confirmed) return;
    setError(""); setSaving(true);
    try {
      await saveForEveryone(Number(amount));
      onSaved();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to record savings."
      );
      setSaving(false);
    }
  };

  return (
    <form className="savings-today__form" onSubmit={handleSubmit}>
      <input
        type="number"
        aria-label="Amount to put aside for everyone (RWF)"
        placeholder={leftToday > 0 ? "Amount (RWF)" : "Save extra (optional)"}
        min={1}
        max={Math.ceil(stillNeeded)}
        step={1}
        required
        value={amount}
        onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
      />
      <button type="submit" className="btn-primary" disabled={saving || !amount}>
        {saving ? "Saving..." : "Save for everyone"}
      </button>
      {error && <p className="field-error">{error}</p>}
    </form>
  );
}

// The heart of Imari+: how much to put aside today so salaries are paid on time.
export default function SavingsToday({ plan, onSaved }: Props) {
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
        {covered ? (plan.withoutPayroll > 0 ? "Covered so far" : "All salaries are covered") : done ? "Done for today" : rwf(leftToday)}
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

      {/* The key starts the form afresh with the new amount after each save. */}
      {!covered && <SaveForEveryone key={stillNeeded} plan={plan} onSaved={onSaved} />}

      {plan.savedThisMonth > 0 && <TakeBack available={plan.savedThisMonth} onDone={onSaved} />}

      {!onPayrollPage && <Link to="/payroll" className="savings-today__link">See each person's savings</Link>}
    </section>
  );
}
