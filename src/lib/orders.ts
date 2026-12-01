// Shared order shape/helpers — mirrors the web app's AdminPortal.tsx (BubbleOrder,
// statusColor, statusLabel, formatDate) so admin/salesperson/vendor screens stay
// consistent with the web dashboards they're reflecting.

export interface BubbleOrder {
  _id: string;
  orderNo: string;
  invoiceNumber: string;
  fullName: string;
  total?: number;
  email: string;
  phone: string;
  paidStatus?: string;
  paidAmount: number;
  status: string;
  payment_status: string;
  "Created Date": number;
  orderDate?: string | number;
  paidOn?: string | number;
  confirmedOn?: string | number;
  installationDate?: number;
  homeZipCode?: string;
  homeUnit?: string;
  paid?: boolean;
  items?: string[];
  project?: string;
  assignedTo?: string;
  assignedToName?: string;
  assignedToList?: string[];
  assignedToNames?: string[];
  doNumber?: string;
  imageLibrary?: string[];
  siteVisitDate?: string;
  site_visit_date?: string;
  inspector_name?: string;
  inspection_date?: string;
  site_visit_photos?: string;
  signed_do?: string;
  completion_photos?: string;
  corrected_address?: string;
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  confirmed: { bg: "#d1fae5", text: "#047857" },
  pending: { bg: "#fef3c7", text: "#b45309" },
  Confirmed: { bg: "#d1fae5", text: "#047857" },
  "Order Confirmed": { bg: "#d1fae5", text: "#047857" },
  Pending: { bg: "#fef3c7", text: "#b45309" },
  in_progress: { bg: "#dbeafe", text: "#1d4ed8" },
  completed: { bg: "#f3f4f6", text: "#4b5563" },
  cancelled: { bg: "#fee2e2", text: "#b91c1c" },
};

export function statusColor(s: string): { bg: string; text: string } {
  return STATUS_COLORS[s] ?? { bg: "#f3f4f6", text: "#4b5563" };
}

export function statusLabel(s: string): string {
  if (String(s).toLowerCase().replace(/[\s_]/g, "") === "orderconfirmed") return "Order Confirmed";
  if (String(s).toLowerCase() === "confirmed") return "Order Confirmed";
  return s.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export function formatDate(ts?: number | string): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" });
}

// Bubble's built-in "Created Date" is when the cart/project was first
// started, not when the order was actually placed — orderDate is the real
// order-placement timestamp; fall back for older records that predate it.
export function getOrderDate(order: Pick<BubbleOrder, "orderDate" | "paidOn" | "confirmedOn" | "Created Date">): number | string | undefined {
  return order.orderDate || order.paidOn || order.confirmedOn || order["Created Date"];
}

export function formatDateTime(ts?: number | string): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" });
}

export function money(n?: number): string {
  return `$${(n ?? 0).toLocaleString("en-SG", { minimumFractionDigits: 2 })}`;
}

export type OrderStage = "Fabrication" | "Installation" | "Completion";

export function getStage(s: string): OrderStage {
  const l = s?.toLowerCase();
  if (l === "confirmed") return "Fabrication";
  if (l === "in_progress") return "Installation";
  if (l === "completed") return "Completion";
  return "Fabrication";
}

export function getProgress(s: string): number {
  const l = s?.toLowerCase();
  if (l === "confirmed") return 25;
  if (l === "in_progress") return 65;
  if (l === "completed") return 100;
  return 10;
}

export const STAGE_COLORS: Record<OrderStage, { bg: string; text: string }> = {
  Fabrication: { bg: "#ede9fe", text: "#6d28d9" },
  Installation: { bg: "#dbeafe", text: "#1d4ed8" },
  Completion: { bg: "#d1fae5", text: "#047857" },
};
