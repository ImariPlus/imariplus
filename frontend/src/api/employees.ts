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

export const getEmployees = async () => {
  const res = await api.get("/api/employees");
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
