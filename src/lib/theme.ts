// Staff screens' palette — unchanged, still used by every existing screen.
export const colors = {
  bg: "#EBEBEB",
  card: "#FFFFFF",
  primary: "#5B4EE8",
  primaryDark: "#4a3dd4",
  text: "#1C1B1F",
  muted: "#888888",
  faint: "#BBBBBB",
  border: "#E5E5E5",
  danger: "#D9534F",
  success: "#2E9D5B",
  warning: "#B45309",
};

// Accent for the admin/salesperson/vendor/hr/accounts portal screens
// (ui.tsx's shared Chip/PrimaryButton/SecondaryButton) — web's AdminPortal.tsx
// uses near-black (#1C1B1F) as its dominant button/selected-chip color across
// every role dashboard, not the staff app's purple `colors.primary` above.
// Per-role accents below override this where web uses a distinct identity
// color for that role (Accounts' navy, HR's purple sidebar highlight) — most
// screens just use this default, matching web's own mostly-black convention.
export const portalAccent = "#1C1B1F";
export const roleAccent: Record<string, string> = {
  accounts: "#0B2B3A",
  hr: "#6B46C1",
  salesperson: "#332e28",
};

// Customer-facing storefront palette — matches the web app's tailwind.config.js
// brand tokens exactly, so the mobile shop flow looks like the same product as
// jiaideas.com rather than an extension of the internal staff tool's purple theme.
export const brand = {
  primary: "#7b7267",
  primaryDark: "#675f56",
  dark: "#332e28",
  cream: "#faf4e6",
  creamLight: "#fffdf1",
  promo: "#e74c3c",
  text: "#1C1B1F",
  muted: "#888888",
  faint: "#BBBBBB",
  border: "#E5E5E5",
  danger: "#D9534F",
  success: "#2E9D5B",
};
