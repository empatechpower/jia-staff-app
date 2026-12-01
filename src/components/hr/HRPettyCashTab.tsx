import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api, fetchAllBubblePages } from "../../lib/api";
import { buildStaffNameMap } from "../../lib/staffName";
import { MONTHS } from "../../lib/format";
import { formatClaimTotals, groupClaimsByStaff, mapPettyCashClaims, type PettyCashClaim } from "../../lib/hr";
import { colors } from "../../lib/theme";
import { Card, Chip, PrimaryButton, SecondaryButton } from "../ui";

// Ported from the web app's AdminPortal.tsx HRPettyCashSection.

type StatusFilter = "pending" | "approved" | "rejected" | "all";

const STATUS_BADGE: Record<PettyCashClaim["status"], { bg: string; text: string }> = {
  pending: { bg: "#fffbeb", text: "#b45309" },
  approved: { bg: "#ecfdf5", text: "#047857" },
  rejected: { bg: "#fef2f2", text: "#c0392b" },
};

export default function HRPettyCashTab() {
  const [claims, setClaims] = useState<PettyCashClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [monthFilter, setMonthFilter] = useState("All");
  const [expandedStaff, setExpandedStaff] = useState<Set<string>>(new Set());
  const [rejectTarget, setRejectTarget] = useState<PettyCashClaim | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  useEffect(() => {
    api.hr
      .listStaff()
      .then((res: any) => {
        const staffNames = buildStaffNameMap(res?.response?.results ?? []);
        return fetchAllBubblePages<any>((cursor) => api.hr.getAllPettyCashClaims(undefined, cursor)).then((rows) => setClaims(mapPettyCashClaims(rows, staffNames)));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function toggleStaff(key: string) {
    setExpandedStaff((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  const statusFiltered = claims.filter((c) => statusFilter === "all" || c.status === statusFilter);
  const withMonth = statusFiltered.map((c) => {
    const d = new Date(c.date);
    const valid = !isNaN(d.getTime());
    return { claim: c, year: valid ? d.getFullYear() : 0, monthIndex: valid ? d.getMonth() : -1, label: valid ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "" };
  });
  const monthOptions = Array.from(new Map(withMonth.filter((r) => r.label).map((r) => [r.label, r])).values()).sort((a, b) => b.year - a.year || b.monthIndex - a.monthIndex);

  const isAllTab = statusFilter === "all";
  const filtered = isAllTab && monthFilter !== "All" ? withMonth.filter((r) => r.label === monthFilter).map((r) => r.claim) : statusFiltered;
  const staffGroups = groupClaimsByStaff(filtered);

  async function handleApprove(id: string) {
    setApprovingId(id);
    setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, status: "approved" } : c)));
    try {
      await api.hr.approvePettyCashClaim(id);
    } catch {
      setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, status: "pending" } : c)));
    } finally {
      setApprovingId(null);
    }
  }

  function openReject(claim: PettyCashClaim) {
    setRejectTarget(claim);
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
    setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, status: "rejected", rejectionReason: reason } : c)));
    try {
      await api.hr.rejectPettyCashClaim(id, reason);
      setRejectTarget(null);
    } catch {
      setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, status: "pending", rejectionReason: "" } : c)));
      setRejectError("Failed to reject this claim. Please try again.");
    } finally {
      setRejectingId(null);
    }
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
      <View style={styles.chipRow}>
        {(["pending", "approved", "rejected", "all"] as const).map((s) => (
          <Chip key={s} label={s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)} selected={statusFilter === s} onPress={() => setStatusFilter(s)} />
        ))}
      </View>

      {isAllTab && (
        <Card>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>Total Claims Amount</Text>
              <Text style={styles.summaryValue}>{formatClaimTotals(filtered)}</Text>
              <Text style={styles.hint}>{filtered.length} claim{filtered.length === 1 ? "" : "s"}</Text>
            </View>
          </View>
          <View style={styles.chipRow}>
            <Chip label="All Months" selected={monthFilter === "All"} onPress={() => setMonthFilter("All")} />
            {monthOptions.map((m) => (
              <Chip key={m.label} label={m.label} selected={monthFilter === m.label} onPress={() => setMonthFilter(m.label)} />
            ))}
          </View>
        </Card>
      )}

      {staffGroups.length === 0 && <Text style={styles.hint}>No claims found.</Text>}

      {staffGroups.map((group) => {
        const groupKey = group.staffId || group.staffName;
        const open = expandedStaff.has(groupKey);
        const currencies = Object.keys(group.totalsByCurrency);
        return (
          <Card key={groupKey} style={{ padding: 0, gap: 0 }}>
            <Pressable style={styles.groupHeader} onPress={() => toggleStaff(groupKey)}>
              <View>
                <Text style={styles.groupName}>{group.staffName}</Text>
                <Text style={styles.hint}>{group.claims.length} claim{group.claims.length === 1 ? "" : "s"}</Text>
              </View>
              <Text style={styles.groupTotal}>{currencies.map((cur) => `${cur} ${group.totalsByCurrency[cur].toFixed(2)}`).join(" · ")}</Text>
            </Pressable>
            {open && (
              <View style={styles.claimsList}>
                {group.claims.map((claim) => {
                  const badge = STATUS_BADGE[claim.status];
                  return (
                    <View key={claim.id} style={styles.claimRow}>
                      <View style={styles.claimTop}>
                        <Text style={styles.claimSupplier}>{claim.supplier || "—"}</Text>
                        <Text style={[styles.statusBadge, { backgroundColor: badge.bg, color: badge.text }]}>{claim.status}</Text>
                      </View>
                      <Text style={styles.hint}>{claim.date} · {claim.projectName || "No project"}</Text>
                      {!!claim.description && <Text style={styles.hint}>{claim.description}</Text>}
                      <Text style={styles.claimAmount}>{claim.currency} {claim.amount.toFixed(2)}</Text>
                      {claim.status === "approved" && (
                        <Text style={styles.hint}>
                          {claim.paymentStatus === "paid" ? `Paid on ${claim.paidAt || "—"}` : "Pending payment"}
                        </Text>
                      )}
                      {!!claim.attachmentUrl && <SecondaryButton label="View attachment" onPress={() => Linking.openURL(claim.attachmentUrl)} />}
                      {claim.status === "pending" ? (
                        <View style={styles.actionsRow}>
                          <View style={{ flex: 1 }}>
                            <PrimaryButton label={approvingId === claim.id ? "Approving…" : "Approve"} busy={approvingId === claim.id} onPress={() => handleApprove(claim.id)} color={colors.success} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <SecondaryButton label="Reject" onPress={() => openReject(claim)} />
                          </View>
                        </View>
                      ) : claim.status === "rejected" && claim.rejectionReason ? (
                        <Text style={styles.hint}>{claim.rejectionReason}</Text>
                      ) : (
                        <Text style={styles.hint}>{claim.decidedAt}</Text>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        );
      })}

      <Modal visible={!!rejectTarget} animationType="slide" transparent onRequestClose={() => setRejectTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Reject this petty cash claim?</Text>
            {rejectTarget && (
              <Text style={styles.modalSubtitle}>
                {rejectTarget.staffName}'s claim from {rejectTarget.supplier || "—"} ({rejectTarget.currency} {rejectTarget.amount.toFixed(2)})
              </Text>
            )}
            <Text style={styles.fieldLabel}>Reason for rejection *</Text>
            <TextInput
              style={styles.textarea}
              multiline
              placeholder="Explain why this claim is being rejected"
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
                <PrimaryButton label={rejectingId === rejectTarget?.id ? "Rejecting…" : "Reject Claim"} busy={rejectingId === rejectTarget?.id} onPress={confirmReject} color={colors.danger} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 11, color: colors.muted },
  summaryValue: { fontSize: 18, fontWeight: "700", color: colors.text, marginTop: 2 },
  hint: { fontSize: 11, color: colors.muted },
  groupHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14 },
  groupName: { fontSize: 14, fontWeight: "600", color: colors.text },
  groupTotal: { fontSize: 13, fontWeight: "600", color: colors.text },
  claimsList: { borderTopWidth: 1, borderTopColor: colors.border },
  claimRow: { padding: 14, gap: 6, borderTopWidth: 1, borderTopColor: colors.border },
  claimTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  claimSupplier: { fontSize: 13, fontWeight: "600", color: colors.text },
  statusBadge: { fontSize: 10, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, textTransform: "capitalize" },
  claimAmount: { fontSize: 14, fontWeight: "700", color: colors.text },
  actionsRow: { flexDirection: "row", gap: 8 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: "700", color: colors.text, textAlign: "center" },
  modalSubtitle: { fontSize: 13, color: "#666", textAlign: "center" },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.text },
  textarea: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 14, color: colors.text, minHeight: 80 },
  errorText: { fontSize: 12, color: colors.danger },
});
