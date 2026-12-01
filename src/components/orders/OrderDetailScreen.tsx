import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../lib/api";
import { formatDate, formatDateTime, getOrderDate, money, statusLabel, type BubbleOrder } from "../../lib/orders";
import {
  buildActivitySummary,
  buildExtraData,
  isCurrentStatus,
  ORDER_STATUSES,
  type OrderActivity,
  type StatusTransitionData,
} from "../../lib/orderActivity";
import { resolveUserDisplayName, type BubbleSalesperson, type BubbleUser } from "../../lib/users";
import { colors } from "../../lib/theme";
import { Card, Chip, SecondaryButton } from "../ui";
import StatusBadge from "../dashboard/StatusBadge";
import OrderItemsList from "./OrderItemsList";
import StatusChangeModal from "./StatusChangeModal";
import ImageLibraryModal from "./ImageLibraryModal";
import InvoiceModal from "./InvoiceModal";
import StatusActivity from "./StatusActivity";

// Ported from the web app's AdminPortal.tsx OrderDetailPanel — shared by
// admin (isAdmin=true) and salesperson (isAdmin=false) order-detail screens.

export default function OrderDetailScreen({
  order: initialOrder,
  isAdmin,
  actorName,
  actorEmail,
  salespersons = [],
  refetchOrder,
}: {
  order: BubbleOrder;
  isAdmin: boolean;
  actorName: string;
  actorEmail: string;
  salespersons?: BubbleSalesperson[];
  refetchOrder: () => Promise<BubbleOrder | null>;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [assignedList, setAssignedList] = useState<string[]>(order.assignedToList ?? (order.assignedTo ? [order.assignedTo] : []));
  const [assignedNames, setAssignedNames] = useState<string[]>(order.assignedToNames ?? (order.assignedToName ? [order.assignedToName] : []));
  const [loadingAssigned, setLoadingAssigned] = useState(isAdmin);
  const [savingAssign, setSavingAssign] = useState<string | null>(null);
  const [unassigning, setUnassigning] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [showImageLib, setShowImageLib] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [activityLog, setActivityLog] = useState<OrderActivity[]>([]);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    api.admin
      .getOrderSalespersons(order._id)
      .then((res: any) => {
        const results: any[] = res?.response?.results ?? [];
        setAssignedList(results.map((s) => s._id));
        setAssignedNames(results.map((s) => resolveUserDisplayName(s) ?? s._id));
      })
      .catch(() => {})
      .finally(() => setLoadingAssigned(false));
  }, [order._id, isAdmin]);

  function fetchActivityLog() {
    api.admin
      .getActivityLog(order._id)
      .then((res: any) => {
        const entries: OrderActivity[] = res?.response?.results ?? [];
        setActivityLog([...entries].sort((a, b) => b["Created Date"] - a["Created Date"]));
      })
      .catch(() => {});
  }
  useEffect(fetchActivityLog, [order._id]);

  async function handleAssign(spId: string) {
    if (assignedList.includes(spId)) return;
    setSavingAssign(spId);
    try {
      await api.admin.assignOrder(order._id, spId);
      const sp = salespersons.find((s) => s._id === spId);
      setAssignedList((prev) => [...prev, spId]);
      setAssignedNames((prev) => [...prev, resolveUserDisplayName(sp) ?? spId]);
    } catch {
      // no-op, matches web's console.error-and-continue
    } finally {
      setSavingAssign(null);
    }
  }

  async function handleUnassign(spId: string) {
    setUnassigning(spId);
    try {
      await api.admin.unassignOrder(order._id, spId);
      const idx = assignedList.indexOf(spId);
      setAssignedList((prev) => prev.filter((id) => id !== spId));
      setAssignedNames((prev) => prev.filter((_, i) => i !== idx));
    } catch {
      // no-op
    } finally {
      setUnassigning(null);
    }
  }

  async function handleResendInvoice() {
    setResending(true);
    try {
      await api.admin.resendInvoice(order._id, order.email);
    } catch {
      // no-op
    } finally {
      setResending(false);
    }
  }

  async function handleConfirmStatus(data: StatusTransitionData) {
    if (!pendingStatus) return;
    setUpdating(true);
    try {
      await api.admin.updateOrderStatus(order._id, pendingStatus, buildExtraData(data));
      api.admin.logActivity(order._id, pendingStatus, actorName || actorEmail, actorEmail, buildActivitySummary(data)).catch(() => {});
      const fresh = await refetchOrder();
      if (fresh) setOrder(fresh);
      fetchActivityLog();
    } finally {
      setUpdating(false);
      setPendingStatus(null);
    }
  }

  const metaFields = [
    { label: "Order No", value: order.orderNo },
    { label: "Invoice", value: order.invoiceNumber },
    { label: "Customer", value: order.fullName },
    { label: "Email", value: order.email },
    { label: "Phone", value: order.phone || "—" },
    { label: "Date", value: formatDate(getOrderDate(order)) },
    { label: "Installation", value: formatDate(order.installationDate) },
    { label: "Address", value: order.homeUnit ? `${order.homeUnit}, ${order.homeZipCode}` : order.homeZipCode || "—" },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={{ padding: 0, gap: 0 }}>
        <View style={styles.headerRow}>
          <SecondaryButton label="View Invoice" onPress={() => setShowInvoice(true)} />
          <SecondaryButton label={resending ? "Sending…" : "Resend Invoice"} onPress={handleResendInvoice} />
          {isAdmin && <SecondaryButton label={`Image Library${(order.imageLibrary ?? []).length ? ` (${order.imageLibrary!.length})` : ""}`} onPress={() => setShowImageLib(true)} />}
        </View>
        <View style={styles.statusRow}>
          <StatusBadge status={order.paidStatus || ""} />
        </View>
        <View style={styles.metaGrid}>
          {metaFields.map(({ label, value }) => (
            <View key={label} style={styles.metaTile}>
              <Text style={styles.metaLabel}>{label.toUpperCase()}</Text>
              <Text style={styles.metaValue}>{value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.paymentRow}>
          <View>
            <Text style={styles.muted}>Total Amount</Text>
            <Text style={styles.paymentAmount}>{money(order.paidAmount)}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.muted}>Payment</Text>
            <Text style={[styles.paymentStatus, { color: order.paid === true ? "#047857" : "#b45309" }]}>
              {order.paid === true ? "✓ Paid" : "Awaiting Payment"}
            </Text>
          </View>
        </View>
      </Card>

      {isAdmin && (
        <Card>
          <Text style={styles.sectionTitle}>Assign to Salesperson</Text>
          {loadingAssigned ? (
            <Text style={styles.muted}>Loading…</Text>
          ) : (
            <View style={styles.chipRow}>
              {salespersons
                .filter((s) => !assignedList.includes(s._id))
                .map((s) => (
                  <Chip
                    key={s._id}
                    label={savingAssign === s._id ? "Assigning…" : resolveUserDisplayName(s) ?? s.email}
                    selected={false}
                    disabled={savingAssign === s._id}
                    onPress={() => handleAssign(s._id)}
                  />
                ))}
            </View>
          )}
          {assignedList.length > 0 ? (
            <View style={styles.chipRow}>
              {assignedList.map((id, idx) => (
                <View key={id} style={styles.assignedChip}>
                  <Text style={styles.assignedChipText}>{assignedNames[idx] ?? id}</Text>
                  <Text style={styles.removeX} onPress={() => handleUnassign(id)}>
                    {unassigning === id ? "…" : "✕"}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>No salesperson assigned</Text>
          )}
        </Card>
      )}

      <OrderItemsList order={order} />

      <Card>
        <Text style={styles.sectionTitle}>Update Order Status</Text>
        <View style={styles.chipRow}>
          {ORDER_STATUSES.map(({ value, label }) => {
            const cur = isCurrentStatus(order.paidStatus, value);
            return <Chip key={value} label={label} selected={cur} disabled={cur || updating} onPress={() => setPendingStatus(value)} />;
          })}
        </View>
      </Card>

      <StatusActivity order={order} />

      <Card>
        <Text style={styles.sectionTitle}>Activity</Text>
        {activityLog.length === 0 && <Text style={styles.muted}>No activity yet.</Text>}
        {activityLog.map((entry) => (
          <View key={entry._id} style={styles.activityRow}>
            <View style={styles.activityTop}>
              <Text style={styles.activityActor}>{entry.actor_name}</Text>
              <StatusBadge status={entry.status} />
            </View>
            {!!entry.summary && <Text style={styles.activitySummary}>{entry.summary}</Text>}
            <Text style={styles.activityTime}>{formatDateTime(entry["Created Date"])}</Text>
          </View>
        ))}
      </Card>

      {pendingStatus && (
        <StatusChangeModal
          visible
          currentStatus={statusLabel(order.paidStatus || "")}
          newStatus={pendingStatus}
          order={order}
          confirming={updating}
          onConfirm={handleConfirmStatus}
          onCancel={() => setPendingStatus(null)}
        />
      )}

      {isAdmin && (
        <ImageLibraryModal visible={showImageLib} orderId={order._id} images={order.imageLibrary ?? []} onClose={() => setShowImageLib(false)} />
      )}

      <InvoiceModal visible={showInvoice} order={order} onClose={() => setShowInvoice(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  headerRow: { flexDirection: "row", gap: 8, padding: 16, flexWrap: "wrap" },
  statusRow: { paddingHorizontal: 16, paddingBottom: 12 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16 },
  metaTile: { flexBasis: "47%", backgroundColor: colors.bg, borderRadius: 12, padding: 10, gap: 2 },
  metaLabel: { fontSize: 10, color: colors.muted, letterSpacing: 0.5 },
  metaValue: { fontSize: 13, fontWeight: "600", color: colors.text },
  paymentRow: { flexDirection: "row", justifyContent: "space-between", margin: 16, backgroundColor: "#faf4e6", borderRadius: 12, padding: 14 },
  muted: { fontSize: 12, color: colors.muted },
  paymentAmount: { fontSize: 18, fontWeight: "700", color: colors.text, marginTop: 2 },
  paymentStatus: { fontSize: 13, fontWeight: "600", marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: "600", color: colors.text },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  assignedChip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  assignedChipText: { fontSize: 12, color: colors.text },
  removeX: { color: colors.muted, fontSize: 13 },
  activityRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, marginTop: 4, gap: 2 },
  activityTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  activityActor: { fontSize: 13, fontWeight: "600", color: colors.text },
  activitySummary: { fontSize: 12, color: "#555" },
  activityTime: { fontSize: 10, color: colors.muted },
});
