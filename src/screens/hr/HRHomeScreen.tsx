import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, fetchAllBubblePages } from "../../lib/api";
import { buildStaffNameMap } from "../../lib/staffName";
import { useAuth } from "../../lib/auth";
import { colors, roleAccent } from "../../lib/theme";
import {
  mapHRProjects,
  mapLeaveRequests,
  mapStaffMembers,
  mapTimesheetResponse,
  type HRProject,
  type LeaveRequest,
  type StaffMember,
  type TimesheetDay,
} from "../../lib/hr";
import StatCard from "../../components/dashboard/StatCard";
import TabBar from "../../components/dashboard/TabBar";
import HRTimesheetTab from "../../components/hr/HRTimesheetTab";
import HRLeaveTab from "../../components/hr/HRLeaveTab";
import HRPettyCashTab from "../../components/hr/HRPettyCashTab";
import HRSettingsTab from "../../components/hr/HRSettingsTab";
import { Chip, SecondaryButton } from "../../components/ui";
import { shareCsv } from "../../lib/csv";
import type { HRStackParamList } from "../../navigation.hr";
import AttendanceCard from "../../components/AttendanceCard";

type Props = NativeStackScreenProps<HRStackParamList, "HRHome">;
type Tab = "overview" | "staff" | "projects" | "timesheet" | "leave" | "pettyCash" | "settings";

// Matches web's StaffListView sort keys (src/components/pages/AdminPortal.tsx).
type StaffSortKey = "firstName" | "lastName" | "email" | "singaporeNumber" | "basicSalary" | "housingAllowance" | "otherAllowance" | "levyRate" | "joinedDate" | "resignedDate";
const STAFF_SORT_OPTIONS: { key: StaffSortKey; label: string }[] = [
  { key: "firstName", label: "First Name" },
  { key: "lastName", label: "Last Name" },
  { key: "email", label: "Email" },
  { key: "singaporeNumber", label: "Contact Number" },
  { key: "basicSalary", label: "Basic Salary" },
  { key: "housingAllowance", label: "Housing Allowance" },
  { key: "otherAllowance", label: "Other Allowance" },
  { key: "levyRate", label: "Levy Rate" },
  { key: "joinedDate", label: "Date Joined" },
  { key: "resignedDate", label: "Resigned Date" },
];

