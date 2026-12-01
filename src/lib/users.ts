// Ported from the web app's AdminPortal.tsx — user/role shapes shared by the
// Admin dashboard's Users tab and the order-assignment box.

export interface BubbleUser {
  _id: string;
  email: string;
  FirstName?: string;
  LastName?: string;
  phone?: string;
  ContactNumber?: string;
  Role?: string;
  userRole?: string;
  authentication?: { email: { email: string } };
  "Created Date": number;
}

export interface BubbleSalesperson {
  _id: string;
  email: string;
  FirstName?: string;
  LastName?: string;
  role?: string;
}

export const ASSIGNABLE_ROLES = [
  { value: "admin", label: "Admin" },
  { value: "salesperson", label: "Salesperson" },
  { value: "vendor", label: "Vendor" },
  { value: "hr", label: "HR" },
  { value: "accounts", label: "Accounts" },
  { value: "staff", label: "Staff" },
  { value: "Client", label: "Customer" },
] as const;

export const ROLE_FILTERS = [
  { value: "all", label: "All Roles" },
  { value: "admin", label: "Admin" },
  { value: "salesperson", label: "Salesperson" },
  { value: "vendor", label: "Vendor" },
  { value: "hr", label: "HR" },
  { value: "accounts", label: "Accounts" },
  { value: "staff", label: "Staff" },
  { value: "customer", label: "Customer" },
] as const;

// Role is what actually gates portal access — userRole is only a fallback for
// accounts where Role is missing entirely.
export function getUserRole(user: { userRole?: string; Role?: string }): string {
  if (user.Role === "Client") return "customer";
  if (user.Role) return user.Role;
  return user.userRole || "customer";
}

export function resolveUserDisplayName(u: BubbleUser | BubbleSalesperson | undefined | null): string | undefined {
  if (!u) return undefined;
  if (u.FirstName) return `${u.FirstName} ${u.LastName ?? ""}`.trim();
  return u.email ?? (u as BubbleUser).authentication?.email?.email;
}

export const ROLE_BADGE_COLORS: Record<string, { bg: string; text: string }> = {
  admin: { bg: "#f3e8ff", text: "#7e22ce" },
  salesperson: { bg: "#dbeafe", text: "#1d4ed8" },
  vendor: { bg: "#fef3c7", text: "#b45309" },
  hr: { bg: "#fce7f3", text: "#be185d" },
  accounts: { bg: "#ccfbf1", text: "#0f766e" },
  staff: { bg: "#e0e7ff", text: "#4338ca" },
  customer: { bg: "#f3f4f6", text: "#6b7280" },
};
