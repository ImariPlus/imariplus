import { useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { getTransactions, type Transaction } from "../../api/transactions";
import ItemTransaction from "./item.transactions";
import "../../styles/Expenses.css";

const PAGE_SIZE = 20;

interface Props {
  physicians: { id: string; name: string }[];
  refreshTrigger: number;
}

const getRole = () => {
  const token = localStorage.getItem("token");
  if (!token) return "USER";
  try { return jwtDecode<{ role: string }>(token).role; }
  catch { return "USER"; }
};

export default function ListTransactions({ physicians, refreshTrigger }: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [changes, setChanges] = useState(0);
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const role = getRole();

  useEffect(() => {
    let mounted = true;
    getTransactions()
      .then((data) => {
        if (!mounted) return;
        setTransactions(data);
        setError("");
      })
      .catch((err) => {
        console.error(err);
        if (mounted) setError("Couldn't load transactions.");
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [refreshTrigger, changes]);

  const term = search.trim().toLowerCase();
  const matches = transactions.filter(
    (t) => t.clientName.toLowerCase().includes(term) || t.physician.name.toLowerCase().includes(term)
  );

  return (
    <section className="transaction-list">
      <div className="transaction-list__header">
        <h3>{role === "USER" ? "Your transactions" : "Recorded transactions"}</h3>
        <input
          type="search"
          aria-label="Search by client or physician"
          placeholder="Search client or physician"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setVisible(PAGE_SIZE); }}
        />
      </div>

      {error ? (
        <p className="field-error">{error}</p>
      ) : loading ? (
        <p className="empty-state">Loading transactions...</p>
      ) : matches.length === 0 ? (
        <p className="empty-state">{term ? "No transactions match your search." : "No transactions yet."}</p>
      ) : (
        <div className="expense-list">
          {matches.slice(0, visible).map((t) => (
            <ItemTransaction
              key={t.id}
              transaction={t}
              physicians={physicians}
              canEdit={role === "ADMIN" || role === "FINANCE"}
              canDelete={role === "ADMIN"}
              onChanged={() => setChanges((p) => p + 1)}
            />
          ))}
          {matches.length > visible && (
            <button className="btn-ghost" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
              Show more ({matches.length - visible} left)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
