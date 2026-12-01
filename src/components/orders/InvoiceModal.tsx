import React, { useMemo, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useOrderItems } from "../../hooks/useOrderItems";
import type { BubbleOrder } from "../../lib/orders";
import { colors } from "../../lib/theme";
import { Chip, SecondaryButton } from "../ui";

// Ported from the web app's AdminPortal.tsx InvoicePage — mobile has no print/
// PDF export (no window.print equivalent), so this is a read-only viewer:
// invoice line items + totals, and the signed delivery order as an openable
// file link instead of web's iframe preview. Shared by admin and salesperson
// (web's "View Invoice" button exists on both).

function formatDocDate(value?: string | number): string {
  if (!value) return "-";
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function openUrl(url: string) {
  const full = url.startsWith("//") ? `https:${url}` : url;
  Linking.openURL(full).catch(() => {});
}

export default function InvoiceModal({ visible, order, onClose }: { visible: boolean; order: BubbleOrder; onClose: () => void }) {
  const [view, setView] = useState<"invoice" | "do">("invoice");
  const { roomsForUI, loading } = useOrderItems(order);

  const deliveryOrderUrls = useMemo(() => {
    const raw = order.signed_do;
    return (Array.isArray(raw) ? raw : (raw ?? "").split(",")).map((s) => s.trim()).filter(Boolean);
  }, [order.signed_do]);
  const hasDO = deliveryOrderUrls.length > 0;

  const tableItems = useMemo(
    () =>
      roomsForUI.flatMap((room: any) =>
        room.products.map((p: any) => {
          const config = [
            p.internal_color && `Internal Color: ${p.internal_color}`,
            p.laminate_color && `External Color: ${p.laminate_color}`,
            p.width && `Width: ${p.width}`,
            p.door_type && `Door Type: ${p.door_type}`,
            p.led_light_text && `LED Light: ${p.led_light_text}`,
            p.side_panel_text && `Side Panel: ${p.side_panel_text}`,
          ]
            .filter(Boolean)
            .join("\n");
          return { room: room.name, item: `Type ${p.code}`, description: config, amount: p.cost ?? 0 };
        }),
      ),
    [roomsForUI],
  );

  const itemsSubtotal = tableItems.reduce((s, i) => s + i.amount, 0);
  const paidAmount = order.paidAmount ?? 0;
  const amountDue = Math.max(0, itemsSubtotal - paidAmount);
  // Mobile only has the combined home address field (no separate billing vs
  // delivery address on this order shape), unlike web — simplification, not
  // a regression: mobile's own meta grid already shows one combined address.
  const address = order.homeUnit ? `${order.homeUnit}, ${order.homeZipCode}` : order.homeZipCode || "-";
  const docDate = formatDocDate(order.orderDate ?? order.paidOn ?? order.confirmedOn);
  const deliveryNo = order.doNumber || (order.invoiceNumber ? `DO-${order.invoiceNumber.replace(/^INV-/, "")}` : "-");

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable onPress={onClose}>
            <Text style={styles.back}>‹ Back</Text>
          </Pressable>
          <View style={styles.toggleRow}>
            <Chip label="Invoice" selected={view === "invoice"} onPress={() => setView("invoice")} />
            <Chip label="Delivery Order" selected={view === "do"} disabled={!hasDO} onPress={() => setView("do")} />
          </View>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.docTitle}>{view === "invoice" ? "INVOICE" : "DELIVERY ORDER"}</Text>

            <View style={styles.metaCard}>
              <Text style={styles.custName}>{order.fullName || "NAME"}</Text>
              <Text style={styles.custLine}>{order.email || "—"}</Text>
              <Text style={styles.custLine}>{order.phone || "—"}</Text>
              <Text style={styles.addrLabel}>{view === "invoice" ? "BILLING / DELIVERY ADDRESS" : "DELIVERY ADDRESS"}</Text>
              <Text style={styles.custLine}>{address}</Text>
            </View>

            <View style={styles.metaCard}>
              {(view === "invoice"
                ? [["Date", docDate], ["Invoice No", order.invoiceNumber || "-"], ["Order No", order.orderNo || "-"]]
                : [["Date", docDate], ["Delivery No", deliveryNo], ["Invoice No", order.invoiceNumber || "-"]]
              ).map(([label, value]) => (
                <View key={label} style={styles.metaRow}>
                  <Text style={styles.metaLabel}>{label}</Text>
                  <Text style={styles.metaValue}>{value}</Text>
                </View>
              ))}
            </View>

            {view === "do" && hasDO ? (
              <View style={styles.docCard}>
                <Text style={styles.sectionTitle}>Signed delivery order</Text>
                {deliveryOrderUrls.map((url, i) => (
                  <SecondaryButton key={url} label={`Open document ${deliveryOrderUrls.length > 1 ? i + 1 : ""}`.trim()} onPress={() => openUrl(url)} />
                ))}
              </View>
            ) : (
              <View style={styles.docCard}>
                <Text style={styles.sectionTitle}>Items</Text>
                {tableItems.length === 0 && <Text style={styles.muted}>No items found.</Text>}
                {tableItems.map((item, i) => (
                  <View key={i} style={styles.itemRow}>
                    <View style={styles.itemTop}>
                      <Text style={styles.itemName}>{item.item}</Text>
                      <Text style={styles.itemAmount}>${item.amount.toFixed(2)}</Text>
                    </View>
                    <Text style={styles.itemRoom}>{item.room}</Text>
                    {!!item.description && <Text style={styles.itemDesc}>{item.description}</Text>}
                  </View>
                ))}

                <View style={styles.totalsBlock}>
                  <View style={styles.totalRow}>
                    <Text style={styles.muted}>Subtotal</Text>
                    <Text style={styles.totalValue}>{itemsSubtotal > 0 ? `$${itemsSubtotal.toFixed(2)}` : "-"}</Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.muted}>Total Paid</Text>
                    <Text style={styles.totalValue}>{paidAmount > 0 ? `$${paidAmount.toFixed(2)}` : "-"}</Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabelBold}>Amount Due</Text>
                    <Text style={styles.totalValueBold}>{amountDue > 0 ? `$${amountDue.toFixed(2)}` : "-"}</Text>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.card, gap: 10 },
  back: { fontSize: 14, fontWeight: "600", color: colors.text },
  toggleRow: { flexDirection: "row", gap: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: 16, gap: 14 },
  docTitle: { fontSize: 20, fontWeight: "800", color: colors.text, textDecorationLine: "underline" },
  metaCard: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 3 },
  custName: { fontSize: 14, fontWeight: "700", color: colors.text },
  custLine: { fontSize: 13, color: "#555" },
  addrLabel: { fontSize: 11, fontWeight: "600", color: colors.text, textDecorationLine: "underline", marginTop: 8 },
  metaRow: { flexDirection: "row", justifyContent: "space-between" },
  metaLabel: { fontSize: 12, color: colors.muted },
  metaValue: { fontSize: 12, color: colors.text, fontWeight: "600" },
  docCard: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: colors.text },
  muted: { fontSize: 12, color: colors.muted },
  itemRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 2 },
  itemTop: { flexDirection: "row", justifyContent: "space-between" },
  itemName: { fontSize: 13, fontWeight: "700", color: colors.text },
  itemAmount: { fontSize: 13, fontWeight: "700", color: colors.text },
  itemRoom: { fontSize: 11, fontWeight: "600", color: colors.muted },
  itemDesc: { fontSize: 11, color: "#555" },
  totalsBlock: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 6 },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  totalValue: { fontSize: 13, fontWeight: "600", color: colors.text },
  totalLabelBold: { fontSize: 14, fontWeight: "700", color: colors.text },
  totalValueBold: { fontSize: 14, fontWeight: "700", color: colors.text },
});
