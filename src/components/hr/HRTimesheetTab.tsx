import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { buildStaffNameMap } from "../../lib/staffName";
import { shareCsv } from "../../lib/csv";
import { fmt$, mapProjectAttendanceResponse, mapTimesheetResponse, reverseGeocode, type TimesheetDay, type TimesheetProject } from "../../lib/hr";
import { toDateKey } from "../../lib/format";
import { colors } from "../../lib/theme";
import { Card, SecondaryButton } from "../ui";

// Ported from the web app's AdminPortal.tsx HRTimesheetSection — day → employee
// nested accordion, on-demand reverse-geocoded GPS, CSV export.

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
  }, [fromDate, toDate, staffMap]);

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
                          <Text style={styles.empName}>{emp.name}</Text>
                          <Text style={styles.hint}>{emp.startTime} – {emp.endTime}</Text>
                        </View>
                        <Text style={styles.hint}>
                          {emp.lat != null && emp.lng != null ? addressCache[emp.entryId] ?? "Resolving…" : "No location"}
                        </Text>
                        <Text style={styles.hint}>
                          Salary/Hr {fmt$(emp.salaryPerHr)} · OT/Hr {fmt$(emp.otPerHr)} · Others/Hr {fmt$(emp.othersPerHr)} · Total {fmt$(emp.totalSalaryDay)}
                        </Text>
                        <SecondaryButton label={empOpen ? "Hide project attendance" : "View project attendance"} onPress={() => toggleEmp(empKey, emp.entryId)} />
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
});
