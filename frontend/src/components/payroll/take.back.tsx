import { useState } from "react";
import { takeBackSavings } from "../../api/payroll";
import "../../styles/Savings.css";

const REASONS = ["Typed the wrong amount", "Used for an emergency", "Used for other clinic expenses"];
const OTHER = "Other";

interface Props {
  available: number; // how much has been saved
  employee?: { employeeId: string; month: number; year: number }; // leave out for everyone
  onDone: () => void;
}

export default function TakeBack({ available, employee, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<number | "">("");
  const [reason, setReason] = useState("");
  const [otherReason, setOtherReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    setOpen(false); setAmount(""); setReason(""); setOtherReason(""); setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setSaving(true);
    try {
      await takeBackSavings({
        ...employee,
        amount: Number(amount),
        reason: reason === OTHER ? otherReason.trim() : reason,
      });
      close();
      onDone();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to take the money back out."
      );
    } finally { setSaving(false); }
  };

  if (!open) {
    return (
      <button type="button" className="take-back__open" onClick={() => setOpen(true)}>
        Take money back out
      </button>
    );
  }

  return (
    <form className="take-back" onSubmit={handleSubmit}>
      <p className="take-back__title">Take money back out</p>
      <p className="savings-today__text">
        {available.toLocaleString()} RWF saved{employee ? "" : " for everyone this month"}. The timeline keeps the
        original saving and shows this next to it.
      </p>
      <label>
        Amount to take out (RWF)
        <input
          type="number"
          min={1}
          max={Math.floor(available)}
          step={1}
          required
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
        />
      </label>
      <label>
        Why?
        <select required value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="" disabled>Choose a reason</option>
          {[...REASONS, OTHER].map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      {reason === OTHER && (
        <label>
          What happened?
          <input type="text" required maxLength={200} value={otherReason} onChange={(e) => setOtherReason(e.target.value)} />
        </label>
      )}
      {error && <p className="field-error">{error}</p>}
      <div className="take-back__actions">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Saving..." : "Take out"}</button>
        <button type="button" className="btn-ghost" onClick={close} disabled={saving}>Cancel</button>
      </div>
    </form>
  );
}
