import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  updateEmployee, EMPLOYEE_ROLE_LABELS, type Employee, type EmployeeRole,
} from "../../api/employees";
import { getClinicalStaff } from "../../api/clinicalStaff";
import { askToConfirm } from "../../utils/popup";

const ROLES = Object.entries(EMPLOYEE_ROLE_LABELS) as [EmployeeRole, string][];

interface Props {
  employee: Employee;
  removed?: boolean;
  onUpdated: () => void;
}

export default function ItemEmployee({ employee, removed = false, onUpdated }: Props) {
  const linked = employee.physician;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(employee.name);
  const [role, setRole] = useState<EmployeeRole>(employee.roles);
  const [department, setDepartment] = useState(employee.department ?? "");
  const [physicianId, setPhysicianId] = useState(linked?.id ?? "");
  const [clinicians, setClinicians] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const startEditing = async () => {
    setName(employee.name);
    setRole(employee.roles);
    setDepartment(employee.department ?? "");
    setPhysicianId(linked?.id ?? "");
    setClinicians(linked ? [linked] : []);
    setError("");
    setEditing(true);
    try {
      const staff = await getClinicalStaff();
      const free = staff.filter((c) => c.active && !c.employeeId && c.id !== linked?.id);
      setClinicians(linked ? [linked, ...free] : free);
    } catch (err) {
      console.error(err);
      setError("Couldn't load clinical staff.");
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Name is required.");
    setLoading(true);
    try {
      await updateEmployee(employee.id, {
        name: name.trim(),
        roles: role,
        department: department.trim(),
        physicianId: physicianId || null,
      });
      setEditing(false);
      onUpdated();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to update employee."
      );
    } finally { setLoading(false); }
  };

  const handleSetActive = async (active: boolean) => {
    if (!active) {
      const confirmed = await askToConfirm({
        title: `Remove ${employee.name} from your employees?`,
        message:
          "Their past pay and advances are kept, and any payroll already started can still be paid. You can restore them later." +
          (linked ? `\n\n${linked.name} stays under Clinical Staff until you deactivate them in Settings.` : ""),
        confirmLabel: "Remove",
        danger: true,
      });
      if (!confirmed) return;
    }
    setError(""); setLoading(true);
    try {
      await updateEmployee(employee.id, { active });
      onUpdated();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? `Failed to ${active ? "restore" : "remove"} employee.`
      );
      setLoading(false);
    }
  };

  if (editing) {
    return (
      <form className="user-item user-item__editing" onSubmit={handleUpdate}>
        <div className="user-item__fields">
          <input type="text" aria-label="Full name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as EmployeeRole)}>
            {ROLES.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
          </select>
          <input type="text" aria-label="Department" placeholder="Department (optional)" value={department} onChange={(e) => setDepartment(e.target.value)} />
          <select aria-label="Linked clinical staff member" value={physicianId} onChange={(e) => setPhysicianId(e.target.value)}>
            <option value="">Not clinical staff</option>
            {clinicians.map((c) => <option key={c.id} value={c.id}>{`Linked to ${c.name}`}</option>)}
          </select>
        </div>
        {error && <p className="field-error">{error}</p>}
        <div className="user-item__actions">
          <button type="submit" className="btn-primary" disabled={loading}>{loading ? "Saving..." : "Save"}</button>
          <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div className="user-item">
      <div className="user-item__avatar" style={{ background: "var(--color-primary)" }}>
        {employee.name.charAt(0).toUpperCase()}
      </div>
      <div className="user-item__info">
        <span className="user-item__name">{employee.name}</span>
        <span className="user-item__email">
          {[employee.department, linked && `Linked to ${linked.name}`].filter(Boolean).join(" · ")}
        </span>
        {error && <span className="field-error">{error}</span>}
      </div>
      <span className="badge">{EMPLOYEE_ROLE_LABELS[employee.roles]}</span>
      <div className="user-item__actions">
        {removed ? (
          <button className="btn-ghost" onClick={() => handleSetActive(true)} disabled={loading}>Restore</button>
        ) : (
          <>
            <button className="btn-ghost" onClick={startEditing} disabled={loading} title="Edit"><Pencil size={15} /></button>
            <button className="btn-ghost" onClick={() => handleSetActive(false)} disabled={loading} title="Remove"><Trash2 size={15} /></button>
          </>
        )}
      </div>
    </div>
  );
}
