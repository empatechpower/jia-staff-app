import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { buildStaffNameMap } from "../../lib/staffName";
import { shareCsv } from "../../lib/csv";
import { fmt$, mapProjectAttendanceResponse, mapTimesheetResponse, reverseGeocode, type TimesheetDay, type TimesheetEmployee, type TimesheetProject } from "../../lib/hr";
import { toDateKey } from "../../lib/format";
import { colors } from "../../lib/theme";
import { Card, PrimaryButton, SecondaryButton } from "../ui";

// Ported from the web app's AdminPortal.tsx HRTimesheetSection — day → employee
// nested accordion, on-demand reverse-geocoded GPS, CSV export, and HR correction
// of clock-in / clock-out times with the entry's audit trail.

/** ISO timestamp → "YYYY-MM-DD HH:mm" in local time for the correction form. */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** "YYYY-MM-DD HH:mm" (local) → ISO timestamp; "" when empty; null when malformed. */
function fromLocalInput(value: string): string | null {
  const v = value.trim();
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function fmtDateTime(ts?: string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  const time = d.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase().replace(" ", "");
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} ${time}`;
}

interface AuditRow {
  id: string;
  changedBy: string;
  changedAt: string;
  oldClockIn: string;
  oldClockOut: string;
  newClockIn: string;
  newClockOut: string;
  reason: string;
}

function mapAudit(rows: any[]): AuditRow[] {
  return rows
    .map((r) => ({
      id: r._id ?? "",
      changedBy: r.changed_by_name || r.changed_by_email || (typeof r.changed_by === "string" ? r.changed_by : r.changed_by?.email) || "Unknown",
      changedAt: r.changed_at ?? r["Created Date"] ?? "",
      oldClockIn: r.old_clock_in ?? "",
      oldClockOut: r.old_clock_out ?? "",
      newClockIn: r.new_clock_in ?? "",
      newClockOut: r.new_clock_out ?? "",
      reason: r.reason ?? "",
    }))
    .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());
}

export default function HRTimesheetTab() {
  const today = toDateKey(Date.now());
  const weekAgo = toDateKey(Date.now() - 6 * 86400000);
  const [fromDate, setFromDate] = useState(weekAgo);
  const [toDate, setToDate] = useState(today);
  const [days, setDays] = useState<TimesheetDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [expandedEmps, setExpandedEmps] = useState<Set<string>>(new Set());
  const [projectsCache, setProjectsCache] = useState<Record<string, TimesheetProject[]>>({});
  const [loadingProjects, setLoadingProjects] = useState<Set<string>>(new Set());
  const [projectMap, setProjectMap] = useState<Record<string, string>>({});
  const [staffMap, setStaffMap] = useState<Record<string, string>>({});
  const [addressCache, setAddressCache] = useState<Record<string, string>>({});
  const [reloadKey, setReloadKey] = useState(0);

  // HR correction of clock-in / clock-out times, with the entry's audit trail.
  const [editTarget, setEditTarget] = useState<{ emp: TimesheetEmployee; dateLabel: string } | null>(null);
  const [editClockIn, setEditClockIn] = useState("");
  const [editClockOut, setEditClockOut] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [auditRows, setAuditRows] = useState<AuditRow[] | null>(null);

  function openEdit(emp: TimesheetEmployee, dateLabel: string) {
    setEditTarget({ emp, dateLabel });
    setEditClockIn(toLocalInput(emp.clockInIso));
    setEditClockOut(toLocalInput(emp.clockOutIso));
    setEditReason("");
    setEditError("");
    setAuditRows(null);
    api.hr.getTimesheetAudit(emp.entryId)
      .then((res: any) => setAuditRows(mapAudit(res?.response?.results ?? [])))
      .catch(() => setAuditRows([]));
  }

  async function saveEdit() {
    if (!editTarget) return;
    const clockIn = fromLocalInput(editClockIn);
    const clockOut = fromLocalInput(editClockOut);
    if (clockIn === null || clockOut === null) {
      setEditError("Use the format YYYY-MM-DD HH:mm, e.g. 2026-12-02 08:30.");
      return;
    }
    if (!clockIn && !clockOut) {
      setEditError("Enter a clock-in time, a clock-out time, or both.");
      return;
    }
    if (clockIn && clockOut && new Date(clockOut).getTime() <= new Date(clockIn).getTime()) {
      setEditError("Clock-out must be after clock-in.");
      return;
    }
    if (clockIn === editTarget.emp.clockInIso && clockOut === editTarget.emp.clockOutIso) {
      setEditError("No changes to save.");
      return;
    }
    setSavingEdit(true);
    setEditError("");
    try {
      await api.hr.updateTimesheetEntry({ entry_id: editTarget.emp.entryId, clock_in_time: clockIn, clock_out_time: clockOut, reason: editReason.trim() });
      setEditTarget(null);
      setReloadKey((k) => k + 1);
    } catch {
      setEditError("Could not save the correction. Please try again.");
    } finally {
      setSavingEdit(false);
    }
  }

  useEffect(() => {
    api.hr.getAllProjects().then((res: any) => {
      const map: Record<string, string> = {};
      (res?.response?.results ?? []).forEach((p: any) => { if (p._id) map[p._id] = p.name ?? ""; });
      setProjectMap(map);
    }).catch(() => {});
    api.hr.listStaff().then((res: any) => {
      setStaffMap(buildStaffNameMap(res?.response?.results ?? []));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!fromDate || !toDate) return;
    setLoading(true);
    api.hr
      .getTimesheet(fromDate, toDate)
      .then((res: any) => setDays(mapTimesheetResponse(res?.response?.results ?? [], staffMap)))
      .catch(() => setDays([]))
      .finally(() => setLoading(false));
  }, [fromDate, toDate, staffMap, reloadKey]);

  function toggleDay(key: string) {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
    const day = days.find((d) => d.dateKey === key);
    if (day) {
      for (const emp of day.employees) {
        if (emp.lat != null && emp.lng != null && !addressCache[emp.entryId]) {
          reverseGeocode(emp.lat, emp.lng).then((addr) => setAddressCache((prev) => ({ ...prev, [emp.entryId]: addr })));
        }
      }
    }
  }

  async function toggleEmp(empKey: string, entryId: string) {
    setExpandedEmps((prev) => {
      const next = new Set(prev);
      next.has(empKey) ? next.delete(empKey) : next.add(empKey);
      return next;
    });
    if (!projectsCache[entryId] && !loadingProjects.has(entryId)) {
      setLoadingProjects((prev) => new Set(prev).add(entryId));
      try {
        const res: any = await api.hr.getProjectAttendance(entryId);
        setProjectsCache((prev) => ({ ...prev, [entryId]: mapProjectAttendanceResponse(res?.response?.results ?? [], projectMap) }));
      } catch {
        setProjectsCache((prev) => ({ ...prev, [entryId]: [] }));
      } finally {
        setLoadingProjects((prev) => {
          const next = new Set(prev);
          next.delete(entryId);
          return next;
        });
      }
    }
  }

  async function handleGenerateReport() {
    const rows = days.flatMap((d) => d.employees.map((e) => [d.dateLabel, e.name, e.startTime, e.endTime, fmt$(e.salaryPerHr), fmt$(e.otPerHr), fmt$(e.othersPerHr), fmt$(e.totalSalaryDay)].join(",")));
    const csv = ["Date,Employee,Start Time,End Time,Salary/Hr,OT/Hr,Others/Hr,Total Salary/Day", ...rows].join("\n");
    await shareCsv(`timesheet_${fromDate}_${toDate}.csv`, csv);
  }

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <View style={styles.dateRow}>
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="From (YYYY-MM-DD)" value={fromDate} onChangeText={setFromDate} />
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="To (YYYY-MM-DD)" value={toDate} onChangeText={setToDate} />
        </View>
        <SecondaryButton label="Generate Report (CSV)" onPress={handleGenerateReport} />
      </Card>

      {loading && (
        <View style={{ paddingVertical: 24, alignItems: "center" }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
      {!loading && days.length === 0 && <Text style={styles.hint}>No records found for the selected date range.</Text>}

      {!loading &&
        days.map((day) => {
          const open = expandedDays.has(day.dateKey);
          return (
            <Card key={day.dateKey} style={{ padding: 0, gap: 0 }}>
              <Pressable style={styles.dayHeader} onPress={() => toggleDay(day.dateKey)}>
                <Text style={styles.dayLabel}>{day.dateLabel}</Text>
                <Text style={styles.hint}>{open ? "▲" : "▼"}</Text>
              </Pressable>
              {open && (
                <View style={styles.empList}>
                  {day.employees.map((emp) => {
                    const empKey = `${day.dateKey}-${emp.entryId}`;
                    const empOpen = expandedEmps.has(empKey);
                    const cachedProjects = projectsCache[emp.entryId];
                    const projLoading = loadingProjects.has(emp.entryId);
                    return (
                      <View key={empKey} style={styles.empRow}>
                        <View style={styles.empTop}>
                          <View style={styles.empNameRow}>
                            <Text style={styles.empName}>{emp.name}</Text>
                            {emp.edited && <Text style={styles.editedBadge}>Edited</Text>}
                          </View>
                          <Text style={styles.hint}>
                            {emp.missedClockIn ? <Text style={styles.missedBadge}>No clock-in</Text> : emp.startTime} – {emp.endTime}
                          </Text>
                        </View>
                        <Text style={styles.hint}>
                          {emp.lat != null && emp.lng != null ? addressCache[emp.entryId] ?? "Resolving…" : "No location"}
                        </Text>
                        <Text style={styles.hint}>
                          Salary/Hr {fmt$(emp.salaryPerHr)} · OT/Hr {fmt$(emp.otPerHr)} · Others/Hr {fmt$(emp.othersPerHr)} · Total {fmt$(emp.totalSalaryDay)}
                        </Text>
                        <View style={styles.actionsRow}>
                          <View style={{ flex: 1 }}>
                            <SecondaryButton label={empOpen ? "Hide projects" : "View projects"} onPress={() => toggleEmp(empKey, emp.entryId)} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <SecondaryButton label="Edit times" color={colors.text} onPress={() => openEdit(emp, day.dateLabel)} />
                          </View>
                        </View>
                        {empOpen && (
                          <View style={styles.projectBox}>
                            {projLoading && <Text style={styles.hint}>Loading…</Text>}
                            {!projLoading && cachedProjects?.length === 0 && <Text style={styles.hint}>No project attendance recorded.</Text>}
                            {!projLoading && cachedProjects?.map((proj, i) => (
                              <View key={i} style={styles.projectRow}>
                                <Text style={styles.empName}>{proj.name}</Text>
                                <Text style={styles.hint}>{proj.workType} · {proj.projectStartTime} – {proj.projectEndTime}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>
          );
        })}

      <Modal visible={!!editTarget} animationType="slide" transparent onRequestClose={() => { if (!savingEdit) setEditTarget(null); }}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <ScrollView contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>Correct clock-in / clock-out</Text>
              {editTarget && (
                <Text style={styles.modalSubtitle}>{editTarget.emp.name} · {editTarget.dateLabel}</Text>
              )}
              {editTarget?.emp.missedClockIn && (
                <Text style={styles.noticeText}>This employee ended the day without clocking in. Enter the clock-in time they reported.</Text>
              )}

              <Text style={styles.fieldLabel}>Clock-in (YYYY-MM-DD HH:mm)</Text>
              <TextInput
                style={styles.input}
                value={editClockIn}
                onChangeText={(v) => { setEditClockIn(v); setEditError(""); }}
                placeholder="2026-12-02 08:30"
                autoCapitalize="none"
              />
              <Text style={styles.hint}>Recorded: {fmtDateTime(editTarget?.emp.clockInIso)}</Text>

              <Text style={styles.fieldLabel}>Clock-out (YYYY-MM-DD HH:mm)</Text>
              <TextInput
                style={styles.input}
                value={editClockOut}
                onChangeText={(v) => { setEditClockOut(v); setEditError(""); }}
                placeholder="2026-12-02 18:00"
                autoCapitalize="none"
              />
              <Text style={styles.hint}>Recorded: {fmtDateTime(editTarget?.emp.clockOutIso)}</Text>

              <Text style={styles.fieldLabel}>Reason (optional, kept in the audit record)</Text>
              <TextInput
                style={[styles.input, styles.textarea]}
                multiline
                value={editReason}
                onChangeText={setEditReason}
                placeholder="e.g. Forgot to clock in, confirmed start time with site supervisor"
              />

              {!!editError && <Text style={styles.errorText}>{editError}</Text>}

              <View style={styles.actionsRow}>
                <View style={{ flex: 1 }}>
                  <SecondaryButton label="Cancel" onPress={() => { if (!savingEdit) setEditTarget(null); }} />
                </View>
                <View style={{ flex: 1 }}>
                  <PrimaryButton label={savingEdit ? "Saving…" : "Save correction"} busy={savingEdit} onPress={saveEdit} color={colors.text} />
                </View>
              </View>

              <View style={styles.auditBox}>
                <Text style={styles.fieldLabel}>Change history</Text>
                {auditRows === null && <Text style={styles.hint}>Loading…</Text>}
                {auditRows && auditRows.length === 0 && <Text style={styles.hint}>No corrections have been made to this entry.</Text>}
                {auditRows?.map((a) => (
                  <View key={a.id} style={styles.auditRow}>
                    <Text style={styles.auditWho}>{a.changedBy} <Text style={styles.hint}>· {fmtDateTime(a.changedAt)}</Text></Text>
                    {(a.oldClockIn || a.newClockIn) && (
                      <Text style={styles.auditLine}>Clock-in: {fmtDateTime(a.oldClockIn)} → {fmtDateTime(a.newClockIn)}</Text>
                    )}
                    {(a.oldClockOut || a.newClockOut) && (
                      <Text style={styles.auditLine}>Clock-out: {fmtDateTime(a.oldClockOut)} → {fmtDateTime(a.newClockOut)}</Text>
                    )}
                    {!!a.reason && <Text style={styles.auditReason}>“{a.reason}”</Text>}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: "row", gap: 8 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: colors.text },
  hint: { fontSize: 11, color: colors.muted },
  dayHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14 },
  dayLabel: { fontSize: 14, fontWeight: "700", color: colors.text },
  empList: { borderTopWidth: 1, borderTopColor: colors.border },
  empRow: { padding: 14, gap: 6, borderTopWidth: 1, borderTopColor: colors.border },
  empTop: { flexDirection: "row", justifyContent: "space-between" },
  empName: { fontSize: 13, fontWeight: "600", color: colors.text },
  projectBox: { backgroundColor: colors.bg, borderRadius: 10, padding: 10, gap: 8 },
  projectRow: { gap: 2 },
  empNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  editedBadge: { fontSize: 9, fontWeight: "700", color: "#1d4ed8", backgroundColor: "#eff6ff", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  missedBadge: { fontSize: 10, fontWeight: "700", color: "#b45309" },
  actionsRow: { flexDirection: "row", gap: 8 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: "90%" },
  modalTitle: { fontSize: 16, fontWeight: "700", color: colors.text, textAlign: "center" },
  modalSubtitle: { fontSize: 13, color: "#666", textAlign: "center" },
  noticeText: { fontSize: 12, color: "#b45309", backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a", borderRadius: 10, padding: 10 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.text, marginTop: 4 },
  textarea: { minHeight: 70, textAlignVertical: "top" },
  errorText: { fontSize: 12, color: colors.danger },
  auditBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 8, marginTop: 4 },
  auditRow: { backgroundColor: colors.bg, borderRadius: 10, padding: 10, gap: 2 },
  auditWho: { fontSize: 12, fontWeight: "600", color: colors.text },
  auditLine: { fontSize: 12, color: "#555" },
  auditReason: { fontSize: 12, color: "#555", fontStyle: "italic" },
});
