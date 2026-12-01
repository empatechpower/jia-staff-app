import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";

type Props = NativeStackScreenProps<ShopStackParamList, "RoomSelection">;
type Room = { _id: string; name: string; items?: unknown[] };

// Same duplicate-name fixer as the web app's RoomSelectionPage — Bubble can
// occasionally create two rooms with the same name under load; this renumbers
// the duplicate and pushes the fix back via api.shop.rooms.rename.
async function fixDuplicateRooms(rooms: Room[]): Promise<Room[]> {
  const usedNumbers = new Set<number>();
  for (const room of rooms) {
    const match = (room.name ?? "").match(/\d+/);
    if (match) usedNumbers.add(Number(match[0]));
  }
  const seen = new Set<string>();
  const needsRename: { id: string; newName: string }[] = [];
  const updated = rooms.map((room) => {
    const key = (room.name ?? "").toLowerCase().trim();
    if (seen.has(key)) {
      let n = 1;
      while (usedNumbers.has(n)) n++;
      const newName = `Room ${n}`;
      usedNumbers.add(n);
      needsRename.push({ id: room._id, newName });
      return { ...room, name: newName };
    }
    seen.add(key);
    return room;
  });
  if (needsRename.length) {
    await Promise.all(needsRename.map(({ id, newName }) => api.shop.rooms.rename(id, newName).catch(() => {})));
  }
  return updated;
}

export default function RoomSelectionScreen({ navigation }: Props) {
  const { propertyInfo, numberOfRooms, selectedArea, setSelectedRoom } = useShop();
  const area = selectedArea ?? "wardrobe";
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [editValue, setEditValue] = useState("");

  useEffect(() => {
    const projectId = propertyInfo?.projectId;
    if (!projectId || !numberOfRooms) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res: any = await api.shop.rooms.listByProject(projectId);
        const existing: Room[] = res?.response?.results ?? [];
        const missing = numberOfRooms - existing.length;
        let finalRooms = existing;
        if (missing > 0) {
          await Promise.all(
            Array.from({ length: missing }).map(() => api.shop.rooms.create({ project: projectId, area })),
          );
          const updated: any = await api.shop.rooms.listByProject(projectId);
          finalRooms = updated?.response?.results ?? [];
        }
        if (!active) return;
        setRooms(await fixDuplicateRooms(finalRooms));
      } catch {
        // leave rooms empty; the empty state below still lets the user add one manually
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [propertyInfo?.projectId, numberOfRooms]);

  function selectRoom(room: Room) {
    setSelectedRoom(room._id, room.name);
    navigation.navigate("SeriesSelection");
  }

  async function addRoom() {
    if (adding || !propertyInfo?.projectId) return;
    setAdding(true);
    try {
      await api.shop.rooms.create({ project: propertyInfo.projectId, area });
      const updated: any = await api.shop.rooms.listByProject(propertyInfo.projectId);
      setRooms(await fixDuplicateRooms(updated?.response?.results ?? []));
    } catch {
      // leave the list as-is; the user can retry
    } finally {
      setAdding(false);
    }
  }

  async function saveRename(roomId: string) {
    const trimmed = editValue.trim();
    setEditingId("");
    if (!trimmed) return;
    const duplicate = rooms.some((r) => r._id !== roomId && r.name.toLowerCase() === trimmed.toLowerCase());
    if (duplicate) return;
    setRooms((prev) => prev.map((r) => (r._id === roomId ? { ...r, name: trimmed } : r)));
    api.shop.rooms.rename(roomId, trimmed).catch(() => {});
  }

  async function deleteRoom(roomId: string) {
    setRooms((prev) => prev.filter((r) => r._id !== roomId));
    api.shop.rooms.delete(roomId).catch(() => {});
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
      <Text style={styles.breadcrumb}>New Project &gt; Room</Text>
      <Text style={styles.title}>Select a room for your cabinetry</Text>

      {rooms.map((room) => (
        <View key={room._id} style={styles.roomRow}>
          {editingId === room._id ? (
            <TextInput
              style={styles.renameInput}
              value={editValue}
              onChangeText={setEditValue}
              autoFocus
              onBlur={() => saveRename(room._id)}
              onSubmitEditing={() => saveRename(room._id)}
            />
          ) : (
            <Pressable style={styles.roomInfo} onPress={() => selectRoom(room)}>
              <Text style={styles.roomName}>{room.name}</Text>
              {!!room.items?.length && <Text style={styles.roomMeta}>{room.items.length} product{room.items.length === 1 ? "" : "s"} added</Text>}
            </Pressable>
          )}
          <View style={styles.roomActions}>
            <Pressable
              onPress={() => {
                setEditingId(room._id);
                setEditValue(room.name);
              }}
              style={styles.actionBtn}
            >
              <Text style={styles.actionText}>Rename</Text>
            </Pressable>
            <Pressable onPress={() => deleteRoom(room._id)} style={styles.actionBtn}>
              <Text style={[styles.actionText, { color: brand.danger }]}>Delete</Text>
            </Pressable>
          </View>
        </View>
      ))}

      {rooms.length === 0 && <Text style={styles.empty}>No rooms yet. Add one to get started.</Text>}

      <Pressable style={styles.addRoom} onPress={addRoom} disabled={adding}>
        <Text style={styles.addRoomText}>{adding ? "Adding…" : "+ Add Room"}</Text>
      </Pressable>

      <Pressable style={styles.viewCart} onPress={() => navigation.navigate("Cart")}>
        <Text style={styles.viewCartText}>View cart &amp; checkout</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  screen: { flex: 1, backgroundColor: "#fff", padding: 20 },
  breadcrumb: { fontSize: 12, color: "#9CA3AF", marginBottom: 10 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark, marginBottom: 20 },
  roomRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: brand.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10, gap: 10 },
  roomInfo: { flex: 1 },
  roomName: { fontSize: 14, fontWeight: "600", color: brand.text },
  roomMeta: { fontSize: 11, color: brand.primary, marginTop: 2 },
  renameInput: { flex: 1, borderBottomWidth: 1, borderColor: brand.text, fontSize: 14, fontWeight: "600", color: brand.text, paddingVertical: 2 },
  roomActions: { flexDirection: "row", gap: 10 },
  actionBtn: { paddingHorizontal: 4, paddingVertical: 4 },
  actionText: { fontSize: 12, color: brand.muted, fontWeight: "600" },
  empty: { textAlign: "center", color: brand.muted, fontSize: 14, marginTop: 24, marginBottom: 12 },
  addRoom: { borderWidth: 1, borderColor: "#D1D5DB", borderStyle: "dashed", borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 6 },
  addRoomText: { fontSize: 14, fontWeight: "600", color: brand.muted },
  viewCart: { alignItems: "center", paddingVertical: 14, marginTop: 4 },
  viewCartText: { fontSize: 14, fontWeight: "600", color: brand.dark, textDecorationLine: "underline" },
});
