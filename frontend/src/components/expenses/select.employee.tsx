import { useEffect, useState } from "react";
import { getEmployees, type Employee } from "../../api/employees";

interface Props {
  id?: string;
  value: string;
  onChange: (employeeId: string) => void;
}

// Picks which employee a staff advance was given to.
export default function SelectEmployee({ id, value, onChange }: Props) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let mounted = true;
    getEmployees()
      .then((data) => {
        if (!mounted) return;
        setEmployees(data);
        setStatus("ready");
      })
      .catch((err) => {
        console.error(err);
        if (mounted) setStatus("error");
      });
    return () => { mounted = false; };
  }, []);

  const placeholder =
    status === "loading" ? "Loading employees..."
    : status === "error" ? "Couldn't load employees"
    : employees.length === 0 ? "No employees yet. Add one on the Employees page"
    : "Select an employee...";

  return (
    <select id={id} aria-label="Employee" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
    </select>
  );
}
