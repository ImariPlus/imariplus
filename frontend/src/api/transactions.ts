import api from "./index";

export type PaymentMethod = "CASH" | "MOBILE" | "BANK";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  MOBILE: "Mobile Money",
  BANK: "Bank Transfer",
};

export interface Transaction {
  id: string;
  clientName: string;
  amount: number;
  discount: number | null;
  notes: string | null;
  paymentMethod: PaymentMethod;
  createdAt: string;
  physician: { id: string; name: string };
  createdBy: { id: string; name: string };
}

export const getTransactions = async () => {
  const res = await api.get("/api/transactions");
  return Array.isArray(res.data) ? (res.data as Transaction[]) : [];
};

export const updateTransaction = async (
  id: string,
  data: {
    clientName: string;
    physicianId: string;
    amount: number;
    discount: number;
    paymentMethod: PaymentMethod;
    notes: string;
  }
) => {
  await api.put(`/api/transactions/${id}`, data);
};

export const deleteTransaction = async (id: string) => {
  await api.delete(`/api/transactions/${id}`);
};
