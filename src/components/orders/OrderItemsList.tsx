import React from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useOrderItems } from "../../hooks/useOrderItems";
import { money, type BubbleOrder } from "../../lib/orders";
import { colors } from "../../lib/theme";
import { Card } from "../ui";

// Ported from the web app's AdminPortal.tsx OrderItems — shared by
// admin/salesperson/vendor order-detail screens.

const KITCHEN_APPLIANCE_LABELS: Record<string, string> = {
  fridge: "Fridge",
  oven: "Oven",
  microwave: "Microwave",
  hood: "Hood",
  hob: "Hob",
  dishwasher: "Dishwasher",
  "washing-machine": "Washing Machine",
  dryer: "Dryer",
  others: "Others",
};

const KITCHEN_GAS_LABELS: Record<string, string> = {
  "pub-city-gas": "PUB / City Gas",
  "gas-cylinder": "Gas Cylinder",
  "no-gas": "No Gas",
};

const CONFIG_LABELS: Record<string, string> = {
  width: "Width",
  internal_color: "Internal Color",
  laminate_color: "External Color",
  led_light_text: "LED Light",
  door_type: "Door Type",
  side_panel_text: "Side Panel",
  drawer_lock_text: "Drawer Lock",
  handle_design: "Handle Design",
  door_finishing: "Door Finishing",
  blum_runner_upgrade_text: "Blum Runner",
  kitchen_casement_door_opening: "Door Opens",
  remarks: "Remarks",
};
const CONFIG_SKIP = new Set([
  "_id", "Created Date", "Modified Date", "item", "type", "room", "project cart", "user", "status",
  "pricing", "blum_runner_upgrade", "external_color", "handle_design_text", "selected_aluminium_doorType",
  "cost", "code", "sketchImage", "renderImage",
]);

function fmtConfig(p: Record<string, unknown>): Array<{ label: string; value: string }> {
  return Object.entries(p)
    .filter(([k, v]) => CONFIG_LABELS[k] && v !== null && v !== undefined && typeof v !== "object" && v !== "" && !CONFIG_SKIP.has(k))
    .map(([k, v]) => ({
      label: CONFIG_LABELS[k],
      value:
        k === "blum_runner_upgrade_text" && (v === true || v === "true" || v === "yes" || v === "Yes")
          ? "Yes"
          : k === "blum_runner_upgrade_text" && (v === false || v === "false" || v === "no" || v === "No")
            ? "No"
            : String(v),
    }));
}

function img(src?: string | null) {
  if (!src) return undefined;
  return { uri: src.startsWith("http") ? src : `https:${src}` };
}

