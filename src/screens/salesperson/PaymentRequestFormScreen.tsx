import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { chooseFile, takePhoto } from "../../lib/pickFile";
import { uploadToCloudinary, validateFile, type PickedFile } from "../../lib/upload";
import { CURRENCIES, DOCUMENT_TYPES, PAYMENT_TYPES, WORK_TYPES, mapPaymentRequests, money, type PaymentRequest } from "../../lib/payments";
import { brand, colors } from "../../lib/theme";
import { Card, Chip, Field, Label, PrimaryButton, SecondaryButton } from "../../components/ui";
import type { SalespersonStackParamList } from "../../navigation.salesperson";

type Props = NativeStackScreenProps<SalespersonStackParamList, "PaymentRequestForm">;

interface ProjectFormRow {
  projectName: string;
  quotationNo: string;
  amount: string;
}
function emptyRow(): ProjectFormRow {
  return { projectName: "", quotationNo: "", amount: "" };
}

export default function PaymentRequestFormScreen({ navigation, route }: Props) {
  const { userId, email } = useAuth();
  const editingId = route.params?.editingId;

  const [knownProjects, setKnownProjects] = useState<string[]>([]);
  const [knownSuppliers, setKnownSuppliers] = useState<string[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(!!editingId);

  const [documentType, setDocumentType] = useState<string>(DOCUMENT_TYPES[0]);
  const [supplier, setSupplier] = useState("");
  const [projectRows, setProjectRows] = useState<ProjectFormRow[]>([emptyRow()]);
  const [workType, setWorkType] = useState("");
  const [scope, setScope] = useState("");
  const [documentDate, setDocumentDate] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceFile, setInvoiceFile] = useState<PickedFile | null>(null);
  const [existingInvoiceUrl, setExistingInvoiceUrl] = useState("");
  const [currency, setCurrency] = useState<string>(CURRENCIES[0]);
  const [amount, setAmount] = useState("");
  const [paymentType, setPaymentType] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [estPaymentDate, setEstPaymentDate] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [pic, setPic] = useState(email.split("@")[0]);
  const [requestedBy, setRequestedBy] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    api.hr.getAllProjects().then((res: any) => setKnownProjects((res?.response?.results ?? []).map((p: any) => p.name).filter(Boolean))).catch(() => {});
    api.hr.getAllSuppliers().then((res: any) => {
      const rows = res?.response?.results ?? [];
      setKnownSuppliers(Array.from(new Set(rows.map((s: any) => s.name ?? "").filter(Boolean))) as string[]);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!editingId || !userId) return;
    api.payments
      .listMine(userId)
      .then((res: any) => {
        const mine = mapPaymentRequests(res?.response?.results ?? []);
        const r = mine.find((x) => x.id === editingId);
        if (!r) return;
        setDocumentType(r.documentType || DOCUMENT_TYPES[0]);
        setSupplier(r.supplier);
        setProjectRows(r.projects.length ? r.projects.map((p) => ({ projectName: p.projectName, quotationNo: p.quotationNo, amount: String(p.amount || "") })) : [emptyRow()]);
        setWorkType(r.workType);
        setScope(r.scope);
        setDocumentDate(r.documentDate);
        setInvoiceNumber(r.invoiceNumber);
        setExistingInvoiceUrl(r.invoiceUrl);
        setCurrency(r.currency || CURRENCIES[0]);
        setAmount(String(r.amount || ""));
        setPaymentType(r.paymentType);
        setPaymentTerms(r.paymentTerms);
        setEstPaymentDate(r.estPaymentDate);
        setUrgent(r.urgent);
        setPic(r.pic);
        setRequestedBy(r.requestedBy);
      })
      .finally(() => setLoadingExisting(false));
  }, [editingId, userId]);

  function updateRow(i: number, field: keyof ProjectFormRow, value: string) {
    setProjectRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
  }

  const amountNum = Number(amount);
  const multipleProjects = projectRows.length > 1;
  const hasAtLeastOneProject = projectRows.some((r) => r.projectName.trim());
  const allProjectsComplete = multipleProjects
    ? projectRows.every((r) => r.projectName.trim() && r.quotationNo.trim() && Number(r.amount) > 0)
    : projectRows.every((r) => r.projectName.trim() && r.quotationNo.trim());
  const projectAmountsSum = projectRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const amountsMatchTotal = !multipleProjects || Math.abs(projectAmountsSum - amountNum) < 0.01;

  const errors = {
    supplier: supplier.trim() ? "" : "Supplier is required.",
    invoiceNumber: invoiceNumber.trim() ? "" : "Invoice number is required.",
    amount: amountNum > 0 ? "" : "Enter the invoice amount including GST.",
    projects: !hasAtLeastOneProject
      ? "Add at least one project."
      : !allProjectsComplete
        ? "Every project row needs a project name and quotation number."
        : !amountsMatchTotal
          ? "Amounts must match the invoice total."
          : "",
    workType: workType ? "" : "Select a work type.",
    scope: scope.trim() ? "" : "Scope of work is required.",
    documentDate: documentDate ? "" : "Document date is required.",
    paymentType: paymentType ? "" : "Select a payment type.",
    paymentTerms: paymentTerms.trim() ? "" : "Payment terms are required.",
    estPaymentDate: estPaymentDate ? "" : "Estimated payment date is required.",
    pic: pic.trim() ? "" : "P.I.C. is required.",
    requestedBy: requestedBy.trim() ? "" : "Requested by is required.",
    invoice: invoiceFile || existingInvoiceUrl ? "" : "Attach the invoice or quotation.",
  };
  const valid = Object.values(errors).every((e) => !e);

  async function pickInvoice(picker: () => Promise<PickedFile | null>) {
    const f = await picker();
    if (!f) return;
    setInvoiceFile(f);
  }

  async function submit() {
    setAttempted(true);
    if (!valid || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      let invoiceUrl = existingInvoiceUrl;
      if (invoiceFile) {
        const bad = validateFile(invoiceFile);
        if (bad) throw new Error(bad);
        invoiceUrl = await uploadToCloudinary(invoiceFile);
      }
      const cleanProjects = projectRows
        .filter((r) => r.projectName.trim())
        .map((r) => ({ projectName: r.projectName.trim(), quotationNo: r.quotationNo.trim(), amount: multipleProjects ? Number(r.amount) || 0 : amountNum }));
      const payload = {
        document_type: documentType,
        supplier: supplier.trim(),
        projects_json: JSON.stringify(cleanProjects),
        work_type: workType,
        scope,
        document_date: documentDate,
        invoice_number: invoiceNumber,
        invoice_file: invoiceUrl,
        currency,
        amount: amountNum,
        payment_type: paymentType,
        payment_terms: paymentTerms,
        est_payment_date: estPaymentDate,
        urgent: urgent ? "yes" : "no",
        pic: pic.trim(),
        requested_by_name: requestedBy.trim(),
      };
      if (editingId) {
        await api.payments.update({ request_id: editingId, ...payload });
      } else {
        await api.payments.submit({ staff_id: userId, ...payload });
      }
      setSubmitted(true);
    } catch (e: any) {
      setError(e?.message || "Could not save the payment request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingExisting) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (submitted) {
    return (
      <View style={styles.center}>
        <Card style={{ alignItems: "center", gap: 10 }}>
          <Text style={styles.title}>{editingId ? "Request updated" : "Request submitted"}</Text>
          <Text style={styles.muted}>The Accounts Team can now see {editingId ? "the changes." : "and process it."}</Text>
          <SecondaryButton label="Back to Orders" onPress={() => navigation.popToTop()} />
        </Card>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Field error={attempted ? errors.supplier : ""}>
        <Label required>Document type</Label>
        <View style={styles.chipRow}>
          {DOCUMENT_TYPES.map((d) => (
            <Chip key={d} label={d} selected={documentType === d} onPress={() => setDocumentType(d)} color={brand.primary} />
          ))}
        </View>
      </Field>

      <Field error={attempted ? errors.supplier : ""}>
        <Label required>Supplier</Label>
        <TextInput style={styles.input} placeholder="e.g. Airple Construction Pte. Ltd." value={supplier} onChangeText={setSupplier} />
        {knownSuppliers.length > 0 && (
          <View style={styles.chipRow}>
            {knownSuppliers.slice(0, 8).map((s) => (
              <Chip key={s} label={s} selected={supplier === s} onPress={() => setSupplier(s)} color={brand.primary} />
            ))}
          </View>
        )}
      </Field>

      <Field error={attempted ? errors.invoiceNumber : ""}>
        <Label required>Invoice number</Label>
        <TextInput style={styles.input} placeholder="Document reference" value={invoiceNumber} onChangeText={setInvoiceNumber} />
      </Field>

      <Field error={attempted ? errors.documentDate : ""}>
        <Label required>Document date</Label>
        <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={documentDate} onChangeText={setDocumentDate} />
      </Field>

      <Field error={attempted ? errors.amount : ""}>
        <Label>Amount including GST</Label>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" placeholder="0.00" value={amount} onChangeText={setAmount} />
          <View style={styles.chipRow}>
            {CURRENCIES.map((c) => (
              <Chip key={c} label={c} selected={currency === c} onPress={() => setCurrency(c)} color={brand.primary} />
            ))}
          </View>
        </View>
      </Field>

      <Field error={attempted ? errors.paymentType : ""}>
        <Label required>Payment type</Label>
        <View style={styles.chipRow}>
          {PAYMENT_TYPES.map((p) => (
            <Chip key={p} label={p} selected={paymentType === p} onPress={() => setPaymentType(p)} color={brand.primary} />
          ))}
        </View>
      </Field>

      <Field error={attempted ? errors.projects : ""}>
        <Label required>Projects{multipleProjects ? " and amounts" : ""}</Label>
        {multipleProjects && <Text style={styles.hint}>Allocate the amount including GST to each project.</Text>}
        <View style={{ gap: 8 }}>
          {projectRows.map((row, i) => (
            <View key={i} style={{ gap: 6 }}>
              <TextInput style={styles.input} placeholder="Project / site" value={row.projectName} onChangeText={(v) => updateRow(i, "projectName", v)} />
              {knownProjects.length > 0 && (
                <View style={styles.chipRow}>
                  {knownProjects.slice(0, 8).map((p) => (
                    <Chip key={p} label={p} selected={row.projectName === p} onPress={() => updateRow(i, "projectName", p)} color={brand.primary} />
                  ))}
                </View>
              )}
              <TextInput style={styles.input} placeholder="Project Quotation No." value={row.quotationNo} onChangeText={(v) => updateRow(i, "quotationNo", v)} />
              {multipleProjects && (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" placeholder={`Amount (${currency})`} value={row.amount} onChangeText={(v) => updateRow(i, "amount", v)} />
                  <SecondaryButton label="Remove" onPress={() => setProjectRows((rows) => (rows.length <= 1 ? rows : rows.filter((_, idx) => idx !== i)))} />
                </View>
              )}
            </View>
          ))}
          {multipleProjects && hasAtLeastOneProject && (
            <Text style={[styles.hint, amountsMatchTotal && projectAmountsSum > 0 ? { color: "#047857", fontWeight: "600" } : null]}>
              Allocated {money(projectAmountsSum, currency)} / Invoice {money(amountNum || 0, currency)}
              {!amountsMatchTotal && " · Amounts must match"}
            </Text>
          )}
          <SecondaryButton label="+ Add project" onPress={() => setProjectRows((rows) => [...rows, emptyRow()])} />
        </View>
      </Field>

      <Field error={attempted ? errors.workType : ""}>
        <Label required>Work type</Label>
        <View style={styles.chipRow}>
          {WORK_TYPES.map((w) => (
            <Chip key={w} label={w} selected={workType === w} onPress={() => setWorkType(w)} color={brand.primary} />
          ))}
        </View>
      </Field>

      <Field error={attempted ? errors.scope : ""}>
        <Label required>Scope of work</Label>
        <TextInput style={[styles.input, { minHeight: 80 }]} multiline placeholder="Brief description of the work" value={scope} onChangeText={setScope} />
      </Field>

      <Field error={attempted ? errors.pic : ""}>
        <Label required>P.I.C.</Label>
        <TextInput style={styles.input} placeholder="Person in charge" value={pic} onChangeText={setPic} />
      </Field>

      <Field error={attempted ? errors.requestedBy : ""}>
        <Label required>Requested by</Label>
        <TextInput style={styles.input} placeholder="Who is requesting this payment" value={requestedBy} onChangeText={setRequestedBy} />
      </Field>

      <Field error={attempted ? errors.paymentTerms : ""}>
        <Label required>Payment terms</Label>
        <TextInput style={styles.input} placeholder="e.g. 30 days" value={paymentTerms} onChangeText={setPaymentTerms} />
      </Field>

      <Field error={attempted ? errors.estPaymentDate : ""}>
        <Label required>Estimated payment date</Label>
        <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={estPaymentDate} onChangeText={setEstPaymentDate} />
      </Field>

      <View style={styles.urgentRow}>
        <Switch value={urgent} onValueChange={setUrgent} />
        <View style={{ flex: 1 }}>
          <Text style={styles.urgentTitle}>Urgent payment</Text>
          <Text style={styles.hint}>Mark this request for priority payment arrangement.</Text>
        </View>
      </View>

      <Field error={attempted ? errors.invoice : ""}>
        <Label required>Invoice or quotation</Label>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton label="Take Photo" onPress={() => pickInvoice(takePhoto)} />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton label="Choose File" onPress={() => pickInvoice(chooseFile)} />
          </View>
        </View>
        <Text style={styles.hint}>
          {invoiceFile ? `✓ ${invoiceFile.name}` : existingInvoiceUrl ? "✓ Current file attached — pick again to replace" : "No file attached yet"}
        </Text>
      </Field>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <PrimaryButton label={submitting ? "Saving…" : editingId ? "Save changes" : "Submit request"} busy={submitting} onPress={submit} color={brand.primary} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg, padding: 16 },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 17, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13, color: colors.muted, textAlign: "center" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hint: { fontSize: 11, color: colors.muted },
  urgentRow: { flexDirection: "row", gap: 10, backgroundColor: "#fff7ed", borderWidth: 1, borderColor: "#fed7aa", borderRadius: 12, padding: 12, alignItems: "flex-start" },
  urgentTitle: { fontSize: 13, fontWeight: "700", color: "#c2410c" },
  error: { fontSize: 12, color: colors.danger },
});
