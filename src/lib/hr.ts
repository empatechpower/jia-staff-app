// Ported from the web app's AdminPortal.tsx — HR domain types + mapping
// functions shared by the mobile HR dashboard's Overview/Staff/Projects
// sections (Timesheet/Leave/Petty Cash/Settings additions land separately).
import { formatDate, formatDateTime } from "./orders";
import { toDateKey } from "./format";
import { readPaymentStatus, toCurrency, type Currency, type PaymentStatus } from "./petty";
import { resolveStaffName } from "./staffName";

export interface StaffMember {
  _id: string;
  photo?: string;
  firstName: string;
  lastName: string;
  email: string;
  workingDays?: string;
  dateOfBirth?: string;
  chineseZodiac?: string;
  nationality?: string;
  icNumber?: string;
  passportNumber?: string;
  passportExpiryDate?: string;
  csocNumber?: string;
  csocExpiryDate?: string;
  address?: string;
  singaporeNumber?: string;
  otherCountryNumber?: string;
  whatsappNumber?: string;
  basicSalary?: string;
  sdl?: string;
  cpfContribution?: string;
  housingAllowance?: string;
  transportAllowance?: string;
  variableAllowance?: string;
  otherAllowance?: string;
  levyRate?: string;
  otBasicRate?: string;
  sundayRate?: string;
  bank?: string;
  accountNumber?: string;
  accountName?: string;
  accountType?: string;
  confirmationDate?: string;
  joinedDate?: string;
  resignedDate?: string;
  designation?: string;
  staffRole?: string;
  pic?: string;
  department?: string;
  workPermitNumber?: string;
  finNumber?: string;
  wpApplicationDate?: string;
  wpExpiryDate?: string;
}

export const DEFAULT_LEAVE_ENTITLEMENTS: Record<string, number> = {
  annual_leave: 14,
  medical_leave: 14,
  hospitalisation_leave: 60,
  birthday_leave: 1,
  unpaid_leave: 0,
  childcare_leave: 6,
  maternity_leave: 0,
  paternity_leave: 2,
  shared_parental_leave: 4,
};

export const CHINESE_ZODIAC = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
export const STAFF_ROLES_OPTIONS = ["Admin", "Manager", "Supervisor", "Worker", "Driver"];
export const STAFF_PIC_OPTIONS = ["Tony Tan", "Manager A", "Supervisor B"];
export const STAFF_DEPARTMENT_OPTIONS = ["Operations", "Sales", "Finance", "HR", "Logistics"];

export interface SalaryRecord {
  _id: string;
  staffId: string;
  date: string;
  basicSalary: string;
  advanceSalary?: string;
  housingAllowance?: string;
  levyRate?: string;
  otherAllowance?: string;
  remarks?: string;
}

const STAFF_DATE_LABELS: Partial<Record<keyof StaffMember, string>> = {
  dateOfBirth: "Date of Birth",
  passportExpiryDate: "Passport Expiry Date",
  csocExpiryDate: "CSOC Expiry Date",
  wpApplicationDate: "WP Application Date",
  wpExpiryDate: "WP Expiry Date",
  confirmationDate: "Confirmation Date",
  joinedDate: "Joined Date",
  resignedDate: "Resigned Date",
};

const STAFF_NUMERIC_LABELS: Partial<Record<keyof StaffMember, string>> = {
  workingDays: "Working Days",
  basicSalary: "Basic Salary",
  sdl: "SDL",
  cpfContribution: "CPF Contribution",
  housingAllowance: "Housing Allowance",
  transportAllowance: "Transport Allowance",
  variableAllowance: "Variable Allowance",
  otherAllowance: "Other Allowance",
  levyRate: "Levy Rate",
  otBasicRate: "OT Basic Rate",
  sundayRate: "Sunday Rate",
};

const STAFF_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STAFF_DATE_RE = /^\d{2}\/\d{2}\/\d{4}$/;

