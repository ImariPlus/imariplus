import { useId } from "react";
import { PAY_TYPE_LABELS, type PayForm, type PayType } from "../../api/clinicalStaff";

interface Props {
  value: PayForm;
  onChange: (value: PayForm) => void;
}

const toNumber = (v: string) => (v === "" ? "" : Number(v));

// How a clinician is paid. Payroll uses this to suggest their pay.
export default function PayFields({ value, onChange }: Props) {
  const id = useId(); // the add and edit forms can be open together
  const { payType, percent, basePay } = value;

  return (
    <>
      <div className="form-group">
        <label htmlFor={`${id}-type`}>How are they paid?</label>
        <select
          id={`${id}-type`}
          value={payType}
          onChange={(e) => onChange({ ...value, payType: e.target.value as PayType })}
        >
          {(Object.entries(PAY_TYPE_LABELS) as [PayType, string][]).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
      </div>

      {payType !== "COMMISSION_ONLY" && (
        <div className="form-group">
          <label htmlFor={`${id}-base`}>
            {payType === "FIXED" ? "Monthly pay (RWF)" : "Base pay (RWF)"}
          </label>
          <input
            id={`${id}-base`}
            type="number"
            min={0}
            placeholder="e.g. 150000"
            value={basePay}
            onChange={(e) => onChange({ ...value, basePay: toNumber(e.target.value) })}
          />
        </div>
      )}

      {payType !== "FIXED" && (
        <div className="form-group">
          <label htmlFor={`${id}-percent`}>Commission (% of what they bring in, after discounts)</label>
          <input
            id={`${id}-percent`}
            type="number"
            min={0.01}
            max={100}
            step={0.01}
            required
            placeholder="e.g. 30"
            value={percent}
            onChange={(e) => onChange({ ...value, percent: toNumber(e.target.value) })}
          />
        </div>
      )}
    </>
  );
}
