import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api, fetchAllBubblePages } from "../../lib/api";
import { formatTotals, mapClaims, type Claim } from "../../lib/petty";
import { buildStaffNameMap, resolveStaffName } from "../../lib/staffName";
import { colors } from "../../lib/theme";
import { PrimaryButton, SecondaryButton } from "../ui";

/**
 * Accounts view of petty cash, same as the web app's PettyCashPayouts: every
 * claim HR has approved, grouped by staff member. Accounts marks a claim paid
 * (with the date it was paid); that shows on the employee's history and HR's table.
 */

type PayFilter = "pending" | "paid" | "all";
type PayoutClaim = Claim & { staffId: string; staffName: string };

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function PettyCashPayouts() {
  const [claims, setClaims] = useState<PayoutClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<PayFilter>("pending");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [payTarget, setPayTarget] = useState<PayoutClaim | null>(null);
  const [payDate, setPayDate] = useState(today());
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Names come from the staff list when Accounts can read it; the claim's own staff_name otherwise.
      let staffNames: Record<string, string> = {};
      try {
        const res: any = await api.hr.listStaff();
        staffNames = buildStaffNameMap(res?.response?.results ?? []);
      } catch {
        staffNames = {};
      }
      const rows = await fetchAllBubblePages<any>((cursor) => api.hr.getAllPettyCashClaims("approved", cursor));
      const mapped = mapClaims(rows).map((c, i) => {
        const r = rows[i];
        const staffId = typeof r.staff === "string" ? r.staff : (r.staff?._id ?? r.staff_id ?? "");
        return { ...c, staffId, staffName: resolveStaffName(r.staff_name, staffNames[staffId], staffId || "Unknown") };
      });
      setClaims(mapped.filter((c) => c.status === "approved"));
    } catch {
      setError("Could not load petty cash claims.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pending = useMemo(() => claims.filter((c) => c.paymentStatus !== "paid"), [claims]);
  const paid = useMemo(() => claims.filter((c) => c.paymentStatus === "paid"), [claims]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const visible = claims
      .filter((c) => filter === "all" || (filter === "paid" ? c.paymentStatus === "paid" : c.paymentStatus !== "paid"))
      .filter((c) => !q || [c.staffName, c.supplier, c.projectName, c.description].some((v) => v.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
    const byStaff = new Map<string, { key: string; staffName: string; claims: PayoutClaim[] }>();
    for (const c of visible) {
      const key = c.staffId || c.staffName;
      const g = byStaff.get(key) ?? { key, staffName: c.staffName, claims: [] };
      g.claims.push(c);
      byStaff.set(key, g);
    }
    return [...byStaff.values()].sort((a, b) => a.staffName.localeCompare(b.staffName));
  }, [claims, filter, search]);

  function toggle(key: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function openPay(claim: PayoutClaim) {
    setPayTarget(claim);
    setPayDate(today());
    setPayError("");
  }

  async function confirmPay() {
    if (!payTarget) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payDate) || isNaN(new Date(payDate).getTime())) {
      setPayError("Enter the payment date as YYYY-MM-DD.");
      return;
    }
    if (payDate > today()) {
      setPayError("The payment date can't be in the future.");
      return;
    }
    const id = payTarget.id;
    setPaying(true);
    setPayError("");
    try {
      await api.hr.markPettyCashClaimPaid(id, payDate);
      setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, paymentStatus: "paid", paidAt: payDate } : c)));
      setPayTarget(null);
    } catch {
      setPayError("Could not mark this claim as paid. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  const tile = (label: string, list: PayoutClaim[], key: PayFilter) => (
    <Pressable key={key} style={[styles.tile, filter === key && styles.tileActive]} onPress={() => setFilter(key)}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[styles.tileValue, list.length === 0 && { color: colors.muted }]}>{list.length === 0 ? "0.00" : formatTotals(list)}</Text>
      <Text style={styles.muted}>{list.length} claim{list.length === 1 ? "" : "s"}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.tiles}>
        {tile("Pending payment", pending, "pending")}
        {tile("Paid", paid, "paid")}
        {tile("All approved", claims, "all")}
      </View>

      <TextInput style={styles.search} placeholder="Search staff, supplier, project…" value={search} onChangeText={setSearch} />
      <SecondaryButton label="Refresh" onPress={load} />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading && <ActivityIndicator color={colors.primary} />}
      {!loading && !error && groups.length === 0 && (
        <Text style={styles.empty}>{filter === "pending" ? "Nothing waiting to be paid." : "No claims found."}</Text>
      )}

      {!loading &&
        groups.map((g) => {
          const open = expanded.has(g.key);
          return (
            <View key={g.key} style={styles.group}>
              <Pressable style={styles.groupHead} onPress={() => toggle(g.key)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.staffName}>{g.staffName}</Text>
                  <Text style={styles.muted}>{g.claims.length} claim{g.claims.length === 1 ? "" : "s"}</Text>
                </View>
                <Text style={styles.groupTotal}>{formatTotals(g.claims)}</Text>
                <Text style={styles.chevron}>{open ? "▲" : "▼"}</Text>
              </Pressable>

              {open &&
                g.claims.map((c) => (
                  <View key={c.id} style={styles.claim}>
                    <View style={styles.claimTop}>
                      <Text style={styles.claimSupplier}>{c.supplier || "—"}</Text>
                      <Text style={styles.claimAmount}>
                        {c.currency} {c.amount.toFixed(2)}
                      </Text>
                    </View>
                    <Text style={styles.muted}>
                      {c.date || "—"}
                      {c.projectName ? ` · ${c.projectName}` : ""}
                    </Text>
                    {c.description ? <Text style={styles.desc}>{c.description}</Text> : null}
                    <View style={styles.claimBottom}>
                      {c.paymentStatus === "paid" ? (
                        <Text style={[styles.badge, styles.badgePaid]}>Paid {c.paidAt}</Text>
                      ) : (
                        <Text style={[styles.badge, styles.badgePending]}>Pending payment</Text>
                      )}
                      <View style={styles.actions}>
                        {c.attachmentUrl ? (
                          <Pressable onPress={() => Linking.openURL(c.attachmentUrl.startsWith("//") ? `https:${c.attachmentUrl}` : c.attachmentUrl)}>
                            <Text style={styles.link}>Receipt</Text>
                          </Pressable>
                        ) : null}
                        {c.paymentStatus !== "paid" && (
                          <Pressable style={styles.payBtn} onPress={() => openPay(c)}>
                            <Text style={styles.payBtnText}>Mark as paid</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
                ))}
            </View>
          );
        })}

      <Modal visible={!!payTarget} transparent animationType="fade" onRequestClose={() => { if (!paying) setPayTarget(null); }}>
        <Pressable style={styles.backdrop} onPress={() => !paying && setPayTarget(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Mark claim as paid</Text>
            {payTarget && (
              <Text style={styles.muted}>
                {payTarget.staffName} · {payTarget.supplier || "—"} · {payTarget.currency} {payTarget.amount.toFixed(2)}
              </Text>
            )}
            <Text style={styles.inputLabel}>Payment date (YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={payDate} onChangeText={setPayDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />
            {payError ? <Text style={styles.error}>{payError}</Text> : null}
            <PrimaryButton label="Confirm paid" onPress={confirmPay} busy={paying} disabled={paying} />
            <SecondaryButton label="Cancel" onPress={() => !paying && setPayTarget(null)} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { flexBasis: "47%", flexGrow: 1, backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border },
  tileActive: { borderColor: colors.text },
  tileLabel: { fontSize: 11, color: colors.muted },
  tileValue: { fontSize: 16, fontWeight: "700", color: colors.text, marginTop: 4 },
  search: { backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  muted: { fontSize: 12, color: colors.muted },
  empty: { fontSize: 13, color: colors.muted, textAlign: "center", paddingVertical: 20 },
  error: { fontSize: 13, color: "#dc2626" },
  group: { backgroundColor: colors.card, borderRadius: 14, overflow: "hidden" },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  staffName: { fontSize: 14, fontWeight: "700", color: colors.text },
  groupTotal: { fontSize: 13, fontWeight: "700", color: colors.text },
  chevron: { fontSize: 10, color: colors.muted },
  claim: { borderTopWidth: 1, borderTopColor: colors.border, padding: 14, gap: 4 },
  claimTop: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  claimSupplier: { fontSize: 13, fontWeight: "600", color: colors.text, flex: 1 },
  claimAmount: { fontSize: 13, fontWeight: "700", color: colors.text },
  desc: { fontSize: 12, color: colors.text },
  claimBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  badge: { fontSize: 11, fontWeight: "600", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  badgePaid: { backgroundColor: "#ecfdf5", color: "#047857" },
  badgePending: { backgroundColor: "#fffbeb", color: "#b45309" },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  link: { fontSize: 13, fontWeight: "600", color: colors.text, textDecorationLine: "underline" },
  payBtn: { backgroundColor: colors.text, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  payBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
  sheet: { backgroundColor: colors.card, borderRadius: 16, padding: 20, gap: 10 },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  inputLabel: { fontSize: 12, color: colors.muted, marginTop: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
});
