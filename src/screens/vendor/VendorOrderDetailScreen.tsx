import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { colors } from "../../lib/theme";
import { formatDate, money, statusLabel } from "../../lib/orders";
import OrderItemsList from "../../components/orders/OrderItemsList";
import type { VendorStackParamList } from "../../navigation.vendor";

type Props = NativeStackScreenProps<VendorStackParamList, "VendorOrderDetail">;

export default function VendorOrderDetailScreen({ route }: Props) {
  const { order } = route.params;

  const fields = [
    { label: "Order No", value: order.orderNo },
    { label: "Customer", value: order.fullName },
    { label: "Installation", value: formatDate(order.installationDate) },
    { label: "Amount", value: money(order.paidAmount) },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.metaCard}>
        <View style={styles.metaTop}>
          <Text style={styles.statusText}>{statusLabel(order.paidStatus || order.status)}</Text>
          <Text style={styles.badge}>Read-only</Text>
        </View>
        <View style={styles.metaGrid}>
          {fields.map(({ label, value }) => (
            <View key={label} style={styles.metaTile}>
              <Text style={styles.metaLabel}>{label.toUpperCase()}</Text>
              <Text style={styles.metaValue}>{value}</Text>
            </View>
          ))}
        </View>
      </View>

      <OrderItemsList order={order} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  metaCard: { backgroundColor: colors.card, borderRadius: 16, overflow: "hidden" },
  metaTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  statusText: { fontSize: 13, fontWeight: "600", color: colors.text },
  badge: { fontSize: 11, fontWeight: "600", color: "#b45309", backgroundColor: "#fef3c7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", padding: 12, gap: 10 },
  metaTile: { flexBasis: "47%", backgroundColor: colors.bg, borderRadius: 12, padding: 10, gap: 2 },
  metaLabel: { fontSize: 10, color: colors.muted, letterSpacing: 0.5 },
  metaValue: { fontSize: 13, fontWeight: "600", color: colors.text },
});
