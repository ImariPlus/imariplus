import api from "./index";

export type ClinicalRole = "DOCTOR" | "NURSE" | "LAB_TECH" | "OTHER";

export const CLINICAL_ROLE_LABELS: Record<ClinicalRole, string> = {
  DOCTOR: "Doctor",
  NURSE: "Nurse",
  LAB_TECH: "Lab Technician",
  OTHER: "Other",
};

export const CLINICAL_ROLE_COLORS: Record<ClinicalRole, string> = {
  DOCTOR: "var(--color-primary)",
  NURSE: "var(--color-success)",
  LAB_TECH: "var(--color-info)",
  OTHER: "var(--color-text-muted)",
};

export type PayType = "FIXED" | "COMMISSION_ONLY" | "BASE_PLUS_COMMISSION";

export const PAY_TYPE_LABELS: Record<PayType, string> = {
  FIXED: "Fixed monthly pay",
  COMMISSION_ONLY: "Commission only",
  BASE_PLUS_COMMISSION: "Base pay + commission",
};

export interface PaySettings {
  payType: PayType;
  commissionRate: number; // fraction: 0.3 means 30%
  basePay: number;
}

const toPercent = (rate: number) => Math.round(rate * 10000) / 100;

// What the pay fields hold while being edited; the rate is a percentage here.
export interface PayForm {
  payType: PayType;
  percent: number | "";
  basePay: number | "";
}

export const toPayForm = (pay?: PaySettings): PayForm => ({
  payType: pay?.payType ?? "FIXED",
  percent: pay?.commissionRate ? toPercent(pay.commissionRate) : "",
  basePay: pay?.basePay || "",
});

export const fromPayForm = ({ payType, percent, basePay }: PayForm): PaySettings => ({
  payType,
  commissionRate: payType === "FIXED" ? 0 : Number(percent) / 100,
  basePay: payType === "COMMISSION_ONLY" ? 0 : Number(basePay),
});

export const describePay = ({ payType, commissionRate, basePay }: PaySettings) => {
  const base = `${basePay.toLocaleString()} RWF`;
  const commission = `${toPercent(commissionRate)}% commission`;
  if (payType === "COMMISSION_ONLY") return commission;
  if (payType === "BASE_PLUS_COMMISSION") return `${base} + ${commission}`;
  return basePay > 0 ? `${base} per month` : "Pay not set";
};

export interface ClinicalStaff extends PaySettings {
  id: string;
  name: string;
  role: ClinicalRole;
  active: boolean;
  employeeId?: string | null;
  createdAt: string;
}

export interface StaffStats {
  count: number;
  totalRevenue: number;
  average: number;
  paymentMethods: Record<string, number>;
}

export const getClinicalStaff = async () => {
  const res = await api.get("/api/physicians");
  return Array.isArray(res.data) ? res.data as ClinicalStaff[] : [];
};

export const createClinicalStaff = async (data: {
  name: string;
  role: ClinicalRole;
} & PaySettings) => {
  const res = await api.post("/api/physicians", data);
  return res.data as ClinicalStaff;
};

export const updateClinicalStaff = async (
  id: string,
  data: { name?: string; role?: ClinicalRole; active?: boolean } & Partial<PaySettings>
) => {
  const res = await api.put(`/api/physicians/${id}`, data);
  return res.data as ClinicalStaff;
};

export const deleteClinicalStaff = async (id: string) => {
  await api.delete(`/api/physicians/${id}`);
};

export const getStaffStats = async (id: string) => {
  const res = await api.get(`/api/physicians/${id}/stats`);
  return res.data as StaffStats;
};