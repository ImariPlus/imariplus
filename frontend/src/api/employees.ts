import api from "./index";

export type EmployeeRole =
  | "DOCTOR"
  | "NURSE"
  | "LAB_TECH"
  | "CLEANER"
  | "RECEPTIONIST"
  | "CASHIER"
  | "ADMIN"
  | "MANAGER";

export const EMPLOYEE_ROLE_LABELS: Record<EmployeeRole, string> = {
  DOCTOR: "Doctor",
  NURSE: "Nurse",
  LAB_TECH: "Lab Technician",
  CLEANER: "Cleaner",
  RECEPTIONIST: "Receptionist",
  CASHIER: "Cashier",
  ADMIN: "Administrator",
  MANAGER: "Manager",
};

export interface Employee {
  id: string;
  name: string;
  roles: EmployeeRole;
  department: string | null;
  physician?: { id: string; name: string } | null;
}

// Pass false for the employees who were removed.
export const getEmployees = async (active = true) => {
  const res = await api.get("/api/employees", { params: active ? undefined : { active: false } });
  return Array.isArray(res.data) ? (res.data as Employee[]) : [];
};

export const createEmployee = async (data: {
  name: string;
  roles: EmployeeRole;
  department?: string;
  physicianId?: string;
}) => {
  const res = await api.post("/api/employees", data);
  return res.data as Employee;
};

export const updateEmployee = async (
  id: string,
  data: {
    name?: string;
    roles?: EmployeeRole;
    department?: string;
    physicianId?: string | null; // null removes the link
    active?: boolean; // false removes the employee but keeps their history
  }
) => {
  const res = await api.put(`/api/employees/${id}`, data);
  return res.data as Employee;
};
