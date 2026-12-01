import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { brand } from "../../lib/theme";
import type { ShopStackParamList } from "../../navigation.shop";
import { PrimaryButton } from "../../components/shop/ui";

type Props = NativeStackScreenProps<ShopStackParamList, "PaymentSuccess">;

// Mirrors the web app's PaymentSuccessPage: no query params read, no verification
// call made — HitPay's webhook confirms the order server-side, invisible here.
export default function PaymentSuccessScreen({ navigation }: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Payment Successful!</Text>
      <Text style={styles.subtitle}>Your order has been placed. We'll be in touch to confirm installation.</Text>
      <View style={styles.button}>
        <PrimaryButton label="Take me to Home" onPress={() => navigation.reset({ index: 0, routes: [{ name: "ShopHome" }] })} />
      </View>
      <Pressable onPress={() => navigation.reset({ index: 0, routes: [{ name: "ShopHome" }, { name: "Profile" }] })}>
        <Text style={styles.link}>View My Orders</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.cream, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark },
  subtitle: { fontSize: 14, color: brand.muted, textAlign: "center", marginBottom: 16 },
  button: { width: "100%" },
  link: { fontSize: 14, color: brand.primary, fontWeight: "600", textDecorationLine: "underline", marginTop: 16 },
});