export function validateStaffForm(f: StaffMember): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!f.firstName?.trim()) errors.firstName = "First name is required";
  if (!f.lastName?.trim()) errors.lastName = "Last name is required";
  if (!f.email?.trim()) errors.email = "Email is required";
  else if (!STAFF_EMAIL_RE.test(f.email.trim())) errors.email = "Enter a valid email address";

  for (const field of Object.keys(STAFF_DATE_LABELS) as (keyof StaffMember)[]) {
    const v = f[field] as string | undefined;
    if (v && !STAFF_DATE_RE.test(v)) errors[field] = `${STAFF_DATE_LABELS[field]} must be in DD/MM/YYYY format`;
  }
  for (const field of Object.keys(STAFF_NUMERIC_LABELS) as (keyof StaffMember)[]) {
    const v = f[field] as string | undefined;
    if (v && isNaN(Number(v))) errors[field] = `${STAFF_NUMERIC_LABELS[field]} must be a number`;
  }
  return errors;
}

export function mapStaffMembers(rows: any[]): StaffMember[] {
  return rows.map((r: any) => ({
    _id: r._id,
    photo: r.photo,
    firstName: String(r.first_name ?? r.firstName ?? r["First Name"] ?? "").trim(),
    lastName: String(r.last_name ?? r.lastName ?? r["Last Name"] ?? "").trim(),
    email: r.email ?? "",
    workingDays: r.working_days,
    dateOfBirth: r.date_of_birth,
    chineseZodiac: r.chinese_zodiac,
    nationality: r.nationality,
    icNumber: r.ic_number,
    passportNumber: r.passport_number,
    passportExpiryDate: r.passport_expiry_date,
    csocNumber: r.csoc_number,
    csocExpiryDate: r.csoc_expiry_date,
    address: r.address,
    singaporeNumber: r.singapore_number,
    otherCountryNumber: r.other_country_number,
    whatsappNumber: r.whatsapp_number,
    basicSalary: r.basic_salary,
    sdl: r.sdl,
    cpfContribution: r.cpf_contribution,
    housingAllowance: r.housing_allowance,
    transportAllowance: r.transport_allowance,
    variableAllowance: r.variable_allowance,
    otherAllowance: r.other_allowance,
    levyRate: r.levy_rate,
    otBasicRate: r.ot_basic_rate,
    sundayRate: r.sunday_rate,
    bank: r.bank,
    accountNumber: r.account_number,
    accountName: r.account_name,
    accountType: r.account_type,
    confirmationDate: r.confirmation_date,
    joinedDate: r.joined_date,
    resignedDate: r.resigned_date,
    designation: r.designation,
    staffRole: r.staff_role,
    pic: r.pic,
    department: r.department,
    workPermitNumber: r.work_permit_number,
    finNumber: r.fin_number,
    wpApplicationDate: r.wp_application_date,
    wpExpiryDate: r.wp_expiry_date,
  }));
}

export function staffMemberToPayload(s: StaffMember): Record<string, any> {
  return {
    ...(s._id ? { staff_id: s._id } : {}),
    photo: s.photo,
    first_name: s.firstName,
    last_name: s.lastName,
    email: s.email,
    working_days: s.workingDays,
    date_of_birth: s.dateOfBirth,
    chinese_zodiac: s.chineseZodiac,
    nationality: s.nationality,
    ic_number: s.icNumber,
    passport_number: s.passportNumber,
    passport_expiry_date: s.passportExpiryDate,
    csoc_number: s.csocNumber,
    csoc_expiry_date: s.csocExpiryDate,
    address: s.address,
    singapore_number: s.singaporeNumber,
    other_country_number: s.otherCountryNumber,
    whatsapp_number: s.whatsappNumber,
    basic_salary: s.basicSalary,
    sdl: s.sdl,
    cpf_contribution: s.cpfContribution,
    housing_allowance: s.housingAllowance,
    transport_allowance: s.transportAllowance,
    variable_allowance: s.variableAllowance,
    other_allowance: s.otherAllowance,
    levy_rate: s.levyRate,
    ot_basic_rate: s.otBasicRate,
    sunday_rate: s.sundayRate,
    bank: s.bank,
    account_number: s.accountNumber,
    account_name: s.accountName,
    account_type: s.accountType,
    confirmation_date: s.confirmationDate,
    joined_date: s.joinedDate,
    resigned_date: s.resignedDate,
    designation: s.designation,
    staff_role: s.staffRole,
    pic: s.pic,
    department: s.department,
    work_permit_number: s.workPermitNumber,
    fin_number: s.finNumber,
    wp_application_date: s.wpApplicationDate,
    wp_expiry_date: s.wpExpiryDate,
  };
}

