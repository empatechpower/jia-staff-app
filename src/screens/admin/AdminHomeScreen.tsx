import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, fetchAllBubblePages } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";
import { formatDate, getOrderDate, money, type BubbleOrder } from "../../lib/orders";
import { getUserRole, resolveUserDisplayName, ROLE_BADGE_COLORS, ROLE_FILTERS, ASSIGNABLE_ROLES, type BubbleUser, type BubbleSalesperson } from "../../lib/users";
import StatCard from "../../components/dashboard/StatCard";
import StatusBadge from "../../components/dashboard/StatusBadge";
import TabBar from "../../components/dashboard/TabBar";
import ChatListPane from "../../components/orders/ChatListPane";
import { Chip, SecondaryButton } from "../../components/ui";
import type { AdminStackParamList } from "../../navigation.admin";
import AttendanceCard from "../../components/AttendanceCard";

type Props = NativeStackScreenProps<AdminStackParamList, "AdminHome">;
type Tab = "overview" | "orders" | "users" | "chats";

const ORDER_STATUS_FILTERS = ["all", "Confirmed", "Site Visit", "Fabricating", "Delivering", "Completed"];

export default function AdminHomeScreen({ navigation }: Props) {
  const { signOut, email } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [orders, setOrders] = useState<BubbleOrder[]>([]);
  const [users, setUsers] = useState<BubbleUser[]>([]);
  const [salespersons, setSalespersons] = useState<BubbleSalesperson[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [assigningRole, setAssigningRole] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    const allUsers = await fetchAllBubblePages<any>((cursor) => api.admin.listUsers(cursor));
    setUsers(allUsers);
    setSalespersons(allUsers.filter((u: any) => u.userRole === "salesperson" || u.userRole === "admin"));
    return allUsers;
  }, []);

  const fetchOrders = useCallback(async () => {
    const [o] = await Promise.all([api.admin.listOrders(), fetchUsers()]);
    const results: BubbleOrder[] = (o as any)?.response?.results ?? [];
    setOrders(results);
    return results;
  }, [fetchUsers]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchOrders()
        .catch(() => {})
        .finally(() => setLoading(false));
    }, [fetchOrders]),
  );

  async function handleAssignRole(userId: string, role: string) {
    try {
      await api.admin.assignUserRole(userId, role);
      setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, Role: role, userRole: role } : u)));
    } catch {
      // no-op
    }
    setAssigningRole(null);
  }

  const totalRevenue = orders.reduce((s, o) => s + (o.paidAmount ?? 0), 0);
  const confirmed = orders.filter((o) => o.paid === true).length;
  const pending = orders.filter((o) => o.paid !== true).length;

  const filteredOrders = orders.filter((o) => {
    const q = search.toLowerCase();
    const matchesSearch = !q || o.orderNo?.toLowerCase().includes(q) || o.fullName?.toLowerCase().includes(q) || o.email?.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || o.paidStatus?.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const filteredUsers = users.filter((u) => userRoleFilter === "all" || getUserRole(u) === userRoleFilter);

  function openOrder(order: BubbleOrder) {
    navigation.navigate("AdminOrderDetail", { order });
  }

  if (loading && orders.length === 0) {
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
          { id: "orders", label: "Orders" },
          { id: "users", label: "Users" },
          { id: "chats", label: "Chats" },
        ]}
        active={tab}
        onChange={setTab}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {tab === "overview" && (
          <>
            <AttendanceCard navigation={navigation} />
            <View style={styles.statsGrid}>
              <StatCard label="Total Revenue" value={money(totalRevenue)} icon="💰" />
              <StatCard label="Total Orders" value={String(orders.length)} icon="📦" />
              <StatCard label="Confirmed" value={String(confirmed)} icon="✅" />
              <StatCard label="Pending" value={String(pending)} icon="⏳" />
            </View>
            <Text style={styles.sectionTitle}>Recent Orders</Text>
            {orders.slice(0, 5).map((order) => (
              <Pressable key={order._id} style={styles.orderRow} onPress={() => openOrder(order)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderNo}>{order.orderNo}</Text>
                  <Text style={styles.muted}>{order.fullName}</Text>
                </View>
                <StatusBadge status={order.paidStatus || order.status} />
                <Text style={styles.orderAmount}>{money(order.total)}</Text>
              </Pressable>
            ))}
          </>
        )}

        {tab === "orders" && (
          <>
            <TextInput style={styles.search} placeholder="Search by order no, name or email…" value={search} onChangeText={setSearch} />
            <View style={styles.chipRow}>
              {ORDER_STATUS_FILTERS.map((s) => (
                <Chip key={s} label={s === "all" ? "All statuses" : s} selected={statusFilter === s} onPress={() => setStatusFilter(s)} />
              ))}
            </View>
            {filteredOrders.map((order) => (
              <Pressable key={order._id} style={styles.orderCard} onPress={() => openOrder(order)}>
                <View style={styles.orderCardTop}>
                  <Text style={styles.orderNo}>{order.orderNo}</Text>
                  <StatusBadge status={order.paidStatus || order.status} />
                </View>
                <Text style={styles.muted}>{order.fullName} · {order.email}</Text>
                <View style={styles.orderCardBottom}>
                  <Text style={styles.muted}>{formatDate(getOrderDate(order))}</Text>
                  <Text style={styles.orderAmount}>{money(order.total)}</Text>
                </View>
              </Pressable>
            ))}
            {filteredOrders.length === 0 && <Text style={styles.muted}>No orders found</Text>}
          </>
        )}

        {tab === "users" && (
          <>
            <View style={styles.chipRow}>
              {ROLE_FILTERS.map((r) => (
                <Chip key={r.value} label={r.label} selected={userRoleFilter === r.value} onPress={() => setUserRoleFilter(r.value)} />
              ))}
            </View>
            {filteredUsers.map((user) => {
              const name = user.FirstName ? `${user.FirstName} ${user.LastName || ""}`.trim() : "—";
              const emailDisplay = user.authentication?.email?.email || user.email || "—";
              const role = getUserRole(user);
              const badge = ROLE_BADGE_COLORS[role] ?? ROLE_BADGE_COLORS.customer;
              return (
                <View key={user._id} style={styles.userCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderNo}>{name}</Text>
                    <Text style={styles.muted}>{emailDisplay}</Text>
                    <Text style={[styles.roleBadge, { backgroundColor: badge.bg, color: badge.text }]}>{role}</Text>
                  </View>
                  {assigningRole === user._id ? (
                    <View style={styles.chipRow}>
                      {ASSIGNABLE_ROLES.map((r) => (
                        <Chip key={r.value} label={r.label} selected={false} onPress={() => handleAssignRole(user._id, r.value)} />
                      ))}
                    </View>
                  ) : (
                    <SecondaryButton label="Change Role" onPress={() => setAssigningRole(user._id)} />
                  )}
                </View>
              );
            })}
          </>
        )}

        {tab === "chats" && (
          <ChatListPane
            accentColor="#1C1B1F"
            onOpen={(conv) =>
              navigation.navigate("ChatThread", { userId: conv.userId, userName: conv.userName, userEmail: conv.userEmail, role: "admin", accentColor: "#1C1B1F" })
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
  orderRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 14, padding: 12 },
  orderNo: { fontSize: 14, fontWeight: "700", color: colors.text },
  orderAmount: { fontSize: 13, fontWeight: "700", color: colors.text },
  search: { backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  orderCard: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 6 },
  orderCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderCardBottom: { flexDirection: "row", justifyContent: "space-between" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  userCard: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 8 },
  roleBadge: { fontSize: 10, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: "flex-start", marginTop: 4, textTransform: "capitalize" },
});
