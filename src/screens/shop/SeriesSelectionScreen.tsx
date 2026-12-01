import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";

type Props = NativeStackScreenProps<ShopStackParamList, "SeriesSelection">;
type SeriesRow = { _id: string; name: string; photo?: string };

export default function SeriesSelectionScreen({ navigation }: Props) {
  const { selectedArea, setSelectedSeries } = useShop();
  const [series, setSeries] = useState<SeriesRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = selectedArea === "kitchen" ? api.shop.series.getKitchenCategory() : api.shop.series.getCategory();
    fetch
      .then((res: any) => setSeries(res?.response?.results ?? []))
      .catch(() => setSeries([]))
      .finally(() => setLoading(false));
  }, [selectedArea]);

  function select(row: SeriesRow) {
    setSelectedSeries(row._id, row.name);
    navigation.navigate("ProductSelection");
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
      <Text style={styles.breadcrumb}>New Project &gt; {selectedArea} &gt; Series</Text>
      <Text style={styles.title}>Select from our series of cabinetries</Text>
      <View style={styles.grid}>
        {series.map((row) => (
          <Pressable key={row._id} style={styles.card} onPress={() => select(row)}>
            {row.photo ? (
              <Image source={{ uri: `https:${row.photo}` }} style={styles.image} resizeMode="contain" />
            ) : (
              <View style={styles.imagePlaceholder} />
            )}
            <Text style={styles.cardLabel} numberOfLines={2}>{row.name}</Text>
          </Pressable>
        ))}
      </View>
      {series.length === 0 && <Text style={styles.empty}>No series available yet.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  screen: { flex: 1, backgroundColor: "#fff", padding: 20 },
  breadcrumb: { fontSize: 12, color: "#9CA3AF", marginBottom: 10, textTransform: "capitalize" },
  title: { fontSize: 20, fontWeight: "700", color: brand.dark, marginBottom: 20 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "47%", borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 12, overflow: "hidden" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: "#F3F1EC" },
  imagePlaceholder: { width: "100%", aspectRatio: 1, backgroundColor: "#F3F1EC" },
  cardLabel: { fontSize: 13, fontWeight: "500", color: brand.text, padding: 10 },
  empty: { textAlign: "center", color: brand.muted, fontSize: 14, marginTop: 24 },
});
