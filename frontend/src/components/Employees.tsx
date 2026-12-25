import { useEffect, useState } from "react";
import { getEmployees, type Employee } from "../api/employees";
import FormEmployee from "./employees/form.employees";
import ItemEmployee from "./employees/item.employees";
import "../styles/users.css";

export default function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [removed, setRemoved] = useState<Employee[]>([]);
  const [showRemoved, setShowRemoved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let mounted = true;
    Promise.all([getEmployees(), getEmployees(false)])
      .then(([current, past]) => {
        if (!mounted) return;
        setEmployees(current);
        setRemoved(past);
        setError("");
      })
      .catch((err) => {
        console.error(err);
        if (mounted) setError("Couldn't load employees.");
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [refreshTrigger]);

  const refresh = () => setRefreshTrigger((p) => p + 1);

  return (
    <div className="page">
      <div className="page-header">
        <h2>Employees</h2>
        <p>Everyone who can be paid through payroll or given an advance</p>
      </div>

      <div className="split-layout">
        <aside>
          <FormEmployee refreshTrigger={refreshTrigger} onSuccess={refresh} />
        </aside>
        <main style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          {error ? (
            <p className="field-error">{error}</p>
          ) : loading ? (
            <p className="empty-state">Loading employees...</p>
          ) : employees.length === 0 ? (
            <p className="empty-state">No employees yet. Add the first one to start payroll.</p>
          ) : (
            employees.map((e) => (
              <ItemEmployee key={e.id} employee={e} onUpdated={refresh} />
            ))
          )}

          {removed.length > 0 && (
            <>
              <button
                className="btn-ghost"
                style={{ alignSelf: "flex-start" }}
                aria-expanded={showRemoved}
                onClick={() => setShowRemoved((p) => !p)}
              >
                {showRemoved ? "Hide" : "Show"} removed employees ({removed.length})
              </button>
              {showRemoved && removed.map((e) => (
                <ItemEmployee key={e.id} employee={e} removed onUpdated={refresh} />
              ))}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