export default function HRHomeScreen({ navigation }: Props) {
  const { signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [projects, setProjects] = useState<HRProject[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [todayDays, setTodayDays] = useState<TimesheetDay[]>([]);
  const [staffSearch, setStaffSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [staffSortKey, setStaffSortKey] = useState<StaffSortKey>("firstName");
  const [staffSortDir, setStaffSortDir] = useState<"asc" | "desc">("asc");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, projectsRes]: any[] = await Promise.all([api.hr.listStaff(), api.hr.getAllProjects()]);
      const staffRows = staffRes?.response?.results ?? [];
      setStaff(mapStaffMembers(staffRows));
      setProjects(mapHRProjects(projectsRes?.response?.results ?? []));

      const staffNames = buildStaffNameMap(staffRows);

      fetchAllBubblePages<any>((cursor) => api.hr.getAllLeaveRequests(undefined, cursor))
        .then((rows) => setLeaveRequests(mapLeaveRequests(rows, staffNames)))
        .catch(() => {});

      const today = new Date().toISOString().slice(0, 10);
      api.hr
        .getTimesheet(today, today)
        .then((res: any) => setTodayDays(mapTimesheetResponse(res?.response?.results ?? [], staffNames)))
        .catch(() => {});
    } catch {
      // keep what's on screen
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const pendingLeave = leaveRequests.filter((r) => r.status === "pending").length;
  const todayEntry = todayDays[0] ?? null;

  const filteredStaff = staff
    .filter((s) => `${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(staffSearch.toLowerCase()))
    .sort((a, b) => {
      const av = (a[staffSortKey] ?? "").toString().toLowerCase();
      const bv = (b[staffSortKey] ?? "").toString().toLowerCase();
      return staffSortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  const filteredProjects = projects.filter((p) => p.name.toLowerCase().includes(projectSearch.toLowerCase()));

  function handleStaffSort(key: StaffSortKey) {
    if (staffSortKey === key) setStaffSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setStaffSortKey(key);
      setStaffSortDir("asc");
    }
  }

  async function exportStaffCsv() {
    const headers = ["First Name", "Last Name", "Email", "Contact Number", "Basic Salary", "Housing Allowance", "Other Allowance", "Levy Rate", "Date Joined", "Resigned Date"];
    const rows = filteredStaff.map((s) => [
      s.firstName, s.lastName, s.email, s.singaporeNumber ?? "", s.basicSalary ?? "",
      s.housingAllowance ?? "", s.otherAllowance ?? "", s.levyRate ?? "", s.joinedDate ?? "", s.resignedDate ?? "",
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    await shareCsv("staff.csv", csv);
  }

  if (loading && staff.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TabBar
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "staff", label: "Staff" },
          { id: "projects", label: "Projects" },
          { id: "timesheet", label: "Timesheet" },
          { id: "leave", label: "Leave" },
          { id: "pettyCash", label: "Petty Cash" },
          { id: "settings", label: "Settings" },
        ]}
        active={tab}
        onChange={setTab}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {tab === "overview" && (
          <>
            <AttendanceCard navigation={navigation} accent={roleAccent.hr} />
            <View style={styles.statsGrid}>
              <StatCard label="Total Staff" value={String(staff.length)} icon="👥" />
              <StatCard label="Active Projects" value={String(projects.length)} icon="📁" />
              <StatCard label="Pending Leave" value={String(pendingLeave)} icon="🗓" />
              <StatCard label="Timesheet Days" value={String(todayEntry?.employees.length ?? 0)} icon="⏱" />
            </View>

            <Text style={styles.sectionTitle}>Pending Leave Requests</Text>
            {leaveRequests.filter((r) => r.status === "pending").slice(0, 4).map((req) => (
              <View key={req.id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{req.name}</Text>
                  <Text style={styles.muted}>{req.fromDate} → {req.toDate}</Text>
                </View>
                <Text style={styles.pendingBadge}>Pending</Text>
              </View>
            ))}
            {pendingLeave === 0 && <Text style={styles.muted}>No pending requests</Text>}

            <Text style={styles.sectionTitle}>Project Hours Summary</Text>
            {projects.map((proj) => {
              const total = proj.designConsultationTarget + proj.technicalDocTarget + proj.projectExecutionTarget + proj.productionWorkTarget;
              const done = proj.designConsultationHours + proj.technicalDocHours + proj.projectExecutionHours + proj.productionWorkHours;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              return (
                <View key={proj.id} style={styles.projectSummaryCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{proj.name}</Text>
                    <Text style={styles.muted}>{done}/{total} hrs</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              );
            })}

            <Text style={styles.sectionTitle}>Staff Roster</Text>
            {staff.slice(0, 6).map((s) => (
              <View key={s._id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{s.firstName} {s.lastName}</Text>
                  <Text style={styles.muted}>{s.email}</Text>
                </View>
                {!!s.basicSalary && <Text style={styles.muted}>${Number(s.basicSalary).toLocaleString()}/mo</Text>}
              </View>
            ))}

            <Text style={styles.sectionTitle}>Latest Timesheet</Text>
            {(todayEntry?.employees ?? []).map((e) => (
              <View key={e.entryId} style={styles.rowCard}>
                <Text style={styles.rowTitle}>{e.name}</Text>
                <Text style={styles.muted}>{e.startTime}</Text>
              </View>
            ))}
            {(!todayEntry || todayEntry.employees.length === 0) && <Text style={styles.muted}>No clock-ins today</Text>}

            <SecondaryButton label="Sign out" onPress={signOut} />
          </>
        )}

        {tab === "staff" && (
          <>
            <View style={styles.searchRow}>
              <TextInput style={styles.search} placeholder="Search staff…" value={staffSearch} onChangeText={setStaffSearch} />
              <SecondaryButton label="+ New" onPress={() => navigation.navigate("HRStaffForm", undefined)} color={roleAccent.hr} />
            </View>
            <SecondaryButton label="Export to CSV" onPress={exportStaffCsv} />
            <Text style={styles.sortLabel}>Sort by</Text>
            <View style={styles.chipRow}>
              {STAFF_SORT_OPTIONS.map((opt) => (
                <Chip
                  key={opt.key}
                  label={`${opt.label}${staffSortKey === opt.key ? (staffSortDir === "asc" ? " ↑" : " ↓") : ""}`}
                  selected={staffSortKey === opt.key}
                  onPress={() => handleStaffSort(opt.key)}
                />
              ))}
            </View>
            {filteredStaff.map((s) => (
              <Pressable key={s._id} style={styles.rowCard} onPress={() => navigation.navigate("HRStaffForm", { staff: s })}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{s.firstName} {s.lastName}</Text>
                  <Text style={styles.muted}>{s.email}</Text>
                </View>
                {!!s.basicSalary && <Text style={styles.muted}>${Number(s.basicSalary).toLocaleString()}/mo</Text>}
              </Pressable>
            ))}
            {filteredStaff.length === 0 && <Text style={styles.muted}>No staff found</Text>}
          </>
        )}

        {tab === "projects" && (
          <>
            <View style={styles.searchRow}>
              <TextInput style={styles.search} placeholder="Search project name…" value={projectSearch} onChangeText={setProjectSearch} />
              <SecondaryButton label="+ New" onPress={() => navigation.navigate("HRProjectForm", undefined)} color={roleAccent.hr} />
            </View>
            {filteredProjects.map((p) => {
              const total = p.designConsultationTarget + p.technicalDocTarget + p.projectExecutionTarget + p.productionWorkTarget;
              const done = p.designConsultationHours + p.technicalDocHours + p.projectExecutionHours + p.productionWorkHours;
              return (
                <Pressable key={p.id} style={styles.rowCard} onPress={() => navigation.navigate("HRProjectForm", { project: p })}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{p.name}</Text>
                    <Text style={styles.muted} numberOfLines={1}>{p.geolocations.join(", ") || "No location set"}</Text>
                  </View>
                  <Text style={styles.muted}>{done}/{total} hrs</Text>
                </Pressable>
              );
            })}
            {filteredProjects.length === 0 && <Text style={styles.muted}>No projects found</Text>}
          </>
        )}

        {tab === "timesheet" && <HRTimesheetTab />}
        {tab === "leave" && <HRLeaveTab />}
        {tab === "pettyCash" && <HRPettyCashTab />}
        {tab === "settings" && <HRSettingsTab />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  content: { padding: 16, gap: 10 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 6 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.text, marginTop: 10 },
  muted: { fontSize: 12, color: colors.muted },
  rowCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 12, padding: 12 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  rowTitle: { fontSize: 13, fontWeight: "600", color: colors.text },
  pendingBadge: { fontSize: 11, fontWeight: "600", color: "#b45309", backgroundColor: "#fef3c7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  projectSummaryCard: { backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 3 },
  searchRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  search: { flex: 1, backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sortLabel: { fontSize: 11, fontWeight: "600", color: colors.muted, marginTop: 2 },
});
