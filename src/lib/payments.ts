// Ported verbatim from the web app's src/lib/payments.ts — pure data logic,
// no DOM/React dependency, so it carries over unchanged.

export type PaymentStatus = "awaiting_invoice" | "pending_payment" | "partially_paid" | "paid";

export const DOCUMENT_TYPES = ["Invoice", "Quotation"] as const;
export const PAYMENT_TYPES = ["Deposit", "COD", "Full Payment", "Final"] as const;
export const WORK_TYPES = ["Purchase Raw", "Carpentry", "Table Top", "Aluminium", "Ceiling", "Air-con", "Other"] as const;
export const CURRENCIES = ["SGD", "MYR"] as const;

export interface PaymentRequestProject {
  projectName: string;
  quotationNo: string;
  amount: number;
}

export interface PaymentRequest {
  id: string;
  documentType: string;
  supplier: string;
  projects: PaymentRequestProject[];
  workType: string;
  scope: string;
  documentDate: string;
  invoiceNumber: string;
  invoiceUrl: string;
  invoiceUploadedAt: string;
  currency: string;
  amount: number;
  paidAmount: number;
  balance: number;
  paymentType: string;
  paymentTerms: string;
  estPaymentDate: string;
  urgent: boolean;
  status: PaymentStatus;
  xeroEntered: boolean;
  pic: string;
  requestedBy: string;
  createdAt: number;
}

export function projectsLabel(projects: PaymentRequestProject[]): string {
  return projects.map((p) => p.projectName).filter(Boolean).join(", ") || "—";
}

export function deriveStatus(amount: number, paidAmount: number, invoiceUrl: string): PaymentStatus {
  if (amount > 0 && paidAmount >= amount) return "paid";
  if (paidAmount > 0) return "partially_paid";
  if (!invoiceUrl) return "awaiting_invoice";
  return "pending_payment";
}

export function toDateInput(raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "";
  const asNumber = typeof raw === "number" ? raw : /^\d+$/.test(String(raw)) ? Number(raw) : NaN;
  const d = !isNaN(asNumber) ? new Date(asNumber) : new Date(raw as string);
  if (isNaN(d.getTime())) return String(raw);
  return d.toISOString().slice(0, 10);
}

export function formatDateTime(raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  const asNumber = typeof raw === "number" ? raw : /^\d+$/.test(String(raw)) ? Number(raw) : NaN;
  const d = !isNaN(asNumber) ? new Date(asNumber) : new Date(raw as string);
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" });
}

function parseProjects(raw: unknown): PaymentRequestProject[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((p) => ({
        projectName: String(p?.projectName ?? p?.project_name ?? ""),
        quotationNo: String(p?.quotationNo ?? p?.quotation_no ?? ""),
        amount: Number(p?.amount ?? 0) || 0,
      }))
      .filter((p) => p.projectName);
  } catch {
    return [];
  }
}

export function mapPaymentRequests(rows: any[]): PaymentRequest[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const amount = Number(r.amount ?? 0);
    const paidAmount = Number(r.paid_amount ?? 0);
    const invoiceUrl = r.invoice_file ?? "";
    return {
      id: r._id,
      documentType: r.document_type ?? "Invoice",
      supplier: r.supplier ?? "",
      projects: parseProjects(r.projects_json),
      workType: r.work_type ?? "",
      scope: r.scope ?? "",
      documentDate: toDateInput(r.document_date),
      invoiceNumber: r.invoice_number ?? "",
      invoiceUrl,
      invoiceUploadedAt: r.invoice_uploaded_at ? String(r.invoice_uploaded_at) : "",
      currency: r.currency || "SGD",
      amount,
      paidAmount,
      balance: Math.max(0, amount - paidAmount),
      paymentType: r.payment_type ?? "",
      paymentTerms: r.payment_terms ?? "",
      estPaymentDate: toDateInput(r.est_payment_date),
      urgent: r.urgent === "yes" || r.urgent === true,
      status: deriveStatus(amount, paidAmount, invoiceUrl),
      xeroEntered: r.xero_entered === "yes" || r.xero_entered === true,
      pic: r.pic ?? "",
      requestedBy: r.requested_by_name ?? "",
      createdAt: Number(r["Created Date"] ?? 0),
    };
  });
}

export interface PaymentRecordEntry {
  id: string;
  amount: number;
  paymentDate: string;
  paidFrom: string;
  reference: string;
  slipUrl: string;
  createdAt: number;
}

export function mapPaymentRecords(rows: any[]): PaymentRecordEntry[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => ({
      id: r._id,
      amount: Number(r.amount ?? 0),
      paymentDate: toDateInput(r.payment_date),
      paidFrom: r.paid_from ?? "",
      reference: r.reference ?? "",
      slipUrl: r.slip_url ?? "",
      createdAt: Number(r["Created Date"] ?? 0),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export const STATUS_LABEL: Record<PaymentStatus, string> = {
  awaiting_invoice: "Awaiting invoice",
  pending_payment: "Pending payment",
  partially_paid: "Partially paid",
  paid: "Paid",
};

export function isUrgent(r: PaymentRequest, today = new Date()): boolean {
  if (r.balance <= 0) return false;
  if (r.urgent) return true;
  if (!r.estPaymentDate) return false;
  const due = new Date(r.estPaymentDate);
  if (isNaN(due.getTime())) return false;
  return (due.getTime() - today.getTime()) / 86400000 <= 3;
}

export function money(n: number, currency: string = "SGD"): string {
  return `${currency} ${n.toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
