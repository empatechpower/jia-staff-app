import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";
import { PrimaryButton } from "../../components/shop/ui";

type Props = NativeStackScreenProps<ShopStackParamList, "Cart">;
type CartItem = { _id: string; cost?: number; room: string; type?: string; kitchenItem?: string; remarks?: string };
type Room = { _id: string; name: string };

// Ported from the web app's ShoppingCartPage (src/components/pages/TransactionalPages.tsx),
// simplified deliberately:
//  - Grouped by the cart item's own `room` field (set at add-to-cart time) rather than
//    cross-referencing each room's `items` array — same underlying data, simpler code.
//  - Product labels are generic ("Wardrobe item" / "Kitchen item") instead of resolving
//    the exact Type code. The web page's full resolution pipeline (laminate colors, handle
//    designs, series/type/product lookups, and a bespoke kitchen-type-by-id workaround
//    because add_kitchen_item_to_cart never stores a `type` field) is substantial and
//    untestable here without a device. Showing the real product code per cart line is a
//    reasonable Phase 4 follow-up, not done in this pass — flagged, not silently dropped.
//  - The per-item delete here actually persists (calls api.shop.cart.remove). The web app's
//    per-item trash icon only updates its local state mirror and never calls a delete API —
//    that looked like a bug there, not a behavior worth reproducing.
//  - Total = sum of each item's server-side `cost` field, matching the web app. That field
//    is `prices.original` (pre-discount) at add time, not the discounted price shown during
//    configuration — this is what the web app actually bills via HitPay, so it's preserved
//    here rather than "fixed" to the discounted figure, to match what checkout will charge.
export default function CartScreen({ navigation }: Props) {
  const { propertyInfo } = useShop();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<CartItem[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [busy, setBusy] = useState(false);

  const projectId = propertyInfo?.projectId ?? "";

  const load = useCallback(() => {
    if (!projectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([api.shop.cart.list(projectId), api.shop.rooms.listByProject(projectId)])
      .then(([cartRes, roomsRes]: any[]) => {
        setItems(cartRes?.response?.results ?? []);
        setRooms(roomsRes?.response?.results ?? []);
      })
      .catch(() => {
        setItems([]);
        setRooms([]);
      })
      .finally(() => setLoading(false));
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const total = items.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);

  const grouped = rooms
    .map((room) => ({ room, roomItems: items.filter((i) => i.room === room._id) }))
    .filter((g) => g.roomItems.length > 0);

  async function deleteItem(itemId: string) {
    if (busy) return;
    setBusy(true);
    setItems((prev) => prev.filter((i) => i._id !== itemId));
    try {
      await api.shop.cart.remove(itemId);
    } catch {
      load();
    } finally {
      setBusy(false);
    }
  }

  async function deleteRoom(roomId: string, roomItems: CartItem[]) {
    if (busy) return;
    setBusy(true);
    setItems((prev) => prev.filter((i) => i.room !== roomId));
    try {
      await Promise.all(roomItems.map((i) => api.shop.cart.remove(i._id)));
      await api.shop.rooms.delete(roomId);
    } catch {
      load();
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={brand.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Your Cart</Text>

        {grouped.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Your cart is empty.</Text>
          </View>
        )}

        {grouped.map(({ room, roomItems }) => (
          <View key={room._id} style={styles.roomCard}>
            <View style={styles.roomHeader}>
              <Text style={styles.roomName}>{room.name}</Text>
              <Pressable onPress={() => deleteRoom(room._id, roomItems)}>
                <Text style={styles.removeRoom}>Remove room</Text>
              </Pressable>
            </View>
            {roomItems.map((item) => (
              <View key={item._id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemLabel}>{item.type || item.kitchenItem ? (item.type ? "Wardrobe item" : "Kitchen item") : "Item"}</Text>
                  {!!item.remarks && <Text style={styles.itemRemarks} numberOfLines={1}>{item.remarks}</Text>}
                </View>
                <Text style={styles.itemCost}>${(Number(item.cost) || 0).toFixed(2)}</Text>
                <Pressable onPress={() => deleteItem(item._id)} style={styles.deleteBtn}>
                  <Text style={styles.deleteText}>Remove</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ))}

        <Pressable style={styles.addMore} onPress={() => navigation.navigate("RoomSelection")}>
          <Text style={styles.addMoreText}>+ Add another product</Text>
        </Pressable>
      </ScrollView>

      {grouped.length > 0 && (
        <View style={styles.footer}>
          <View style={styles.footerPrice}>
            <Text style={styles.footerLabel}>Total</Text>
            <Text style={styles.footerTotal}>${total.toFixed(2)}</Text>
          </View>
          <View style={styles.footerButton}>
            <PrimaryButton label="Proceed to checkout" onPress={() => navigation.navigate("Checkout")} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  screen: { flex: 1, backgroundColor: brand.cream },
  scrollContent: { padding: 20, paddingBottom: 24 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark, marginBottom: 16 },
  empty: { alignItems: "center", marginTop: 40 },
  emptyText: { color: brand.muted, fontSize: 14 },
  roomCard: { backgroundColor: "#fff", borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: brand.border },
  roomHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  roomName: { fontSize: 15, fontWeight: "700", color: brand.dark },
  removeRoom: { fontSize: 11, color: brand.danger, fontWeight: "600" },
  itemRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: brand.border, gap: 8 },
  itemInfo: { flex: 1 },
  itemLabel: { fontSize: 13, fontWeight: "600", color: brand.text },
  itemRemarks: { fontSize: 11, color: brand.muted, marginTop: 1 },
  itemCost: { fontSize: 13, fontWeight: "700", color: brand.text },
  deleteBtn: { paddingHorizontal: 4 },
  deleteText: { fontSize: 11, color: brand.muted, fontWeight: "600" },
  addMore: { borderWidth: 1, borderColor: "#D1D5DB", borderStyle: "dashed", borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  addMoreText: { fontSize: 14, fontWeight: "600", color: brand.muted },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  footerPrice: { flex: 1 },
  footerLabel: { fontSize: 11, color: brand.muted },
  footerTotal: { fontSize: 18, fontWeight: "700", color: brand.dark },
  footerButton: { width: 180 },
});
