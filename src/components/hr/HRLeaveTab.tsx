import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api, fetchAllBubblePages } from "../../lib/api";
import { buildStaffNameMap } from "../../lib/staffName";
import {
  entitlementToPayload,
  leaveDayTypeLabel,
  LEAVE_RECORD_BREAKDOWN,
  mapEmployeeLeaveRecords,
  mapLeaveRequests,
  remainingLeaveBalance,
  type EmployeeLeaveRecord,
  type LeaveRequest,
} from "../../lib/hr";
import { colors, roleAccent } from "../../lib/theme";
import { Card, PrimaryButton, SecondaryButton } from "../ui";
import TabBar from "../dashboard/TabBar";

// Ported from the web app's AdminPortal.tsx HRLeaveSection — 3 sub-tabs.

type LeaveTab = "approval" | "records" | "history";

export default function HRLeaveTab() {
  const [activeTab, setActiveTab] = useState<LeaveTab>("approval");
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveRecords, setLeaveRecords] = useState<EmployeeLeaveRecord[]>([]);
  const [staffNamesById, setStaffNamesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [expandedRecords, setExpandedRecords] = useState<Set<string>>(new Set());
  const [savingDaysId, setSavingDaysId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequest | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<LeaveRequest | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  function refetchEntitlements(staffNames: Record<string, string>) {
    api.hr
      .getAllLeaveEntitlements()
      .then((res: any) => setLeaveRecords(mapEmployeeLeaveRecords(res?.response?.results ?? [], staffNames)))
      .catch(() => {});
  }

  useEffect(() => {
    api.hr
      .listStaff()
      .then((res: any) => {
        const staffNames = buildStaffNameMap(res?.response?.results ?? []);
        setStaffNamesById(staffNames);
        fetchAllBubblePages<any>((cursor) => api.hr.getAllLeaveRequests(undefined, cursor))
          .then((rows) => setLeaveRequests(mapLeaveRequests(rows, staffNames)))
          .catch(() => {})
          .finally(() => setLoading(false));
        refetchEntitlements(staffNames);
      })
      .catch(() => {
        fetchAllBubblePages<any>((cursor) => api.hr.getAllLeaveRequests(undefined, cursor))
          .then((rows) => setLeaveRequests(mapLeaveRequests(rows)))
          .catch(() => {})
          .finally(() => setLoading(false));
        refetchEntitlements({});
      });
  }, []);

  const pendingLeave = leaveRequests.filter((r) => r.status === "pending");
  const decidedLeave = leaveRequests.filter((r) => r.status !== "pending");

  function approveBlockedReason(req: LeaveRequest): string | null {
    const rec = leaveRecords.find((r) => r.id === req.staffId);
    const remaining = remainingLeaveBalance(rec, req.leaveType);
    if (remaining === null || req.days <= remaining) return null;
    return `Exceeds remaining balance (${remaining} day${remaining === 1 ? "" : "s"} left)`;
  }

  async function handleApprove(req: LeaveRequest) {
    if (approveBlockedReason(req)) return;
    setLeaveRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: "approved" } : r)));
    try {
      await api.hr.approveLeaveRequest(req.id);
      refetchEntitlements(staffNamesById);
    } catch {
      setLeaveRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: "pending" } : r)));
    }
  }

  function openReject(req: LeaveRequest) {
    setRejectTarget(req);
    setRejectReason("");
    setRejectError("");
  }

  async function confirmReject() {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError("A rejection reason is required.");
      return;
    }
    const id = rejectTarget.id;
    setRejectingId(id);
    setLeaveRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: "rejected", rejectionReason: reason } : r)));
    try {
      await api.hr.rejectLeaveRequest(id, reason);
      setRejectTarget(null);
    } catch {
      setLeaveRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: "pending", rejectionReason: "" } : r)));
      setRejectError("Failed to reject this leave request. Please try again.");
    } finally {
      setRejectingId(null);
    }
  }

  async function confirmCancel(id: string) {
    setCancellingId(id);
    setLeaveRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: "cancelled" } : r)));
    try {
      await api.hr.cancelLeaveRequest(id);
      setCancelTarget(null);
      refetchEntitlements(staffNamesById);
    } catch {
      setLeaveRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: "approved" } : r)));
      Alert.alert("Failed to cancel this leave request. Please try again.");
    } finally {
      setCancellingId(null);
    }
  }

  async function handleDaysSave(id: string, days: number) {
    setLeaveRequests((prev) => prev.map((r) => (r.id === id ? { ...r, days } : r)));
    setSavingDaysId(id);
    try {
      await api.hr.updateLeaveRequestDays(id, days);
    } finally {
      setSavingDaysId(null);
    }
  }

  function handleRecordChange(id: string, field: keyof EmployeeLeaveRecord, val: number) {
    setLeaveRecords((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  }

  async function handleRecordSave(rec: EmployeeLeaveRecord) {
    setSavingId(rec.id);
    try {
      await api.hr.updateLeaveEntitlements(rec.id, entitlementToPayload(rec));
    } finally {
      setSavingId(null);
    }
  }

  function toggleRecord(id: string) {
    setExpandedRecords((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  if (loading) {
    return (
      <View style={{ paddingVertical: 24, alignItems: "center" }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <TabBar
        tabs={[
          { id: "approval", label: "Leave & MC Approval" },
          { id: "records", label: "Employee Records" },
          { id: "history", label: "History" },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "approval" && (
        <View style={{ gap: 10 }}>
          {pendingLeave.length === 0 && <Text style={styles.hint}>No pending requests.</Text>}
          {pendingLeave.map((req) => {
            const blockedReason = approveBlockedReason(req);
            return (
              <Card key={req.id}>
                <Text style={styles.name}>{req.name}</Text>
                <Text style={styles.leaveTypeBadge}>{req.leaveType || "—"}</Text>
                <Text style={styles.hint}>{req.fromDate} → {req.toDate} · {leaveDayTypeLabel(req)}</Text>
                <View style={styles.daysRow}>
                  <Text style={styles.fieldLabel}>Days:</Text>
                  <TextInput
                    style={styles.daysInput}
                    keyboardType="numeric"
                    defaultValue={String(req.days)}
                    editable={savingDaysId !== req.id}
                    onEndEditing={(e) => handleDaysSave(req.id, Number(e.nativeEvent.text) || 0)}
                  />
                </View>
                {!!req.mcFile && <SecondaryButton label="View MC / Certificate" onPress={() => Linking.openURL(req.mcFile!)} />}
                <View style={styles.actionsRow}>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton label="Approve" disabled={!!blockedReason} onPress={() => handleApprove(req)} color={colors.success} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton label="Reject" onPress={() => openReject(req)} />
                  </View>
                </View>
                {!!blockedReason && <Text style={styles.errorText}>{blockedReason}</Text>}
              </Card>
            );
          })}
        </View>
      )}

      {activeTab === "records" && (
        <View style={{ gap: 10 }}>
          {leaveRecords.map((rec) => (
            <Card key={rec.id}>
              <Text style={styles.name}>{rec.name}</Text>
              <View style={styles.entitlementGrid}>
                {(
                  [
                    ["annualLeave", "AL"],
                    ["medicalLeave", "MC"],
                    ["hospitalisationLeave", "HL"],
                    ["birthdayLeave", "BL"],
                    ["unpaidLeave", "UPL"],
                    ["childcareLeave", "CCL"],
                    ["maternityLeave", "ML"],
                    ["paternityLeave", "PL"],
                    ["sharedParentalLeave", "SPL"],
                  ] as [keyof EmployeeLeaveRecord, string][]
                ).map(([field, abbr]) => (
                  <View key={field} style={styles.entitlementTile}>
                    <Text style={styles.hint}>{abbr}</Text>
                    <TextInput
                      style={styles.entitlementInput}
                      keyboardType="numeric"
                      defaultValue={String(rec[field])}
                      onEndEditing={(e) => handleRecordChange(rec.id, field, Number(e.nativeEvent.text) || 0)}
                    />
                  </View>
                ))}
              </View>
              <View style={styles.actionsRow}>
                <View style={{ flex: 1 }}>
                  <PrimaryButton label={savingId === rec.id ? "Saving…" : "Save"} busy={savingId === rec.id} onPress={() => handleRecordSave(rec)} color={roleAccent.hr} />
                </View>
                <View style={{ flex: 1 }}>
                  <SecondaryButton label={expandedRecords.has(rec.id) ? "Hide" : "Used / Remaining"} onPress={() => toggleRecord(rec.id)} />
                </View>
              </View>
              {expandedRecords.has(rec.id) && (
                <View style={{ gap: 4 }}>
                  {LEAVE_RECORD_BREAKDOWN.filter(({ type, entitledField }) => Number(rec[entitledField] ?? 0) > 0 || type === "Unpaid Leave").map(({ type, entitledField, usedField }) => {
                    const entitled = Number(rec[entitledField] ?? 0);
                    const used = Number(rec.usage[usedField] ?? 0);
                    const isUnpaid = type === "Unpaid Leave";
                    return (
                      <View key={type} style={styles.breakdownRow}>
                        <Text style={styles.breakdownType}>{type}</Text>
                        <Text style={styles.hint}>{isUnpaid ? "Unlimited" : `${entitled} entitled`} · {used} used{!isUnpaid && ` · ${entitled - used} left`}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>
          ))}
        </View>
      )}

      {activeTab === "history" && (
        <View style={{ gap: 10 }}>
          {decidedLeave.length === 0 && <Text style={styles.hint}>No decided leave applications yet.</Text>}
          {decidedLeave.map((req) => (
            <Card key={req.id}>
              <Text style={styles.name}>{req.name}</Text>
              <Text style={styles.leaveTypeBadge}>{req.leaveType || "—"}</Text>
              <Text style={styles.hint}>
                {req.fromDate === req.toDate ? req.fromDate : `${req.fromDate} – ${req.toDate}`} · {leaveDayTypeLabel(req)} · {req.days} day{req.days === 1 ? "" : "s"}
              </Text>
              {!!req.reason && <Text style={styles.hint}>Reason: {req.reason}</Text>}
              {!!req.rejectionReason && <Text style={styles.hint}>Rejected: {req.rejectionReason}</Text>}
              <Text style={[styles.statusText, { color: req.status === "approved" ? "#16a34a" : req.status === "rejected" ? "#ef4444" : "#6b7280" }]}>
                {req.status === "approved" ? "Approved" : req.status === "rejected" ? "Rejected" : "Cancelled"} {req.decidedAt ? `· ${req.decidedAt}` : ""}
              </Text>
              {req.status === "approved" && <SecondaryButton label="Cancel" onPress={() => setCancelTarget(req)} />}
            </Card>
          ))}
        </View>
      )}

      <Modal visible={!!cancelTarget} animationType="slide" transparent onRequestClose={() => setCancelTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Cancel this leave application?</Text>
            {cancelTarget && (
              <Text style={styles.modalSubtitle}>
                {cancelTarget.name}'s {cancelTarget.leaveType || "leave"} ({cancelTarget.days} day{cancelTarget.days === 1 ? "" : "s"}) will be marked as cancelled and the leave balance will be restored.
              </Text>
            )}
            <View style={styles.actionsRow}>
              <View style={{ flex: 1 }}>
                <SecondaryButton label="Keep Approved" onPress={() => setCancelTarget(null)} />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton label={cancellingId === cancelTarget?.id ? "Cancelling…" : "Cancel Leave"} busy={cancellingId === cancelTarget?.id} onPress={() => cancelTarget && confirmCancel(cancelTarget.id)} color={colors.danger} />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!rejectTarget} animationType="slide" transparent onRequestClose={() => setRejectTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Reject this leave application?</Text>
            {rejectTarget && (
              <Text style={styles.modalSubtitle}>
                {rejectTarget.name}'s {rejectTarget.leaveType || "leave"} ({rejectTarget.fromDate}{rejectTarget.fromDate !== rejectTarget.toDate ? ` – ${rejectTarget.toDate}` : ""})
              </Text>
            )}
            <Text style={styles.fieldLabel}>Reason for rejection *</Text>
            <TextInput
              style={styles.textarea}
              multiline
              placeholder="Explain why this leave request is being rejected"
              value={rejectReason}
              onChangeText={(v) => {
                setRejectReason(v);
                setRejectError("");
              }}
            />
            {!!rejectError && <Text style={styles.errorText}>{rejectError}</Text>}
            <View style={styles.actionsRow}>
              <View style={{ flex: 1 }}>
                <SecondaryButton label="Cancel" onPress={() => setRejectTarget(null)} />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton label={rejectingId === rejectTarget?.id ? "Rejecting…" : "Reject Leave"} busy={rejectingId === rejectTarget?.id} onPress={confirmReject} color={colors.danger} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 11, color: colors.muted },
  name: { fontSize: 14, fontWeight: "700", color: colors.text },
  leaveTypeBadge: { fontSize: 11, fontWeight: "600", color: colors.primary, backgroundColor: "#ede9fe", alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  daysRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.text },
  daysInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, color: colors.text, width: 60, textAlign: "center" },
  actionsRow: { flexDirection: "row", gap: 8 },
  errorText: { fontSize: 11, color: colors.danger },
  entitlementGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  entitlementTile: { gap: 4, width: "30%" },
  entitlementInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, fontSize: 13, color: colors.text, textAlign: "center" },
  breakdownRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 },
  breakdownType: { fontSize: 12, fontWeight: "600", color: colors.text },
  statusText: { fontSize: 12, fontWeight: "600" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: "700", color: colors.text, textAlign: "center" },
  modalSubtitle: { fontSize: 13, color: "#666", textAlign: "center" },
  textarea: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 14, color: colors.text, minHeight: 80 },
});