export default function OrderItemsList({ order }: { order: BubbleOrder }) {
  const { roomsForUI, loading, projectKitchenDetails } = useOrderItems(order);
  const appliances: string[] = projectKitchenDetails?.kitchen_appliances ?? projectKitchenDetails?.appliances ?? [];
  const gasType = projectKitchenDetails?.kitchen_gas_type ?? projectKitchenDetails?.gas_type;
  const fridgeBrand = projectKitchenDetails?.fridge_brand ?? projectKitchenDetails?.fridgeBrand;
  const fridgeModel = projectKitchenDetails?.fridge_model ?? projectKitchenDetails?.fridgeModel;
  const hasKitchenDetails = appliances.length > 0 || !!gasType || !!fridgeBrand || !!fridgeModel;

  return (
    <Card style={{ padding: 0, gap: 0 }}>
      <View style={styles.header}>
        <Text style={styles.headerText}>Order Items</Text>
      </View>

      {hasKitchenDetails && (
        <View style={styles.kitchenBox}>
          <Text style={styles.kitchenTitle}>Kitchen Details</Text>
          {appliances.length > 0 && (
            <Text style={styles.kitchenLine}>
              <Text style={styles.kitchenLabel}>Appliances: </Text>
              {appliances.map((a) => KITCHEN_APPLIANCE_LABELS[a] ?? a).join(", ")}
            </Text>
          )}
          {!!gasType && (
            <Text style={styles.kitchenLine}>
              <Text style={styles.kitchenLabel}>Gas Type: </Text>
              {KITCHEN_GAS_LABELS[gasType] ?? gasType}
            </Text>
          )}
          {(fridgeBrand || fridgeModel) && (
            <Text style={styles.kitchenLine}>
              <Text style={styles.kitchenLabel}>Fridge: </Text>
              {[fridgeBrand, fridgeModel].filter(Boolean).join(" · ")}
            </Text>
          )}
        </View>
      )}

      {loading && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Loading items…</Text>
        </View>
      )}

      {!loading &&
        roomsForUI.map((room) => (
          <View key={room.id} style={styles.roomBlock}>
            <View style={styles.roomHeader}>
              <Text style={styles.roomName}>{room.name}</Text>
            </View>
            {room.sketchImages.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewRow}>
                {room.products.map((p: any) => (
                  <View key={p._id} style={styles.previewPair}>
                    {!!p.sketchImage && <Image source={img(p.sketchImage)} style={styles.previewThumb} resizeMode="contain" />}
                    {!!p.renderImage && <Image source={img(p.renderImage)} style={styles.previewThumb} resizeMode="contain" />}
                  </View>
                ))}
              </ScrollView>
            )}
            <View style={styles.productGrid}>
              {room.products.map((p: any) => {
                const configEntries = fmtConfig(p);
                const src = p.sketchImage ?? room.sketchImages[0];
                return (
                  <View key={p._id} style={styles.productCard}>
                    <View style={styles.thumb}>
                      {src ? <Image source={img(src)} style={styles.thumbImg} resizeMode="contain" /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.productTitle}>Type {p.code}</Text>
                      <Text style={styles.productCost}>${(p.cost ?? 0).toFixed(2)}</Text>
                      {configEntries.map(({ label, value }) => (
                        <Text key={label} style={styles.configLine}>
                          {label}: <Text style={styles.configValue}>{value}</Text>
                        </Text>
                      ))}
                      {!!p.laminate_color && <Text style={styles.configLine}>External Color: <Text style={styles.configValue}>{p.laminate_color}</Text></Text>}
                      {!!p.handle_design && <Text style={styles.configLine}>Handle: <Text style={styles.configValue}>{p.handle_design}</Text></Text>}
                      {!!p.door_finishing && <Text style={styles.configLine}>Finishing: <Text style={styles.configValue}>{p.door_finishing}</Text></Text>}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ))}

      {!loading && roomsForUI.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.muted}>No items found for this order.</Text>
        </View>
      )}

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Total Paid</Text>
        <Text style={styles.totalValue}>{money(order.paidAmount)}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerText: { fontSize: 14, fontWeight: "600", color: colors.text },
  kitchenBox: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#332e28", gap: 4 },
  kitchenTitle: { fontSize: 13, fontWeight: "600", color: "#fff", marginBottom: 4 },
  kitchenLine: { fontSize: 12, color: "#fff" },
  kitchenLabel: { color: "rgba(255,255,255,0.5)" },
  loadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 24 },
  muted: { fontSize: 13, color: colors.muted },
  roomBlock: { borderBottomWidth: 1, borderBottomColor: colors.border },
  roomHeader: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.bg },
  roomName: { fontSize: 14, fontWeight: "600", color: colors.text },
  previewRow: { paddingHorizontal: 16, paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: "#f5f5f5" },
  previewPair: { flexDirection: "row", gap: 6 },
  previewThumb: { width: 60, height: 76, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: "#f5f5f5" },
  productGrid: { padding: 12, gap: 10 },
  productCard: { flexDirection: "row", gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, backgroundColor: "#fff" },
  thumb: { width: 56, height: 70, borderRadius: 8, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  productTitle: { fontSize: 13, fontWeight: "600", color: colors.text },
  productCost: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 4 },
  configLine: { fontSize: 11, color: "#555" },
  configValue: { color: colors.muted },
  emptyBox: { paddingVertical: 32, alignItems: "center" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 15, fontWeight: "700", color: colors.text },
  totalValue: { fontSize: 15, fontWeight: "700", color: colors.text },
});
