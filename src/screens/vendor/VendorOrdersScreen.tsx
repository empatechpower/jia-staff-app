import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";
import { Chip, SecondaryButton } from "../../components/ui";
import { formatDate, getProgress, getStage, money, STAGE_COLORS, type BubbleOrder, type OrderStage } from "../../lib/orders";
import type { VendorStackParamList } from "../../navigation.vendor";
import AttendanceCard from "../../components/AttendanceCard";

type Props = NativeStackScreenProps<VendorStackParamList, "VendorOrders">;

const FILTERS: Array<"all" | OrderStage> = ["all", "Fabrication", "Installation", "Completion"];

export default function VendorOrdersScreen({ navigation }: Props) {
  const { signOut } = useAuth();
  const [orders, setOrders] = useState<BubbleOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | OrderStage>("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await api.admin.listFabricationOrders();
      setOrders(res?.response?.results ?? []);
    } catch {
      // keep what's on screen
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = orders.filter((o) => filter === "all" || getStage(o.status) === filter);

  if (loading && orders.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <AttendanceCard navigation={navigation} />
      <View style={styles.badgeRow}>
        <Text style={styles.badge}>Read-only</Text>
      </View>

      <View style={styles.statsRow}>
        <StatTile label="Total Assigned" value={orders.length} />
        <StatTile label="In Fabrication" value={orders.filter((o) => getStage(o.status) === "Fabrication").length} />
        <StatTile label="Completed" value={orders.filter((o) => getStage(o.status) === "Completion").length} />
      </View>

      <View style={styles.chipRow}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f === "all" ? "All Stages" : f} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>

      {filtered.map((order) => {
        const stage = getStage(order.status);
        const progress = getProgress(order.status);
        const stageStyle = STAGE_COLORS[stage];
        return (
          <Pressable key={order._id} style={styles.card} onPress={() => navigation.navigate("VendorOrderDetail", { order })}>
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.orderNo}>{order.orderNo}</Text>
                <Text style={styles.muted}>{order.fullName}</Text>
              </View>
              <Text style={[styles.stageBadge, { backgroundColor: stageStyle.bg, color: stageStyle.text }]}>{stage}</Text>
            </View>
            <Text style={styles.muted}>Installation: {formatDate(order.installationDate)}</Text>
            <View style={styles.progressRow}>
              <Text style={styles.progressLabel}>Progress</Text>
              <Text style={styles.progressValue}>{progress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
            <View style={styles.cardBottom}>
              <Text style={styles.muted}>{money(order.paidAmount)}</Text>
              <Text style={styles.tapToView}>Tap to view →</Text>
            </View>
          </Pressable>
        );
      })}

      {filtered.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.muted}>No orders in this stage</Text>
        </View>
      )}

      <SecondaryButton label="Sign out" onPress={signOut} />
    </ScrollView>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statTile}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  badgeRow: { flexDirection: "row", justifyContent: "flex-end" },
  badge: { fontSize: 11, fontWeight: "600", color: "#b45309", backgroundColor: "#fef3c7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statsRow: { flexDirection: "row", gap: 10 },
  statTile: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 12, gap: 2 },
  statValue: { fontSize: 20, fontWeight: "700", color: colors.text },
  statLabel: { fontSize: 11, color: colors.muted },
  chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 8 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  orderNo: { fontSize: 14, fontWeight: "700", color: colors.text },
  muted: { fontSize: 12, color: colors.muted },
  stageBadge: { fontSize: 11, fontWeight: "600", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 11, color: colors.muted },
  progressValue: { fontSize: 11, fontWeight: "600", color: colors.text },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.text, borderRadius: 3 },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  tapToView: { fontSize: 11, color: colors.primary },
  emptyBox: { paddingVertical: 32, alignItems: "center" },
});
