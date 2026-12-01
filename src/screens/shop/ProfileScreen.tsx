import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useAuth } from "../../lib/auth";
import type { ShopStackParamList } from "../../navigation.shop";
import { Card, ErrorText, FieldLabel, PrimaryButton } from "../../components/shop/ui";

type Props = NativeStackScreenProps<ShopStackParamList, "Profile">;
type Order = { _id: string; orderNo?: string; total?: number; paidStatus?: string; status?: string };
type CartLine = { _id: string; cost?: number; room: string; type?: string; kitchenItem?: string; remarks?: string };

// Ported from the web app's ProfilePage.tsx (personal info + change password +
// embedded order history). Order detail re-fetches that order's cart/room records
// the same way ShoppingCartPage/OrderDetailsPage do — same simplification as
// CartScreen: generic "Wardrobe item"/"Kitchen item" labels, not the resolved
// product code (see CartScreen.tsx for why). Unlike the web app, which has two
// separate, duplicated order-history implementations (ProfilePage's own OrderCard
// and TransactionalPages' OrderHistoryTab), there's only one here.
export default function ProfileScreen({ navigation }: Props) {
  const { email, signOut } = useAuth();
  const [phone, setPhone] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [orderLines, setOrderLines] = useState<Record<string, CartLine[]>>({});
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  useEffect(() => {
    api.user
      .me()
      .then((res: any) => {
        const p = res?.response?.user?.phone ?? res?.response?.phone ?? "";
        setPhone(p);
        setPhoneInput(p);
      })
      .catch(() => {});
    api.shop.projects
      .getPaidProjects()
      .then((res: any) => setOrders(res?.response?.results ?? []))
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, []);

  async function savePhone() {
    if (savingPhone) return;
    setSavingPhone(true);
    try {
      await api.user.update({ phone: phoneInput });
      setPhone(phoneInput);
      setEditingPhone(false);
    } catch {
      setPhoneInput(phone);
    } finally {
      setSavingPhone(false);
    }
  }

  async function toggleOrder(order: Order) {
    if (expandedId === order._id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(order._id);
    if (orderLines[order._id]) return;
    try {
      const res: any = await api.shop.cart.list(order._id);
      setOrderLines((prev) => ({ ...prev, [order._id]: res?.response?.results ?? [] }));
    } catch {
      setOrderLines((prev) => ({ ...prev, [order._id]: [] }));
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Profile</Text>

      <Card style={styles.card}>
        <FieldLabel>Email</FieldLabel>
        <Text style={styles.readonlyValue}>{email}</Text>

        <FieldLabel>Contact number</FieldLabel>
        {editingPhone ? (
          <View style={styles.editRow}>
            <TextInput style={styles.input} value={phoneInput} onChangeText={setPhoneInput} keyboardType="phone-pad" />
            <PrimaryButton label="Save" busy={savingPhone} onPress={savePhone} />
            <Pressable onPress={() => { setPhoneInput(phone); setEditingPhone(false); }}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setEditingPhone(true)}>
            <Text style={styles.readonlyValue}>{phone || "Add a contact number"}</Text>
          </Pressable>
        )}

        <Pressable style={styles.linkButton} onPress={() => setShowPasswordModal(true)}>
          <Text style={styles.linkButtonText}>Change password</Text>
        </Pressable>
      </Card>

      <Text style={styles.sectionTitle}>Order History</Text>
      {loadingOrders ? (
        <ActivityIndicator color={brand.primary} />
      ) : orders.length === 0 ? (
        <Text style={styles.empty}>No orders yet.</Text>
      ) : (
        orders.map((order) => (
          <Card key={order._id} style={styles.card}>
            <Pressable style={styles.orderHeader} onPress={() => toggleOrder(order)}>
              <View>
                <Text style={styles.orderNo}>Order {order.orderNo || order._id.slice(-6)}</Text>
                <Text style={styles.orderStatus}>{order.paidStatus || order.status || "Confirmed"}</Text>
              </View>
              <Text style={styles.orderTotal}>${(Number(order.total) || 0).toFixed(2)}</Text>
            </Pressable>
            {expandedId === order._id && (
              <View style={styles.orderLines}>
                {!orderLines[order._id] ? (
                  <ActivityIndicator color={brand.primary} />
                ) : orderLines[order._id].length === 0 ? (
                  <Text style={styles.empty}>No items found for this order.</Text>
                ) : (
                  orderLines[order._id].map((line) => (
                    <View key={line._id} style={styles.lineRow}>
                      <Text style={styles.lineLabel}>{line.type ? "Wardrobe item" : line.kitchenItem ? "Kitchen item" : "Item"}</Text>
                      <Text style={styles.lineCost}>${(Number(line.cost) || 0).toFixed(2)}</Text>
                    </View>
                  ))
                )}
              </View>
            )}
          </Card>
        ))
      )}

      <Pressable style={styles.signOut} onPress={signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>

      <Modal visible={showPasswordModal} transparent animationType="fade" onRequestClose={() => setShowPasswordModal(false)}>
        <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />
      </Modal>
    </ScrollView>
  );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (saving) return;
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.auth.changePassword({ currentPassword, newPassword });
      onClose();
    } catch {
      setError("Could not change your password. Check your current password and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.modalOverlay}>
      <View style={styles.modalCard}>
        <Text style={styles.modalTitle}>Change Password</Text>
        <FieldLabel>Current password</FieldLabel>
        <TextInput style={styles.input} value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
        <FieldLabel>New password</FieldLabel>
        <TextInput style={styles.input} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
        <ErrorText>{error ?? undefined}</ErrorText>
        <PrimaryButton label="Save password" busy={saving} onPress={submit} />
        <Pressable style={styles.modalCancel} onPress={onClose}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.cream },
  content: { padding: 20, paddingBottom: 40, gap: 14 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark },
  card: { marginBottom: 2 },
  readonlyValue: { fontSize: 14, color: brand.text, paddingVertical: 6 },
  editRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  input: { borderWidth: 1, borderColor: brand.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: brand.text, backgroundColor: "#fff", flex: 1 },
  cancelText: { fontSize: 13, color: brand.muted, fontWeight: "600" },
  linkButton: { marginTop: 8 },
  linkButtonText: { fontSize: 13, color: brand.primary, fontWeight: "600", textDecorationLine: "underline" },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: brand.dark, marginTop: 6 },
  empty: { fontSize: 13, color: brand.muted },
  orderHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderNo: { fontSize: 14, fontWeight: "700", color: brand.text },
  orderStatus: { fontSize: 12, color: brand.muted, marginTop: 2 },
  orderTotal: { fontSize: 15, fontWeight: "700", color: brand.dark },
  orderLines: { marginTop: 10, borderTopWidth: 1, borderTopColor: brand.border, paddingTop: 10, gap: 6 },
  lineRow: { flexDirection: "row", justifyContent: "space-between" },
  lineLabel: { fontSize: 13, color: brand.text },
  lineCost: { fontSize: 13, fontWeight: "600", color: brand.text },
  signOut: { borderWidth: 1, borderColor: brand.primary, borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 8 },
  signOutText: { color: brand.primary, fontWeight: "600", fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: "#fff", borderRadius: 16, padding: 20, width: "100%", gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: "700", color: brand.dark, textAlign: "center", marginBottom: 4 },
  modalCancel: { alignItems: "center", paddingVertical: 8 },
});
