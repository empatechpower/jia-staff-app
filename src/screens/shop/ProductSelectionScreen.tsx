import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";

type Props = NativeStackScreenProps<ShopStackParamList, "ProductSelection">;
type ProductRow = { _id: string; code: string; photoLightSmall?: string; sketchSmall?: string; sketchBig?: string };

export default function ProductSelectionScreen({ navigation }: Props) {
  const { selectedArea, selectedSeriesId, selectedSeriesName, setSelectedProduct } = useShop();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = selectedArea === "kitchen" ? api.shop.series.getKitchenType(selectedSeriesId) : api.shop.series.getType(selectedSeriesId);
    fetch
      .then((res: any) => setProducts(res?.response?.results ?? []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [selectedArea, selectedSeriesId]);

  function select(row: ProductRow) {
    setSelectedProduct(row._id, row.code);
    navigation.navigate("ProductDetails", { productId: row._id, productCode: row.code });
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
      <Text style={styles.breadcrumb}>New Project &gt; {selectedArea} &gt; {selectedSeriesName}</Text>
      <Text style={styles.title}>Select a Product</Text>
      {products.length === 0 ? (
        <Text style={styles.empty}>No products available for this series yet.</Text>
      ) : (
        <View style={styles.grid}>
          {products.map((row) => {
            const sketchSrc = selectedArea === "kitchen" ? row.sketchBig : row.sketchSmall;
            return (
              <Pressable key={row._id} style={styles.card} onPress={() => select(row)}>
                <View style={styles.imageRow}>
                  {row.photoLightSmall && (
                    <Image source={{ uri: `https:${row.photoLightSmall}` }} style={styles.image} resizeMode="contain" />
                  )}
                  {sketchSrc && <Image source={{ uri: `https:${sketchSrc}` }} style={styles.image} resizeMode="contain" />}
                  {!row.photoLightSmall && !sketchSrc && <View style={styles.imagePlaceholder} />}
                </View>
                <Text style={styles.cardLabel}>Type {row.code}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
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
  imageRow: { flexDirection: "row", aspectRatio: 1, backgroundColor: "#fff" },
  image: { flex: 1, height: "100%" },
  imagePlaceholder: { flex: 1, height: "100%", backgroundColor: "#F3F1EC" },
  cardLabel: { fontSize: 13, fontWeight: "500", color: brand.text, padding: 10, borderTopWidth: 1, borderTopColor: "#E5E7EB" },
  empty: { textAlign: "center", color: brand.muted, fontSize: 14, marginTop: 24 },
});
