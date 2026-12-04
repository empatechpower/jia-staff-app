import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";
import { Card, Chip, SecondaryButton } from "../../components/ui";
import {
  isUrgent,
  mapPaymentRequests,
  money,
  projectsLabel,
  STATUS_LABEL,
  type PaymentRequest,
  type PaymentStatus,
} from "../../lib/payments";
import type { AccountsStackParamList } from "../../navigation.accounts";
import AttendanceCard from "../../components/AttendanceCard";
import PettyCashPayouts from "../../components/accounts/PettyCashPayouts";

type Props = NativeStackScreenProps<AccountsStackParamList, "AccountsHome">;

const STATUS_COLORS: Record<PaymentStatus, { bg: string; text: string }> = {
  awaiting_invoice: { bg: "#f3f4f6", text: "#4b5563" },
  pending_payment: { bg: "#fffbeb", text: "#b45309" },
  partially_paid: { bg: "#eff6ff", text: "#1d4ed8" },
  paid: { bg: "#ecfdf5", text: "#047857" },
};

export default function AccountsHomeScreen({ navigation }: Props) {
  const { signOut } = useAuth();
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [view, setView] = useState<"requests" | "petty">("requests");

  const load = useCallback(() => {
    setLoading(true);
    api.payments
      .listAll()
      .then((res: any) => setRequests(mapPaymentRequests(res?.response?.results ?? [])))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const counts = useMemo(() => {
    const c: Record<PaymentStatus, number> = { awaiting_invoice: 0, pending_payment: 0, partially_paid: 0, paid: 0 };
    for (const r of requests) c[r.status] += 1;
    return c;
  }, [requests]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => statusFilter === "all" || r.status === statusFilter)
      .filter((r) => !q || [r.supplier, projectsLabel(r.projects), r.pic, r.requestedBy, r.invoiceNumber].some((v) => v.toLowerCase().includes(q)))
      .filter((r) => !dateFrom || (r.estPaymentDate && r.estPaymentDate >= dateFrom))
      .filter((r) => !dateTo || (r.estPaymentDate && r.estPaymentDate <= dateTo))
      .sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)) || b.createdAt - a.createdAt);
  }, [requests, search, statusFilter, dateFrom, dateTo]);

  const urgentCount = requests.filter((r) => isUrgent(r)).length;

  const outstandingBySupplier = useMemo(() => {
    const map = new Map<string, { supplier: string; currency: string; amount: number }>();
    for (const r of requests) {
      if (r.balance <= 0) continue;
      const key = `${r.supplier}|${r.currency}`;
      const entry = map.get(key);
      if (entry) entry.amount += r.balance;
      else map.set(key, { supplier: r.supplier, currency: r.currency, amount: r.balance });
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount);
  }, [requests]);

  const totalOutstandingByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const o of outstandingBySupplier) totals.set(o.currency, (totals.get(o.currency) ?? 0) + o.amount);
    return [...totals.entries()];
  }, [outstandingBySupplier]);

  if (view === "requests" && loading && requests.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <AttendanceCard navigation={navigation} />
      <View style={styles.tabs}>
        {([["requests", "Payment requests"], ["petty", "Petty cash"]] as const).map(([key, label]) => (
          <Pressable key={key} style={[styles.tab, view === key && styles.tabActive]} onPress={() => setView(key)}>
            <Text style={[styles.tabText, view === key && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {view === "petty" ? (
        <PettyCashPayouts />
      ) : (
      <>
      {urgentCount > 0 && (
        <View style={styles.urgentBanner}>
          <Text style={styles.urgentBannerText}>
            <Text style={{ fontWeight: "700" }}>Urgent payments: {urgentCount}.</Text> Due within 3 days and still have a balance.
          </Text>
        </View>
      )}

      <View style={styles.statsGrid}>
        {(Object.keys(STATUS_LABEL) as PaymentStatus[]).map((s) => (
          <Pressable key={s} style={[styles.statTile, statusFilter === s && styles.statTileActive]} onPress={() => setStatusFilter(statusFilter === s ? "all" : s)}>
            <Text style={styles.statLabel}>{STATUS_LABEL[s]}</Text>
            <Text style={styles.statValue}>{counts[s]}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput style={styles.search} placeholder="Search supplier, project, PIC, invoice…" value={search} onChangeText={setSearch} />

      <View style={styles.dateRow}>
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="From (YYYY-MM-DD)" value={dateFrom} onChangeText={setDateFrom} />
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="To (YYYY-MM-DD)" value={dateTo} onChangeText={setDateTo} />
      </View>
      {(dateFrom || dateTo) && <SecondaryButton label="Clear dates" onPress={() => { setDateFrom(""); setDateTo(""); }} />}

      {visible.length === 0 && <Text style={styles.muted}>No payment requests.</Text>}
      {visible.map((r) => {
        const urgent = isUrgent(r);
        const badge = STATUS_COLORS[r.status];
        return (
          <Pressable key={r.id} style={[styles.card, urgent && styles.cardUrgent]} onPress={() => navigation.navigate("AccountsProcess", { request: r })}>
            <View style={styles.cardTop}>
              <Text style={styles.supplier}>{r.supplier}</Text>
              {urgent && <Text style={styles.urgentChip}>Urgent</Text>}
            </View>
            <Text style={styles.muted} numberOfLines={1}>{projectsLabel(r.projects)}</Text>
            <Text style={styles.muted}>{r.pic || r.requestedBy}</Text>
            <View style={styles.cardBottom}>
              <View>
                <Text style={styles.amount}>{money(r.amount, r.currency)}</Text>
                <Text style={styles.muted}>Balance: {money(r.balance, r.currency)}</Text>
              </View>
              <Text style={[styles.statusBadge, { backgroundColor: badge.bg, color: badge.text }]}>{STATUS_LABEL[r.status]}</Text>
            </View>
            <Text style={styles.muted}>Est. payment: {r.estPaymentDate || "—"}</Text>
          </Pressable>
        );
      })}

      <Card>
        <Text style={styles.sectionTitle}>Outstanding by supplier</Text>
        <Text style={styles.muted}>Unpaid balances only.</Text>
        {outstandingBySupplier.length === 0 && <Text style={styles.muted}>Nothing outstanding.</Text>}
        {outstandingBySupplier.map((o) => (
          <View key={`${o.supplier}|${o.currency}`} style={styles.outstandingRow}>
            <Text style={styles.muted} numberOfLines={1}>{o.supplier}</Text>
            <Text style={styles.outstandingAmount}>{money(o.amount, o.currency)}</Text>
          </View>
        ))}
        {totalOutstandingByCurrency.map(([currency, amt]) => (
          <View key={currency} style={[styles.outstandingRow, styles.outstandingTotal]}>
            <Text style={styles.totalLabel}>Total outstanding{totalOutstandingByCurrency.length > 1 ? ` (${currency})` : ""}</Text>
            <Text style={styles.totalLabel}>{money(amt, currency)}</Text>
          </View>
        ))}
      </Card>
      </>
      )}

      <SecondaryButton label="Sign out" onPress={signOut} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: { flexDirection: "row", backgroundColor: colors.card, borderRadius: 12, padding: 4, gap: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: "center" },
  tabActive: { backgroundColor: colors.text },
  tabText: { fontSize: 13, fontWeight: "600", color: colors.muted },
  tabTextActive: { color: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  urgentBanner: { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fecaca", borderRadius: 12, padding: 12 },
  urgentBannerText: { fontSize: 13, color: "#b91c1c" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statTile: { flexBasis: "47%", backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border },
  statTileActive: { borderColor: colors.text },
  statLabel: { fontSize: 11, color: colors.muted },
  statValue: { fontSize: 22, fontWeight: "700", color: colors.text, marginTop: 4 },
  search: { backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  dateRow: { flexDirection: "row", gap: 8 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, color: colors.text, backgroundColor: colors.card },
  muted: { fontSize: 12, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 4 },
  cardUrgent: { borderWidth: 1, borderColor: "#fecaca" },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  supplier: { fontSize: 14, fontWeight: "700", color: colors.text },
  urgentChip: { fontSize: 10, fontWeight: "700", color: "#fff", backgroundColor: "#dc2626", borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 4 },
  amount: { fontSize: 15, fontWeight: "700", color: colors.text },
  statusBadge: { fontSize: 11, fontWeight: "600", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  outstandingRow: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  outstandingAmount: { fontSize: 13, fontWeight: "600", color: colors.text },
  outstandingTotal: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 4 },
  totalLabel: { fontSize: 13, fontWeight: "700", color: colors.text },
});
