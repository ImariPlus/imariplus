import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { askToConfirm } from "../../utils/popup";
import {
  updateTransaction, deleteTransaction, PAYMENT_METHOD_LABELS,
  type PaymentMethod, type Transaction,
} from "../../api/transactions";

const METHODS = Object.entries(PAYMENT_METHOD_LABELS) as [PaymentMethod, string][];

interface Props {
  transaction: Transaction;
  physicians: { id: string; name: string }[];
  canEdit: boolean;
  canDelete: boolean;
  onChanged: () => void;
}

const toForm = (t: Transaction) => ({
  clientName: t.clientName,
  physicianId: t.physician.id,
  amount: t.amount as number | "",
  discount: (t.discount || "") as number | "",
  paymentMethod: t.paymentMethod,
  notes: t.notes ?? "",
});

const toNumber = (v: string) => (v === "" ? "" : Number(v));

const messageFrom = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

export default function ItemTransaction({ transaction: t, physicians, canEdit, canDelete, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(toForm(t));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const discount = t.discount ?? 0;
  // Keep the current clinician selectable even if they've since been removed from the list.
  const options = physicians.some((p) => p.id === t.physician.id) ? physicians : [t.physician, ...physicians];
  const set = (change: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...change }));

  const startEditing = () => { setForm(toForm(t)); setError(""); setEditing(true); };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      await updateTransaction(t.id, {
        ...form,
        amount: Number(form.amount),
        discount: Number(form.discount),
      });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(messageFrom(err, "Failed to update transaction."));
    } finally { setLoading(false); }
  };

  const handleDelete = async () => {
    const confirmed = await askToConfirm({
      title: "Delete this payment?",
      message: `${t.clientName}, ${(t.amount - discount).toLocaleString()} RWF. This can't be undone.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!confirmed) return;
    setError(""); setLoading(true);
    try {
      await deleteTransaction(t.id);
      onChanged();
    } catch (err) {
      setError(messageFrom(err, "Failed to delete transaction."));
      setLoading(false);
    }
  };

  if (editing) {
    return (
      <form className="expense-item transaction-edit" onSubmit={handleUpdate}>
        <div className="transaction-edit__fields">
          <label>
            Client name
            <input type="text" required value={form.clientName} onChange={(e) => set({ clientName: e.target.value })} />
          </label>
          <label>
            Physician
            <select value={form.physicianId} onChange={(e) => set({ physicianId: e.target.value })}>
              {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>
            Amount
            <input type="number" required min={1} step="any" value={form.amount} onChange={(e) => set({ amount: toNumber(e.target.value) })} />
          </label>
          <label>
            Discount
            <input type="number" min={0} step="any" value={form.discount} onChange={(e) => set({ discount: toNumber(e.target.value) })} />
          </label>
          <label>
            Payment method
            <select value={form.paymentMethod} onChange={(e) => set({ paymentMethod: e.target.value as PaymentMethod })}>
              {METHODS.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
          </label>
          <label>
            Notes
            <input type="text" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
        </div>
        {error && <p className="field-error">{error}</p>}
        <div className="expense-item-actions">
          <button type="submit" className="btn-primary" disabled={loading}>{loading ? "Saving..." : "Save"}</button>
          <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </form>
    );
  }

  const date = new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="expense-item">
      <div className="expense-item-main">
        <span className="expense-title">{t.clientName}</span>
        <span className="expense-meta">
          {date} · {t.physician.name} · {PAYMENT_METHOD_LABELS[t.paymentMethod]} · by {t.createdBy.name}
          {discount > 0 && <> · {discount.toLocaleString()} RWF discount</>}
          {t.notes && <> · <em>{t.notes}</em></>}
        </span>
        {error && <span className="field-error">{error}</span>}
      </div>
      <span className="expense-amount">{(t.amount - discount).toLocaleString()} RWF</span>
      {(canEdit || canDelete) && (
        <div className="expense-item-actions">
          {canEdit && (
            <button className="btn-ghost" onClick={startEditing} disabled={loading} title="Edit"><Pencil size={15} /></button>
          )}
          {canDelete && (
            <button className="btn-ghost" onClick={handleDelete} disabled={loading} title="Delete"><Trash2 size={15} /></button>
          )}
        </div>
      )}
    </div>
  );
}
