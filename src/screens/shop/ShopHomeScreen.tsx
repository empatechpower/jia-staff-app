import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../../lib/auth";
import { brand } from "../../lib/theme";
import { PrimaryButton } from "../../components/shop/ui";
import type { ShopStackParamList } from "../../navigation.shop";

type Props = NativeStackScreenProps<ShopStackParamList, "ShopHome">;

export default function ShopHomeScreen({ navigation }: Props) {
  const { email, signOut } = useAuth();

  return (
    <View style={styles.screen}>
      <Text style={styles.brand}>JIA Ideas</Text>
      <Text style={styles.greeting}>Welcome, {email}</Text>
      <View style={styles.cta}>
        <PrimaryButton label="Start a project" onPress={() => navigation.navigate("PropertyDetails")} />
      </View>
      <Pressable style={styles.viewCart} onPress={() => navigation.navigate("Cart")}>
        <Text style={styles.viewCartText}>View cart</Text>
      </Pressable>
      <Pressable style={styles.viewCart} onPress={() => navigation.navigate("Profile")}>
        <Text style={styles.viewCartText}>My profile &amp; orders</Text>
      </Pressable>
      <Pressable style={styles.signOut} onPress={signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.cream, alignItems: "center", justifyContent: "center", padding: 20, gap: 8 },
  brand: { fontSize: 24, fontWeight: "700", color: brand.dark },
  greeting: { fontSize: 15, color: brand.text, marginBottom: 16 },
  cta: { width: "100%", marginBottom: 12 },
  viewCart: { paddingHorizontal: 20, paddingVertical: 10, marginBottom: 8 },
  viewCartText: { color: brand.dark, fontWeight: "600", fontSize: 14, textDecorationLine: "underline" },
  signOut: { borderWidth: 1, borderColor: brand.primary, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  signOutText: { color: brand.primary, fontWeight: "600", fontSize: 14 },
});
