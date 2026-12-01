import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useAuth } from "../../lib/auth";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";
import { Card, Checkbox, ErrorText, FieldLabel, PrimaryButton, RadioPill } from "../../components/shop/ui";

type Props = NativeStackScreenProps<ShopStackParamList, "Checkout">;

type FormState = {
  fullName: string;
  phone: string;
  installationDate: string;
  siteVisitAcknowledged: boolean;
  deliverySameAsProperty: boolean;
  deliveryPostalCode: string;
  deliveryUnit: string;
  keyDate: string;
  paymentMethod: "card" | "paynow";
  agreedToTerms: boolean;
};

const EMAIL_RE = /\S+@\S+\.\S+/;

// Ported from the web app's CheckoutPage (src/components/pages/TransactionalPages.tsx).
// Deliberate differences, all from real platform constraints rather than guesses:
//  - HitPay's hosted checkout opens via expo-web-browser's auth session instead of a
//    full-page window.location.href redirect (there's no such thing in React Native).
//    The redirect_url is a jiastaff:// deep link (app.json "scheme") instead of the
//    web app's `${origin}?page=paymentSuccess` — openAuthSessionAsync watches for
//    that scheme and resolves instead of relying on query-param page routing.
//  - If the browser session is cancelled/dismissed before HitPay redirects back, the
//    order that submit_checkout already created server-side is NOT resubmitted — the
//    "Pay now" button on retry reuses the existing orderId and only calls create_payment
//    again, rather than calling submit_checkout a second time and risking a duplicate
//    order record. The web app has no equivalent guard (a page reload there would also
//    risk a duplicate order); this is a safe improvement, not a behavior gap.
//  - Same as the web app: there is no payment verification/confirmation call anywhere —
//    HitPay's webhook confirms on the backend, invisible to this screen. The app trusts
//    the redirect alone, same as production today.
export default function CheckoutScreen({ navigation }: Props) {
  const { email } = useAuth();
  const { propertyInfo } = useShop();
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    fullName: "",
    phone: "",
    installationDate: "",
    siteVisitAcknowledged: false,
    deliverySameAsProperty: true,
    deliveryPostalCode: "",
    deliveryUnit: "",
    keyDate: propertyInfo?.keyDate ?? "",
    paymentMethod: "paynow",
    agreedToTerms: false,
  });

  const projectId = propertyInfo?.projectId ?? "";

  useEffect(() => {
    if (!projectId) {
      setLoading(false);
      return;
    }
    api.shop.cart
      .list(projectId)
      .then((res: any) => {
        const items = res?.response?.results ?? [];
        setTotal(items.reduce((sum: number, item: any) => sum + (Number(item.cost) || 0), 0));
      })
      .catch(() => setTotal(0))
      .finally(() => setLoading(false));
  }, [projectId]);

  function set<K extends keyof FormState>(key: K) {
    return (value: FormState[K]) => setForm((p) => ({ ...p, [key]: value }));
  }

  const isValid = useMemo(
    () =>
      form.fullName.trim().length > 2 &&
      EMAIL_RE.test(email) &&
      form.phone.trim().length >= 7 &&
      form.agreedToTerms &&
      form.siteVisitAcknowledged &&
      !!form.installationDate.trim() &&
      (form.deliverySameAsProperty || !!form.deliveryPostalCode.trim()),
    [form, email],
  );

  async function payNow() {
    if (submitting || !isValid || !propertyInfo) return;
    setSubmitting(true);
    setError(null);
    try {
      let currentOrderId = orderId;
      if (!currentOrderId) {
        const payload: Record<string, unknown> = {
          fullName: form.fullName,
          email,
          phone: form.phone,
          installationDate: form.installationDate,
          siteVisitAcknowledged: form.siteVisitAcknowledged,
          deliverySameAsProperty: form.deliverySameAsProperty,
          deliveryPostalCode: form.deliveryPostalCode,
          ownership: propertyInfo.ownership,
          homeZipCode: propertyInfo.zipCode,
          homeUnit: propertyInfo.unit,
          paymentMethod: form.paymentMethod,
          cost: total,
          ...(form.deliveryUnit.trim() ? { deliveryUnit: form.deliveryUnit } : {}),
          ...(form.keyDate.trim() ? { keyDate: form.keyDate } : {}),
        };
        const checkoutRes: any = await api.shop.projects.submitCheckout(propertyInfo.projectId, payload);
        currentOrderId = checkoutRes?.response?.results?._id ?? null;
        if (!currentOrderId) throw new Error("No order id returned from checkout");
        setOrderId(currentOrderId);
      }

      const redirectUrl = Linking.createURL("payment-success");
      const paymentRes: any = await api.shop.payment.createPayment(total, email, currentOrderId, redirectUrl, form.paymentMethod);
      const url = paymentRes?.response?.result;
      if (!url) throw new Error("No payment URL returned");

      const result = await WebBrowser.openAuthSessionAsync(url, redirectUrl);
      if (result.type === "success") {
        navigation.reset({ index: 0, routes: [{ name: "PaymentSuccess" }] });
      } else {
        setError("Payment wasn't completed. You can try again.");
      }
    } catch {
      setError("Failed to proceed to payment. Please try again.");
    } finally {
      setSubmitting(false);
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Checkout</Text>
      <Text style={styles.total}>Total: ${total.toFixed(2)}</Text>

      <Card style={styles.card}>
        <FieldLabel>Full name</FieldLabel>
        <TextInput style={styles.input} value={form.fullName} onChangeText={set("fullName")} placeholder="Your name" />

        <FieldLabel>Phone</FieldLabel>
        <TextInput style={styles.input} value={form.phone} onChangeText={set("phone")} placeholder="Phone number" keyboardType="phone-pad" />

        <FieldLabel>Installation date</FieldLabel>
        <TextInput
          style={styles.input}
          value={form.installationDate}
          onChangeText={set("installationDate")}
          placeholder="YYYY-MM-DD"
        />
        <Text style={styles.helper}>Must be at least 14 days from today.</Text>
      </Card>

      <Card style={styles.card}>
        <Checkbox
          label="I acknowledge a site visit may be required before installation."
          checked={form.siteVisitAcknowledged}
          onToggle={() => set("siteVisitAcknowledged")(!form.siteVisitAcknowledged)}
        />
        <Checkbox
          label="Delivery address is the same as my property address."
          checked={form.deliverySameAsProperty}
          onToggle={() => set("deliverySameAsProperty")(!form.deliverySameAsProperty)}
        />
        {!form.deliverySameAsProperty && (
          <View style={styles.indent}>
            <FieldLabel>Delivery postal code</FieldLabel>
            <TextInput style={styles.input} value={form.deliveryPostalCode} onChangeText={set("deliveryPostalCode")} placeholder="Postal code" keyboardType="number-pad" />
            <FieldLabel>Delivery unit (optional)</FieldLabel>
            <TextInput style={styles.input} value={form.deliveryUnit} onChangeText={set("deliveryUnit")} placeholder="#01-23" />
          </View>
        )}
      </Card>

      <Card style={styles.card}>
        <FieldLabel>Payment method</FieldLabel>
        <View style={styles.pillRow}>
          <RadioPill label="PayNow" selected={form.paymentMethod === "paynow"} onPress={() => set("paymentMethod")("paynow")} />
          <RadioPill label="Card" selected={form.paymentMethod === "card"} onPress={() => set("paymentMethod")("card")} />
        </View>
      </Card>

      <Card style={styles.card}>
        <Checkbox
          label="I agree to the Terms of Service and Privacy Policy."
          checked={form.agreedToTerms}
          onToggle={() => set("agreedToTerms")(!form.agreedToTerms)}
        />
      </Card>

      <ErrorText>{error ?? undefined}</ErrorText>
      <PrimaryButton label={`Pay $${total.toFixed(2)}`} disabled={!isValid} busy={submitting} onPress={payNow} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  screen: { flex: 1, backgroundColor: brand.cream },
  content: { padding: 20, paddingBottom: 40, gap: 14 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark },
  total: { fontSize: 15, color: brand.text, marginBottom: 4 },
  card: { marginBottom: 2 },
  input: {
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: brand.text,
    backgroundColor: "#fff",
  },
  helper: { fontSize: 11, color: brand.muted, marginTop: -4 },
  indent: { marginLeft: 4, marginTop: 4, gap: 8 },
  pillRow: { flexDirection: "row", gap: 8 },
});
