// Staff display names — mirrors the web app's src/lib/staffName.ts.
//
// The authoritative name is the one on the staff profile (/get_all_staff);
// some Bubble rows also carry a denormalised `staff_name`, which has been seen
// holding the email instead. Pick a real name whenever one exists and fall
// back to the email only when no name is known anywhere.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function looksLikeEmail(value: unknown): boolean {
  return typeof value === "string" && EMAIL_RE.test(value.trim());
}

/** First + last name from a staff row, tolerating the key spellings Bubble may use. Empty when none. */
export function staffFullName(row: any): string {
  if (!row) return "";
  const first = row.first_name ?? row.firstName ?? row["First Name"] ?? "";
  const last = row.last_name ?? row.lastName ?? row["Last Name"] ?? "";
  const joined = [first, last].map((v) => String(v ?? "").trim()).filter(Boolean).join(" ");
  if (joined) return joined;
  const single = row.full_name ?? row.display_name ?? row.name ?? "";
  const s = String(single ?? "").trim();
  return looksLikeEmail(s) ? "" : s;
}

/** id → display name for every staff row; email, then id, when the profile has no name. */
export function buildStaffNameMap(rows: any[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const s of rows ?? []) {
    if (!s?._id) continue;
    map[s._id] = staffFullName(s) || s.email || s._id;
  }
  return map;
}

/** Display name for a row that references a staff member; a real name beats an email. */
export function resolveStaffName(rowStaffName: unknown, profileName: string | undefined, fallback: string): string {
  const own = typeof rowStaffName === "string" ? rowStaffName.trim() : "";
  const profile = (profileName ?? "").trim();
  if (profile && !looksLikeEmail(profile)) return profile;
  if (own && !looksLikeEmail(own)) return own;
  return profile || own || fallback;
}
