import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { chooseFile, takePhoto } from "../../lib/pickFile";
import { uploadToCloudinary, validateFile, type PickedFile } from "../../lib/upload";
import {
  deriveStatus,
  formatDateTime,
  isUrgent,
  mapPaymentRecords,
  money,
  STATUS_LABEL,
  type PaymentRecordEntry,
  type PaymentRequest,
} from "../../lib/payments";
import { colors, roleAccent } from "../../lib/theme";
import { Card, PrimaryButton, SecondaryButton } from "../../components/ui";
import type { AccountsStackParamList } from "../../navigation.accounts";

type Props = NativeStackScreenProps<AccountsStackParamList, "AccountsProcess">;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function DetailField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View style={styles.detailField}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || "—"}</Text>
    </View>
  );
}

export default function AccountsProcessScreen({ route }: Props) {
  const { request } = route.params;
  const [req, setReq] = useState<PaymentRequest>(request);

  const [records, setRecords] = useState<PaymentRecordEntry[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(true);

  const [amount, setAmount] = useState(String(request.balance));
  const [paymentDate, setPaymentDate] = useState(today());
  const [paidFrom, setPaidFrom] = useState("");
  const [reference, setReference] = useState("");
  const [slip, setSlip] = useState<PickedFile | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordError, setRecordError] = useState("");
  const [recordSuccess, setRecordSuccess] = useState("");

  const [xero, setXero] = useState(request.xeroEntered);
  const [xeroSaving, setXeroSaving] = useState(false);

  const [estDate, setEstDate] = useState(request.estPaymentDate);
  const [estSaving, setEstSaving] = useState(false);

  function loadRecords() {
    setRecordsLoading(true);
    api.payments
      .listRecords(request.id)
      .then((res: any) => setRecords(mapPaymentRecords(res?.response?.results ?? [])))
      .catch(() => setRecords([]))
      .finally(() => setRecordsLoading(false));
  }
  useEffect(loadRecords, [request.id]);

  const amt = Number(amount);
  const amountValid = amt > 0;
  const withinBalance = amt <= req.balance + 0.005;
  const dateValid = paymentDate !== "";
  const paidFromValid = paidFrom.trim() !== "";
  const slipValid = slip !== null;
  const canRecord = amountValid && withinBalance && dateValid && paidFromValid && slipValid;

  async function recordPayment() {
    if (!canRecord || recording) return;
    setRecording(true);
    setRecordError("");
    setRecordSuccess("");
    try {
      let slipUrl = "";
      if (slip) {
        const bad = validateFile(slip);
        if (bad) throw new Error(bad);
        slipUrl = await uploadToCloudinary(slip);
      }
      await api.payments.recordPayment({
        request_id: request.id,
        amount: amt,
        payment_date: paymentDate,
        paid_from: paidFrom.trim(),
        reference: reference.trim(),
        slip_url: slipUrl,
      });
      const paidAmount = req.paidAmount + amt;
      const balance = Math.max(0, req.amount - paidAmount);
      setReq((r) => ({ ...r, paidAmount, balance, status: deriveStatus(r.amount, paidAmount, r.invoiceUrl) }));
      setAmount(String(Math.max(0, req.amount - paidAmount)));
      setPaidFrom("");
      setReference("");
      setSlip(null);
      setRecordSuccess(`Recorded ${money(amt, req.currency)} on ${paymentDate}.`);
      loadRecords();
    } catch (e: any) {
      setRecordError(e?.message || "Could not record this payment. Please try again.");
    } finally {
      setRecording(false);
    }
  }

  async function toggleXero(entered: boolean) {
    setXero(entered);
    setXeroSaving(true);
    try {
      await api.payments.setXeroEntered(request.id, entered);
      setReq((r) => ({ ...r, xeroEntered: entered }));
    } catch {
      setXero(!entered);
    } finally {
      setXeroSaving(false);
    }
  }

  async function saveEstDate() {
    if (!estDate || estSaving) return;
    setEstSaving(true);
    try {
      await api.payments.setEstPaymentDate(request.id, estDate);
      setReq((r) => ({ ...r, estPaymentDate: estDate }));
    } finally {
      setEstSaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View>
        <Text style={styles.title}>{req.supplier}</Text>
        <Text style={styles.muted}>{req.projects.map((p) => `${p.projectName}${p.quotationNo ? ` · ${p.quotationNo}` : ""}`).join(" | ") || "—"}</Text>
      </View>

      <Card>
        <View style={styles.detailGrid}>
          <DetailField label="Status" value={STATUS_LABEL[req.status]} />
          <DetailField label="Payment priority" value={isUrgent(req) ? "Urgent" : "Normal"} />
          <DetailField label="Amount including GST" value={money(req.amount, req.currency)} />
          <DetailField label="Work Type" value={req.workType} />
          <DetailField label="Payment Type" value={req.paymentType} />
          <DetailField label="Document date" value={req.documentDate} />
          <DetailField label="Invoice uploaded" value={formatDateTime(req.invoiceUploadedAt)} />
          <DetailField label="Document type" value={req.documentType} />
          <DetailField label="PIC" value={req.pic} />
          <DetailField label="Requested by" value={req.requestedBy} />
          <DetailField label="Payment terms" value={req.paymentTerms} />
          <DetailField label="Invoice number" value={req.invoiceNumber} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Scope of Work</Text>
        <Text style={styles.bodyText}>{req.scope || "—"}</Text>
      </Card>

      {!!req.invoiceUrl && <SecondaryButton label="Download invoice" onPress={() => Linking.openURL(req.invoiceUrl)} color={roleAccent.accounts} />}

      <Card>
        <Text style={styles.sectionTitle}>Payment summary</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryTile}>
            <Text style={styles.detailLabel}>Requested total</Text>
            <Text style={styles.detailValue}>{money(req.amount, req.currency)}</Text>
          </View>
          <View style={styles.summaryTile}>
            <Text style={styles.detailLabel}>Paid so far</Text>
            <Text style={styles.detailValue}>{money(req.paidAmount, req.currency)}</Text>
          </View>
          <View style={styles.summaryTile}>
            <Text style={styles.detailLabel}>Balance</Text>
            <Text style={styles.detailValue}>{money(req.balance, req.currency)}</Text>
          </View>
        </View>
      </Card>

      {req.balance > 0 && (
        <Card>
          <Text style={styles.sectionTitle}>Estimated payment date</Text>
          <Text style={styles.muted}>Change it if the payment plan changes.</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="YYYY-MM-DD" value={estDate} onChangeText={setEstDate} />
            <SecondaryButton label={estSaving ? "Saving…" : "Save date"} onPress={saveEstDate} color={roleAccent.accounts} />
          </View>
        </Card>
      )}

      {!!recordSuccess && (
        <Text style={styles.successBanner}>{recordSuccess}</Text>
      )}

      {req.balance > 0 ? (
        <Card>
          <Text style={styles.sectionTitle}>Make a payment</Text>
          <Text style={styles.fieldLabel}>Amount Paid ({req.currency})</Text>
          <TextInput style={styles.input} keyboardType="numeric" value={amount} onChangeText={setAmount} />
          <Text style={styles.fieldLabel}>Date Paid</Text>
          <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={paymentDate} onChangeText={setPaymentDate} />
          <Text style={styles.fieldLabel}>Paid From *</Text>
          <TextInput style={styles.input} placeholder="Bank / account" value={paidFrom} onChangeText={setPaidFrom} />
          <Text style={styles.fieldLabel}>Reference</Text>
          <TextInput style={styles.input} placeholder="Transaction reference" value={reference} onChangeText={setReference} />

          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Take Photo" onPress={async () => setSlip(await takePhoto())} color={roleAccent.accounts} />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Choose File" onPress={async () => setSlip(await chooseFile())} color={roleAccent.accounts} />
            </View>
          </View>
          <Text style={styles.muted}>{slip ? `✓ ${slip.name}` : "Attach payment slip *"}</Text>

          {!canRecord && (
            <Text style={styles.errorText}>
              {amount === ""
                ? "Enter an amount."
                : !amountValid
                  ? "Enter an amount greater than 0."
                  : !withinBalance
                    ? "Amount cannot exceed the balance."
                    : !dateValid
                      ? "Select a payment date."
                      : !paidFromValid
                        ? "Enter where the payment was paid from."
                        : "Attach the payment slip."}
            </Text>
          )}
          {!!recordError && <Text style={styles.errorText}>{recordError}</Text>}

          <PrimaryButton label={recording ? "Recording…" : "Record payment"} busy={recording} onPress={recordPayment} color={roleAccent.accounts} />
        </Card>
      ) : (
        <Text style={styles.successBanner}>This request is fully paid.</Text>
      )}

      <Card>
        <Text style={styles.sectionTitle}>Payment history</Text>
        {recordsLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : records.length === 0 ? (
          <Text style={styles.muted}>No payments recorded yet.</Text>
        ) : (
          records.map((rec) => (
            <View key={rec.id} style={styles.recordRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.recordAmount}>
                  {money(rec.amount, req.currency)} <Text style={styles.muted}>· {rec.paymentDate || "—"}</Text>
                </Text>
                <Text style={styles.muted} numberOfLines={1}>{[rec.paidFrom, rec.reference].filter(Boolean).join(" · ") || "—"}</Text>
              </View>
              {!!rec.slipUrl && <SecondaryButton label="Slip" onPress={() => Linking.openURL(rec.slipUrl)} color={roleAccent.accounts} />}
            </View>
          ))
        )}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Finance actions</Text>
        <View style={styles.switchRow}>
          <Switch value={xero} onValueChange={toggleXero} disabled={xeroSaving} />
          <Text style={styles.fieldLabel}>Recorded in Xero</Text>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 17, fontWeight: "700", color: colors.text },
  muted: { fontSize: 12, color: colors.muted },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  bodyText: { fontSize: 13, color: colors.text },
  detailGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  detailField: { flexBasis: "47%", gap: 2 },
  detailLabel: { fontSize: 10, color: colors.muted },
  detailValue: { fontSize: 13, fontWeight: "600", color: colors.text },
  summaryGrid: { flexDirection: "row", gap: 10 },
  summaryTile: { flex: 1, backgroundColor: colors.bg, borderRadius: 10, padding: 10, gap: 2 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.text, marginTop: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: colors.text },
  successBanner: { fontSize: 13, color: "#047857", backgroundColor: "#ecfdf5", borderWidth: 1, borderColor: "#a7f3d0", borderRadius: 10, padding: 10 },
  errorText: { fontSize: 12, color: colors.danger },
  recordRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10 },
  recordAmount: { fontSize: 13, fontWeight: "600", color: colors.text },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
});
