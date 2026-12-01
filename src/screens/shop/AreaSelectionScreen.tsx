import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";

type Props = NativeStackScreenProps<ShopStackParamList, "AreaSelection">;

// KNOWN GAP vs the web app: AreaSelectionPage.tsx shows a Kitchen Info modal
// (appliances / gas type / fridge details, saved via api.projects.saveKitchenDetails)
// before entering the kitchen flow, and RoomSelectionPage shows a matching summary
// card. That's a self-contained ~300-line feature, intentionally deferred rather
// than rushed — both areas route through to Room Selection the same way for now;
// kitchen just doesn't collect those extra details yet.
const AREAS = [
  { id: "wardrobe" as const, label: "JIA Wardrobe | Origin Daily Series" },
  { id: "kitchen" as const, label: "Kitchen" },
];

export default function AreaSelectionScreen({ navigation }: Props) {
  const { setSelectedArea } = useShop();

  function select(id: "wardrobe" | "kitchen") {
    setSelectedArea(id);
    navigation.navigate("RoomSelection");
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.breadcrumb}>New Project &gt; Area</Text>
      <Text style={styles.title}>Select an area</Text>
      <View style={styles.grid}>
        {AREAS.map(({ id, label }) => (
          <Pressable key={id} style={styles.card} onPress={() => select(id)}>
            <View style={styles.imagePlaceholder} />
            <Text style={styles.cardLabel}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff", padding: 20 },
  breadcrumb: { fontSize: 12, color: "#9CA3AF", marginBottom: 10 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark, marginBottom: 20 },
  grid: { gap: 16 },
  card: { borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 16, overflow: "hidden" },
  imagePlaceholder: { width: "100%", height: 160, backgroundColor: "#F3F1EC" },
  cardLabel: { fontSize: 14, fontWeight: "600", color: brand.text, padding: 14 },
});
