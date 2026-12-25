import { useEffect, useState } from "react";
import { createEmployee, EMPLOYEE_ROLE_LABELS, type EmployeeRole } from "../../api/employees";
import { getClinicalStaff, type ClinicalStaff } from "../../api/clinicalStaff";

const ROLES = Object.entries(EMPLOYEE_ROLE_LABELS) as [EmployeeRole, string][];

interface Props {
  refreshTrigger: number; // changes when links may have changed
  onSuccess?: () => void;
}

export default function FormEmployee({ refreshTrigger, onSuccess }: Props) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<EmployeeRole>("RECEPTIONIST");
  const [department, setDepartment] = useState("");
  const [physicianId, setPhysicianId] = useState("");
  const [clinicians, setClinicians] = useState<ClinicalStaff[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getClinicalStaff()
      .then((data) => setClinicians(data.filter((c) => c.active && !c.employeeId)))
      .catch((err) => console.error(err));
  }, [refreshTrigger]);

  // Picking a clinician fills in what we already know about them.
  const handleClinicianChange = (id: string) => {
    setPhysicianId(id);
    const clinician = clinicians.find((c) => c.id === id);
    if (!clinician) return;
    setName(clinician.name);
    if (clinician.role !== "OTHER") setRole(clinician.role);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Name is required.");
    setLoading(true);
    try {
      await createEmployee({
        name: name.trim(),
        roles: role,
        department: department.trim() || undefined,
        physicianId: physicianId || undefined,
      });
      setClinicians((prev) => prev.filter((c) => c.id !== physicianId));
      setName(""); setRole("RECEPTIONIST"); setDepartment(""); setPhysicianId("");
      onSuccess?.();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to add employee."
      );
    } finally { setLoading(false); }
  };

  return (
    <form className="card" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column" }}>
      <h3 style={{ fontSize: "var(--font-size-md)", fontWeight: 600, marginBottom: "var(--space-4)" }}>
        Add employee
      </h3>

      {clinicians.length > 0 && (
        <div className="form-group">
          <label htmlFor="employee-clinician">Clinical staff member (optional)</label>
          <select id="employee-clinician" value={physicianId} onChange={(e) => handleClinicianChange(e.target.value)}>
            <option value="">Not clinical staff</option>
            {clinicians.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}

      <div className="form-group">
        <label htmlFor="employee-name">Full name</label>
        <input id="employee-name" type="text" placeholder="e.g. Jane Uwase" value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="form-group">
        <label htmlFor="employee-role">Role</label>
        <select id="employee-role" value={role} onChange={(e) => setRole(e.target.value as EmployeeRole)}>
          {ROLES.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="employee-department">Department (optional)</label>
        <input id="employee-department" type="text" value={department} onChange={(e) => setDepartment(e.target.value)} />
      </div>

      {error && <p className="field-error" style={{ marginBottom: "var(--space-3)" }}>{error}</p>}

      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? "Adding..." : "Add employee"}
      </button>
    </form>
  );
}