export interface HRProject {
  id: string;
  name: string;
  geolocations: string[];
  designConsultationHours: number;
  designConsultationTarget: number;
  technicalDocHours: number;
  technicalDocTarget: number;
  projectExecutionHours: number;
  projectExecutionTarget: number;
  productionWorkHours: number;
  productionWorkTarget: number;
  dateStarted: string;
  endDate: string;
}

export function mapHRProjects(rows: any[]): HRProject[] {
  return rows.map((r) => ({
    id: r._id,
    name: r.name ?? "",
    geolocations: (() => {
      const raw = r.geolocations ?? "";
      if (!raw) return [];
      if (Array.isArray(raw)) return raw.map(String);
      const s = String(raw);
      if (s.includes("|")) return s.split("\n").map((x: string) => x.trim()).filter(Boolean);
      return s.split(",").map((x: string) => x.trim()).filter(Boolean);
    })(),
    designConsultationHours: Number(r.design_consultation_hours ?? 0),
    designConsultationTarget: Number(r.design_consultation_target ?? 40),
    technicalDocHours: Number(r.technical_doc_hours ?? 0),
    technicalDocTarget: Number(r.technical_doc_target ?? 40),
    projectExecutionHours: Number(r.project_execution_hours ?? 0),
    projectExecutionTarget: Number(r.project_execution_target ?? 40),
    productionWorkHours: Number(r.production_work_hours ?? 0),
    productionWorkTarget: Number(r.production_work_target ?? 40),
    dateStarted: toDateKey(r.date_started),
    endDate: toDateKey(r.end_date),
  }));
}

export function hrProjectToPayload(p: Omit<HRProject, "id">): Record<string, any> {
  return {
    name: p.name,
    geolocations: p.geolocations.join("\n"),
    design_consultation_target: p.designConsultationTarget,
    technical_doc_target: p.technicalDocTarget,
    project_execution_target: p.projectExecutionTarget,
    production_work_target: p.productionWorkTarget,
    date_started: p.dateStarted,
    end_date: p.endDate,
  };
}

// Google Places API (New) — same hardcoded key the web bundle already uses
// (existing practice being carried over, not a new regression — see the
// implementation plan's note on this).
export const GMAPS_KEY = "AIzaSyB4vHfD7OgADsnKb7M8NF7Y2MBzSXxMq8U";

export function geoTagName(tag: string): string {
  return tag.split("|")[0];
}

export interface LeaveRequest {
  id: string;
  staffId: string;
  name: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  startDayType: "full" | "am" | "pm";
  endDayType: "full" | "am" | "pm";
  days: number;
  reason: string;
  mcFile?: string;
  isEmergency?: boolean;
  status: "pending" | "approved" | "rejected" | "cancelled";
  decidedAt: string;
  rejectionReason: string;
}

export function leaveDayTypeLabel(req: Pick<LeaveRequest, "startDayType" | "endDayType" | "fromDate" | "toDate">): string {
  const label = (d: "full" | "am" | "pm") => (d === "am" ? "AM" : d === "pm" ? "PM" : "Full Day");
  if (req.fromDate === req.toDate) return label(req.startDayType);
  if (req.startDayType === "full" && req.endDayType === "full") return "Full Day";
  return `${label(req.startDayType)} → ${label(req.endDayType)}`;
}

