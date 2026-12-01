// Same set the web app's Router checks (src/App.tsx, ADMIN_ROLES) — a signed-in
// account with none of these roles is a customer, not staff. There is no separate
// "customer" role value in Bubble; the absence of a recognized staff role IS the signal.
export const STAFF_ROLES = new Set(["admin", "salesperson", "vendor", "hr", "staff", "accounts"]);

export function isStaffRole(role: string | null | undefined): boolean {
  return !!role && STAFF_ROLES.has(role);
}

// Reads Role off a /wf/get_current_user response the same way the web app does
// (src/context/AppContext.tsx, refreshUserRole): response.user.Role, falling back
// to response.Role directly depending on how the endpoint nests the user record.
export function roleFromMeResponse(res: any): string | null {
  const u = res?.response?.user ?? res?.response;
  return u?.Role ?? null;
}
