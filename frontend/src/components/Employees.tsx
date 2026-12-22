import { useEffect, useState } from "react";
import { getEmployees, EMPLOYEE_ROLE_LABELS, type Employee } from "../api/employees";
import FormEmployee from "./employees/form.employees";
import "../styles/users.css";

export default function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let mounted = true;
    getEmployees()
      .then((data) => {
        if (!mounted) return;
        setEmployees(data);
        setError("");
      })
      .catch((err) => {
        console.error(err);
        if (mounted) setError("Couldn't load employees.");
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [refreshTrigger]);

  return (
    <div className="page">
      <div className="page-header">
        <h2>Employees</h2>
        <p>Everyone who can be paid through payroll or given an advance</p>
      </div>

      <div className="split-layout">
        <aside>
          <FormEmployee onSuccess={() => setRefreshTrigger((p) => p + 1)} />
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
              <div key={e.id} className="user-item">
                <div className="user-item__avatar" style={{ background: "var(--color-primary)" }}>
                  {e.name.charAt(0).toUpperCase()}
                </div>
                <div className="user-item__info">
                  <span className="user-item__name">{e.name}</span>
                  <span className="user-item__email">
                    {[e.department, e.physician && `Linked to ${e.physician.name}`].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <span className="badge">{EMPLOYEE_ROLE_LABELS[e.roles]}</span>
              </div>
            ))
          )}
        </main>
      </div>
    </div>
  );
}
