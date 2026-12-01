import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors, roleAccent } from "../../lib/theme";
import { formatDate, getOrderDate, money, type BubbleOrder } from "../../lib/orders";
import { mapPaymentRequests, projectsLabel, money as paymentMoney, STATUS_LABEL, type PaymentRequest } from "../../lib/payments";
import StatCard from "../../components/dashboard/StatCard";
import StatusBadge from "../../components/dashboard/StatusBadge";
import TabBar from "../../components/dashboard/TabBar";
import ChatListPane from "../../components/orders/ChatListPane";
import { SecondaryButton } from "../../components/ui";
import type { SalespersonStackParamList } from "../../navigation.salesperson";
import AttendanceCard from "../../components/AttendanceCard";

type Props = NativeStackScreenProps<SalespersonStackParamList, "SalespersonHome">;
type Tab = "orders" | "paymentRequest" | "chats";

const ACCENT = "#332e28";

export default function SalespersonHomeScreen({ navigation }: Props) {
  const { signOut, userId } = useAuth();
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<BubbleOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [mine, setMine] = useState<PaymentRequest[]>([]);

  const fetchOrders = useCallback(async () => {
    const r: any = await api.admin.listAssignedOrders();
    const results: BubbleOrder[] = r?.response?.results ?? [];
    setOrders(results);
    return results;
  }, []);

  const loadMine = useCallback(() => {
    if (!userId) return;
    api.payments
      .listMine(userId)
      .then((res: any) => setMine(mapPaymentRequests(res?.response?.results ?? []).sort((a, b) => b.createdAt - a.createdAt)))
      .catch(() => setMine([]));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchOrders().catch(() => {}).finally(() => setLoading(false));
      loadMine();
    }, [fetchOrders, loadMine]),
  );

  function openOrder(order: BubbleOrder) {
    navigation.navigate("SalespersonOrderDetail", { order });
  }

  if (loading && orders.length === 0 && tab === "orders") {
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
          { id: "orders", label: "Orders" },
          { id: "paymentRequest", label: "Payment Request" },
          { id: "chats", label: "Chats" },
        ]}
        active={tab}
        onChange={setTab}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {tab === "orders" && (
          <>
            <AttendanceCard navigation={navigation} accent={roleAccent.salesperson} />
            <View style={styles.statsGrid}>
              <StatCard label="Total Orders" value={String(orders.length)} icon="📦" />
              <StatCard label="Pending" value={String(orders.filter((o) => o.status?.toLowerCase() === "pending").length)} icon="⏳" />
              <StatCard label="Confirmed" value={String(orders.filter((o) => o.status?.toLowerCase() === "confirmed").length)} icon="✅" />
            </View>
            {orders.map((order) => (
              <Pressable key={order._id} style={styles.orderCard} onPress={() => openOrder(order)}>
                <View style={styles.orderCardTop}>
                  <Text style={styles.orderNo}>{order.orderNo}</Text>
                  <StatusBadge status={order.paidStatus || order.status} />
                </View>
                <Text style={styles.muted}>{order.fullName} · {formatDate(getOrderDate(order))}</Text>
                <Text style={styles.orderAmount}>{money(order.paidAmount)}</Text>
              </Pressable>
            ))}
            {orders.length === 0 && <Text style={styles.muted}>No orders assigned yet</Text>}
          </>
        )}

        {tab === "paymentRequest" && (
          <>
            <SecondaryButton label="+ New Payment Request" onPress={() => navigation.navigate("PaymentRequestForm", undefined)} color={roleAccent.salesperson} />
            <Text style={styles.sectionTitle}>My payment requests</Text>
            {mine.length === 0 && <Text style={styles.muted}>No requests yet.</Text>}
            {mine.map((r) => (
              <View key={r.id} style={styles.requestCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderNo}>{r.supplier}</Text>
                  <Text style={styles.muted}>{projectsLabel(r.projects)} · {paymentMoney(r.amount, r.currency)}</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Text style={styles.statusLabel}>{STATUS_LABEL[r.status]}</Text>
                  {r.paidAmount === 0 && (
                    <SecondaryButton label="Edit" onPress={() => navigation.navigate("PaymentRequestForm", { editingId: r.id })} color={roleAccent.salesperson} />
                  )}
                </View>
              </View>
            ))}
          </>
        )}

        {tab === "chats" && (
          <ChatListPane
            accentColor={ACCENT}
            onOpen={(conv) =>
              navigation.navigate("ChatThread", { userId: conv.userId, userName: conv.userName, userEmail: conv.userEmail, role: "salesperson", accentColor: ACCENT })
            }
          />
        )}

        <SecondaryButton label="Sign out" onPress={signOut} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 6 },
  muted: { fontSize: 12, color: colors.muted },
  orderNo: { fontSize: 14, fontWeight: "700", color: colors.text },
  orderAmount: { fontSize: 13, fontWeight: "700", color: colors.text },
  orderCard: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 6 },
  orderCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  requestCard: { flexDirection: "row", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 10 },
  statusLabel: { fontSize: 12, fontWeight: "600", color: ACCENT },
});
