import { useState } from "react";
import { type StaffPayroll, addDailySave, finalizePayroll, initPayroll, previewPayroll } from "../../api/payroll";
import { askToConfirm } from "../../utils/popup";
import TakeBack from "./take.back";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "var(--color-warning)",
  PAID: "var(--color-success)",
  CLOSED: "var(--color-text-muted)",
};

interface Props {
  payroll: StaffPayroll;
  leftToday?: number; // still to put aside today; only for this month
  canManage: boolean;
  onUpdated: () => void;
}

export default function ItemPayroll({ payroll, leftToday = 0, canManage, onUpdated }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [saveAmount, setSaveAmount] = useState<number | "">("");
  const [saving, setSaving] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const pct = payroll.netPayable > 0
    ? Math.min(Math.round((payroll.savedAmount / payroll.netPayable) * 100), 100)
    : 0;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const isLocked = payroll.status === "PAID" || payroll.status === "CLOSED";

  const handleSave = async () => {
    if (!saveAmount || Number(saveAmount) <= 0) return;
    setError(""); setSaving(true);
    try {
      await addDailySave({
        employeeId: payroll.employeeId,
        month: payroll.month,
        year: payroll.year,
        amountSavedToday: Number(saveAmount),
      });
      setSaveAmount("");
      onUpdated();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to save amount."
      );
    } finally { setSaving(false); }
  };

  const payType = payroll.employee.physician?.payType ?? "FIXED";

  // Commission is worked out when payroll starts, so bring it up to date with
  // what the clinician has brought in since.
  const handleUpdateCommission = async () => {
    setError(""); setNotice(""); setUpdating(true);
    const period = { employeeId: payroll.employeeId, month: payroll.month, year: payroll.year };
    try {
      const { suggestion } = await previewPayroll(period);
      if (!suggestion) return setError("This employee isn't paid by commission.");
      const { suggestedGrossPay, revenue } = suggestion;
      if (suggestedGrossPay === payroll.grossPay) return setNotice("Commission is already up to date.");
      const confirmed = await askToConfirm({
        title: `Update ${payroll.employee.name}'s commission?`,
        message:
          `They've brought in ${revenue.toLocaleString()} RWF this month, after discounts.\n\n` +
          `Gross pay will change from ${payroll.grossPay.toLocaleString()} to ${suggestedGrossPay.toLocaleString()} RWF.`,
        confirmLabel: "Update",
      });
      if (!confirmed) return;
      await initPayroll({ ...period, grossPay: suggestedGrossPay });
      onUpdated();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to update commission."
      );
    } finally { setUpdating(false); }
  };

  const handleFinalize = async (status: "PAID" | "CLOSED") => {
    const unsaved = payroll.remainingAmount > 0
      ? `${payroll.remainingAmount.toLocaleString()} RWF of this salary hasn't been put aside yet.\n\n`
      : "";
    const confirmed = await askToConfirm(
      status === "PAID"
        ? {
            title: `Mark ${payroll.employee.name} as paid?`,
            message: `${unsaved}This locks their salary for the month, and it can't be undone here.`,
            confirmLabel: "Mark paid",
          }
        : {
            title: `Close ${payroll.employee.name}'s payroll?`,
            message: `${unsaved}This locks their salary without marking it as paid, and it can't be undone here.`,
            confirmLabel: "Close payroll",
          }
    );
    if (!confirmed) return;
    setFinalizing(true);
    try {
      await finalizePayroll({ employeeId: payroll.employeeId, month: payroll.month, year: payroll.year, status });
      onUpdated();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to finalize payroll."
      );
    } finally { setFinalizing(false); }
  };

  return (
    <div className={`payroll-card ${expanded ? "payroll-card--open" : ""}`}>
      {/* Main row */}
      <div className="payroll-card__main" onClick={() => setExpanded((p) => !p)}>
        {/* Progress ring + avatar */}
        <div className="payroll-ring-wrap">
          <svg width="80" height="80" className="payroll-ring">
            <circle
              cx="40" cy="40" r={radius}
              fill="none"
              stroke="var(--color-border)"
              strokeWidth="6"
            />
            <circle
              cx="40" cy="40" r={radius}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform="rotate(-90 40 40)"
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
          </svg>
          <div className="payroll-ring-label">{pct}%</div>
        </div>

        {/* Info */}
        <div className="payroll-card__info">
          <div className="payroll-card__name-row">
            <span className="payroll-card__name">{payroll.employee.name}</span>
            <span className="payroll-card__status" style={{ color: STATUS_COLORS[payroll.status] }}>
              {payroll.status}
            </span>
          </div>
          <div className="payroll-card__role">
            {payroll.employee.roles}
          </div>
          <div className="payroll-card__amounts">
            <span>Saved: <strong>{payroll.savedAmount.toLocaleString()} RWF</strong></span>
            <span>·</span>
            <span>Remaining: <strong>{payroll.remainingAmount.toLocaleString()} RWF</strong></span>
            {leftToday > 0 && (
              <>
                <span>·</span>
                <span>Today: <strong>{leftToday.toLocaleString()} RWF</strong></span>
              </>
            )}
          </div>
        </div>

        <span className={`timeline-chevron ${expanded ? "open" : ""}`}>⌄</span>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="payroll-card__details" onClick={(e) => e.stopPropagation()}>
          <div className="payroll-details-grid">
            <div className="payroll-detail-item">
              <span>Gross Pay</span>
              <strong>{payroll.grossPay.toLocaleString()} RWF</strong>
            </div>
            <div className="payroll-detail-item">
              <span>Advances Taken</span>
              <strong>{payroll.advancesTaken.toLocaleString()} RWF</strong>
            </div>
            <div className="payroll-detail-item">
              <span>Saved So Far</span>
              <strong>{payroll.savedAmount.toLocaleString()} RWF</strong>
            </div>
            <div className="payroll-detail-item">
              <span>Net Payable</span>
              <strong>{payroll.netPayable.toLocaleString()} RWF</strong>
            </div>
            <div className="payroll-detail-item">
              <span>Remaining</span>
              <strong>{payroll.remainingAmount.toLocaleString()} RWF</strong>
            </div>
            <div className="payroll-detail-item">
              <span>Status</span>
              <strong style={{ color: STATUS_COLORS[payroll.status] }}>{payroll.status}</strong>
            </div>
          </div>

          {canManage && !isLocked && (
            <div className="payroll-card__actions">
              <div className="payroll-save-row">
                <input
                  type="number"
                  placeholder="Amount to save today"
                  value={saveAmount}
                  onChange={(e) => setSaveAmount(e.target.value === "" ? "" : Number(e.target.value))}
                  min={1}
                />
                <button className="btn-primary" onClick={handleSave} disabled={saving || !saveAmount}>
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
              {leftToday > 0 && saveAmount !== leftToday && (
                <button className="btn-ghost" style={{ alignSelf: "flex-start" }} onClick={() => setSaveAmount(leftToday)}>
                  Use today's amount ({leftToday.toLocaleString()} RWF)
                </button>
              )}
              {payroll.savedAmount > 0 && (
                <TakeBack
                  available={payroll.savedAmount}
                  employee={{ employeeId: payroll.employeeId, month: payroll.month, year: payroll.year }}
                  onDone={onUpdated}
                />
              )}
              <div className="payroll-finalize-row">
                {payType !== "FIXED" && (
                  <button className="btn-ghost" onClick={handleUpdateCommission} disabled={updating}>
                    {updating ? "Checking..." : "Update commission"}
                  </button>
                )}
                <button className="btn-ghost" onClick={() => handleFinalize("CLOSED")} disabled={finalizing}>
                  Mark Closed
                </button>
                <button className="btn-primary" onClick={() => handleFinalize("PAID")} disabled={finalizing}>
                  Mark Paid
                </button>
              </div>
            </div>
          )}

          {isLocked && (
            <p style={{ fontSize: "var(--font-size-sm)", color: "var(--color-text-muted)", marginTop: "var(--space-3)" }}>
              This payroll is {payroll.status.toLowerCase()} and can no longer be modified.
            </p>
          )}

          {notice && (
            <p role="status" style={{ fontSize: "var(--font-size-sm)", color: "var(--color-text-muted)" }}>{notice}</p>
          )}
          {error && <p className="field-error" style={{ marginTop: "var(--space-2)" }}>{error}</p>}
        </div>
      )}
    </div>
  );
}