export function mapLeaveRequests(rows: any[], staffNames: Record<string, string> = {}): LeaveRequest[] {
  return rows.map((r) => ({
    id: r._id,
    staffId: r.staff_id ?? r.staff ?? r.Staff ?? "",
    name: resolveStaffName(r.staff_name, staffNames[r.staff_id ?? r.staff ?? r.Staff ?? ""], r.staff_id ?? r.staff ?? ""),
    leaveType: r.is_emergency ? "Emergency Leave" : (r.leave_type ?? ""),
    fromDate: formatDate(r.from_date) as string,
    toDate: formatDate(r.to_date) as string,
    startDayType: (r.start_day_type ?? r.day_type ?? "full") as "full" | "am" | "pm",
    endDayType: (r.end_day_type ?? r.day_type ?? "full") as "full" | "am" | "pm",
    days: Number(r.days_requested ?? 0),
    reason: r.reason ?? "",
    mcFile: r.certificate || undefined,
    isEmergency: !!r.is_emergency,
    status: (r.status ?? "pending").toLowerCase() as "pending" | "approved" | "rejected" | "cancelled",
    decidedAt: (r.status ?? "pending").toLowerCase() === "pending" ? "" : formatDateTime(r["Modified Date"] ?? r.modified_date ?? r.decided_at),
    rejectionReason: r.rejection_reason ?? "",
  }));
}

export interface TimesheetEmployee {
  entryId: string;
  name: string;
  startTime: string;
  endTime: string;
  /** Raw ISO timestamps, used to prefill HR's time-correction form. */
  clockInIso: string;
  clockOutIso: string;
  /** Employee ended the day without ever clocking in; HR needs to fill in the start. */
  missedClockIn: boolean;
  /** HR has corrected this entry at least once (see TimesheetAudit). */
  edited: boolean;
  salaryPerHr: number;
  otPerHr: number;
  othersPerHr: number;
  totalSalaryDay: number;
  lat?: number;
  lng?: number;
}

export interface TimesheetDay {
  dateKey: string;
  dateLabel: string;
  employees: TimesheetEmployee[];
}

function fmtTimeHR(ts?: number | string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase().replace(" ", "");
}

function tsDateLabel(ts?: number | string | null): string {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function mapTimesheetResponse(entries: any[], staffMap: Record<string, string> = {}): TimesheetDay[] {
  const byDate: Record<string, TimesheetDay> = {};
  for (const e of entries) {
    // An entry created by "forgot to clock in" has no clock_in_time, so fall back to the clock-out.
    const anchor = e.date ?? e.clock_in_time ?? e.clock_out_time;
    const dateKey = toDateKey(anchor);
    if (!dateKey) continue;
    if (!byDate[dateKey]) byDate[dateKey] = { dateKey, dateLabel: tsDateLabel(anchor), employees: [] };
    const staffId = typeof e.staff === "string" ? e.staff : e.staff?._id ?? "";
    const staffName = staffMap[staffId] ?? e.staff?.name ?? e.staff?.email ?? "Unknown";
    byDate[dateKey].employees.push({
      entryId: e._id ?? "",
      name: staffName,
      startTime: fmtTimeHR(e.clock_in_time),
      endTime: fmtTimeHR(e.clock_out_time),
      clockInIso: e.clock_in_time ? new Date(e.clock_in_time).toISOString() : "",
      clockOutIso: e.clock_out_time ? new Date(e.clock_out_time).toISOString() : "",
      missedClockIn: !e.clock_in_time,
      edited: !!e.last_edited_at,
      salaryPerHr: e.salary_per_hr ?? 0,
      otPerHr: e.ot_per_hr ?? 0,
      othersPerHr: e.others_per_hr ?? 0,
      totalSalaryDay: e.total_salary_day ?? 0,
      lat: e.latitude ?? undefined,
      lng: e.longitude ?? undefined,
    });
  }
  return Object.values(byDate).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export function fmt$(n: number): string {
  return `$${n.toFixed(2)}`;
}

export interface TimesheetProject {
  name: string;
  workType: string;
  projectStartTime: string;
  projectEndTime: string;
}

export function mapProjectAttendanceResponse(entries: any[], projectMap: Record<string, string> = {}): TimesheetProject[] {
  return entries.map((e) => ({
    name: projectMap[e.hr_project] ?? e.hr_project?.name ?? "Unknown",
    workType: e.work_type ?? "",
    projectStartTime: fmtTimeHR(e.start_time),
    projectEndTime: fmtTimeHR(e.end_time),
  }));
}

// Haversine great-circle distance between two lat/lng points, in meters.
export function distanceInMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, { headers: { "Accept-Language": "en" } });
    const data = await res.json();
    return data.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

export function parseGeoTagCoords(tag: string): { lat: number; lng: number } | null {
  const parts = tag.split("|");
  const lat = Number(parts[1]);
  const lng = Number(parts[2]);
  return isFinite(lat) && isFinite(lng) ? { lat, lng } : null;
}

// ── Leave entitlements ────────────────────────────────────────────────────────

export interface EmployeeLeaveRecord {
  id: string;
  name: string;
  annualLeave: number;
  medicalLeave: number;
  hospitalisationLeave: number;
  birthdayLeave: number;
  unpaidLeave: number;
  childcareLeave: number;
  maternityLeave: number;
  paternityLeave: number;
  sharedParentalLeave: number;
  usage: Record<string, number>;
}

export const LEAVE_RECORD_BREAKDOWN: { type: string; abbr: string; entitledField: keyof EmployeeLeaveRecord; usedField: string }[] = [
  { type: "Annual Leave", abbr: "AL", entitledField: "annualLeave", usedField: "annual_leave_used" },
  { type: "Medical Leave (MC)", abbr: "MC", entitledField: "medicalLeave", usedField: "medical_leave_used" },
  { type: "Birthday Leave", abbr: "BL", entitledField: "birthdayLeave", usedField: "birthday_leave_used" },
  { type: "Hospitalisation Leave (HL)", abbr: "HL", entitledField: "hospitalisationLeave", usedField: "hospitalisation_leave_used" },
  { type: "Unpaid Leave", abbr: "UPL", entitledField: "unpaidLeave", usedField: "unpaid_leave_used" },
  { type: "Childcare Leave", abbr: "CCL", entitledField: "childcareLeave", usedField: "childcare_leave_used" },
  { type: "Maternity Leave", abbr: "ML", entitledField: "maternityLeave", usedField: "maternity_leave_used" },
  { type: "Paternity Leave", abbr: "PL", entitledField: "paternityLeave", usedField: "paternity_leave_used" },
  { type: "Shared Parental Leave", abbr: "SPL", entitledField: "sharedParentalLeave", usedField: "shared_parental_leave_used" },
];

export function remainingLeaveBalance(rec: EmployeeLeaveRecord | undefined, leaveType: string): number | null {
  const breakdown = LEAVE_RECORD_BREAKDOWN.find((b) => b.type === leaveType);
  if (!rec || !breakdown) return null;
  const entitlement = rec[breakdown.entitledField] as number;
  if (entitlement === 0) return null;
  const used = rec.usage[breakdown.usedField] ?? 0;
  return Math.max(0, entitlement - used);
}

export function mapEmployeeLeaveRecords(rows: any[], staffNames: Record<string, string> = {}): EmployeeLeaveRecord[] {
  return rows.map((r) => {
    const staffId = r.staff_id ?? r.staff ?? r.Staff ?? r._id ?? "";
    return {
      id: staffId,
      name: resolveStaffName(r.staff_name, staffNames[staffId], staffId),
      annualLeave: Number(r.annual_leave ?? 0),
      medicalLeave: Number(r.medical_leave ?? 0),
      hospitalisationLeave: Number(r.hospitalisation_leave ?? 0),
      birthdayLeave: Number(r.birthday_leave ?? 0),
      unpaidLeave: Number(r.unpaid_leave ?? 0),
      childcareLeave: Number(r.childcare_leave ?? 0),
      maternityLeave: Number(r.maternity_leave ?? 0),
      paternityLeave: Number(r.paternity_leave ?? 0),
      sharedParentalLeave: Number(r.shared_parental_leave ?? 0),
      usage: Object.fromEntries(LEAVE_RECORD_BREAKDOWN.map(({ usedField }) => [usedField, Number(r[usedField] ?? 0)])),
    };
  });
}

export function entitlementToPayload(rec: EmployeeLeaveRecord): Record<string, number> {
  return {
    annual_leave: rec.annualLeave,
    medical_leave: rec.medicalLeave,
    hospitalisation_leave: rec.hospitalisationLeave,
    birthday_leave: rec.birthdayLeave,
    unpaid_leave: rec.unpaidLeave,
    childcare_leave: rec.childcareLeave,
    maternity_leave: rec.maternityLeave,
    paternity_leave: rec.paternityLeave,
    shared_parental_leave: rec.sharedParentalLeave,
  };
}

// ── Petty cash claims ──────────────────────────────────────────────────────────

export interface PettyCashClaim {
  id: string;
  staffId: string;
  staffName: string;
  date: string;
  supplier: string;
  projectName: string;
  /** Optional free-text purpose of the expense. */
  description: string;
  currency: Currency;
  amount: number;
  attachmentUrl: string;
  status: "pending" | "approved" | "rejected";
  decidedAt: string;
  rejectionReason: string;
  paymentStatus: PaymentStatus;
  /** YYYY-MM-DD, empty until Accounts marks it paid. */
  paidAt: string;
}

export function mapPettyCashClaims(rows: any[], staffNames: Record<string, string> = {}): PettyCashClaim[] {
  return rows.map((r: any) => {
    const staffId = typeof r.staff === "string" ? r.staff : r.staff?._id ?? r.staff_id ?? "";
    return {
      id: r._id,
      staffId,
      staffName: resolveStaffName(r.staff_name, staffNames[staffId], staffId),
      date: typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : toDateKey(r.date),
      supplier: r.supplier ?? "",
      projectName: r.project_name ?? "",
      description: r.description ?? r.purpose ?? "",
      currency: toCurrency(r.currency),
      amount: Number(r.amount ?? 0),
      attachmentUrl: r.attachment ?? r.attachment_url ?? "",
      status: (r.status === "approved" || r.status === "rejected" ? r.status : "pending") as PettyCashClaim["status"],
      decidedAt: r.decided_at ? formatDateTime(r.decided_at) : "",
      rejectionReason: r.rejection_reason ?? "",
      ...readPaymentStatus(r),
    };
  });
}

export interface StaffClaimGroup {
  staffId: string;
  staffName: string;
  claims: PettyCashClaim[];
  totalsByCurrency: Record<string, number>;
}

export function groupClaimsByStaff(claims: PettyCashClaim[]): StaffClaimGroup[] {
  const byStaff: Record<string, StaffClaimGroup> = {};
  for (const c of claims) {
    const key = c.staffId || c.staffName;
    if (!byStaff[key]) byStaff[key] = { staffId: c.staffId, staffName: c.staffName, claims: [], totalsByCurrency: {} };
    byStaff[key].claims.push(c);
    byStaff[key].totalsByCurrency[c.currency] = (byStaff[key].totalsByCurrency[c.currency] ?? 0) + c.amount;
  }
  return Object.values(byStaff).sort((a, b) => a.staffName.localeCompare(b.staffName));
}

export function formatClaimTotals(list: PettyCashClaim[]): string {
  const totals: Record<string, number> = {};
  for (const c of list) totals[c.currency] = (totals[c.currency] ?? 0) + c.amount;
  const currencies = Object.keys(totals);
  if (currencies.length === 0) return "—";
  return currencies.map((cur) => `${cur} ${totals[cur].toFixed(2)}`).join(" · ");
}
