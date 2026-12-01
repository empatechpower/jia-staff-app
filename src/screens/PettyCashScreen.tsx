import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Card, PrimaryButton, SecondaryButton } from "../components/ui";
import ClaimFields, { type ClaimValues, type ClaimErrors } from "../components/ClaimFields";
import { loadProjects } from "../lib/projects";
import { loadSuppliers, formatTotals, type Currency } from "../lib/petty";
import { isValidDateKey, toDateKeyNow } from "../lib/dates";
import { uploadToCloudinary, validateFile, type PickedFile } from "../lib/upload";
import type { RootStackParamList } from "../navigation";

type Props = NativeStackScreenProps<RootStackParamList, "PettyCash">;

type Queued = ClaimValues & { key: string; attachment: PickedFile };

const emptyForm = (): ClaimValues => ({
  date: toDateKeyNow(),
  supplier: "",
  projectName: "",
  description: "",
  currency: "SGD",
  amount: "",
  attachment: null,
});

export default function PettyCashScreen({ navigation }: Props) {
  const { t } = useT();
  const { staffId } = useAuth();
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [form, setForm] = useState<ClaimValues>(emptyForm);
  const [queue, setQueue] = useState<Queued[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    loadProjects().then((ps) => setProjects(ps.map((p) => ({ id: p.id, name: p.name })))).catch(() => {});
    loadSuppliers().then(setSuppliers).catch(() => {});
  }, []);

  function errorsFor(v: ClaimValues): ClaimErrors {
    const amount = Number(v.amount);
    return {
      date: !isValidDateKey(v.date) ? t("pcDateRequired") : "",
      supplier: v.supplier.trim() === "" ? t("pcSupplierRequired") : "",
      projectName: v.projectName === "" ? t("pcProjectRequired") : "",
      amount: v.amount === "" || !(amount > 0) ? t("pcAmountRequired") : "",
      attachment: v.attachment === null ? t("pcAttachmentRequired") : "",
    };
  }

  const formErrors = attempted ? errorsFor(form) : {};
  const formValid = Object.values(errorsFor(form)).every((e) => !e);

  // Editing a queued claim pulls it back into the form; the untouched original is kept so
  // Cancel can put it back at its old position. Anything already typed into the form is
  // queued first if complete, otherwise discarded after a confirmation.
  const [editing, setEditing] = useState<{ key: string; index: number; original: Queued } | null>(null);
  const formHasInput =
    form.supplier.trim() !== "" || form.projectName !== "" || form.description.trim() !== "" || form.amount !== "" || form.attachment !== null;

  function addAnother() {
    if (editing) {
      updateQueued();
      return;
    }
    setAttempted(true);
    if (!formValid || !form.attachment) return;
    setQueue((q) => [...q, { ...form, key: `${Date.now()}-${Math.random()}`, attachment: form.attachment as PickedFile }]);
    setForm(emptyForm());
    setAttempted(false);
    setError("");
  }

  function startEdit(key: string) {
    const index = queue.findIndex((c) => c.key === key);
    if (index < 0) return;
    const target = queue[index];
    const begin = (next: Queued[]) => {
      setQueue(next);
      setForm({ date: target.date, supplier: target.supplier, projectName: target.projectName, description: target.description, currency: target.currency, amount: target.amount, attachment: target.attachment });
      setEditing({ key, index: Math.min(index, next.length), original: target });
      setAttempted(false);
      setError("");
    };
    const rest = queue.filter((c) => c.key !== key);
    if (!formHasInput) {
      begin(rest);
    } else if (formValid && form.attachment) {
      begin([...rest, { ...form, key: `${Date.now()}-${Math.random()}`, attachment: form.attachment as PickedFile }]);
    } else {
      Alert.alert(t("pcDiscardCurrentTitle"), t("pcDiscardCurrent"), [
        { text: t("pcCancelEdit"), style: "cancel" },
        { text: t("pcDiscard"), style: "destructive", onPress: () => begin(rest) },
      ]);
    }
  }

  function updateQueued() {
    if (!editing) return;
    setAttempted(true);
    if (!formValid || !form.attachment) return;
    const updated: Queued = { ...form, key: editing.key, attachment: form.attachment as PickedFile };
    setQueue((q) => {
      const next = [...q];
      next.splice(Math.min(editing.index, next.length), 0, updated);
      return next;
    });
    setEditing(null);
    setForm(emptyForm());
    setAttempted(false);
    setError("");
  }

  function cancelEdit() {
    if (!editing) return;
    const { index, original } = editing;
    setQueue((q) => {
      const next = [...q];
      next.splice(Math.min(index, next.length), 0, original);
      return next;
    });
    setEditing(null);
    setForm(emptyForm());
    setAttempted(false);
  }

  async function submitAll() {
    const includeCurrent = formValid && !!form.attachment;
    // A claim pulled into the form for editing must be completed (or the edit cancelled)
    // before the batch goes out, otherwise it would be dropped.
    if ((queue.length === 0 && !includeCurrent) || (editing && !includeCurrent)) {
      setAttempted(true);
      return;
    }
    setSubmitting(true);
    setError("");
    setEditing(null);
    const batch: Queued[] = includeCurrent
      ? [...queue, { ...form, key: "current", attachment: form.attachment as PickedFile }]
      : [...queue];
    const remaining = [...batch];
    try {
      while (remaining.length > 0) {
        const c = remaining[0];
        const bad = validateFile(c.attachment);
        if (bad) throw new Error(bad);
        const url = await uploadToCloudinary(c.attachment);
        await api.hr.submitPettyCashClaim({
          staff_id: staffId,
          date: c.date,
          supplier: c.supplier,
          project_name: c.projectName,
          description: c.description.trim(),
          currency: c.currency,
          amount: c.amount,
          attachment: url,
        });
        remaining.shift();
      }
      setQueue([]);
      if (includeCurrent) setForm(emptyForm());
      setSubmitted(true);
    } catch (e: any) {
      // Keep only what didn't go through, so a retry never resends claims that already succeeded.
      setQueue(remaining.filter((c) => c.key !== "current"));
      setError(e?.message || t("pcSubmitError"));
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setForm(emptyForm());
    setQueue([]);
    setEditing(null);
    setAttempted(false);
    setSubmitted(false);
    setError("");
  }

  const queuedTotal = formatTotals(queue.map((q) => ({
    id: q.key, date: q.date, supplier: q.supplier, projectName: q.projectName, description: q.description,
    currency: q.currency as Currency, amount: Number(q.amount), attachmentUrl: "", status: "pending" as const,
    rejectionReason: "", paymentStatus: "pending" as const, paidAt: "", month: "", year: 0,
  })));

  if (submitted) {
    return (
      <View style={styles.center}>
        <Card style={{ alignItems: "center", gap: 12, padding: 24 }}>
          <Text style={styles.big}>{t("pcClaimSent")}</Text>
          <Text style={styles.muted}>{t("pcClaimSentDesc")}</Text>
          <SecondaryButton label={t("submitAnother")} onPress={reset} />
          <PrimaryButton label={t("backHome")} onPress={() => navigation.goBack()} />
        </Card>
      </View>
    );
  }

  const canSubmit = (queue.length > 0 || (formValid && !!form.attachment)) && !submitting;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.heading}>{t("pettyCash")}</Text>
        <Pressable onPress={() => navigation.navigate("PettyCashHistory")}>
          <Text style={styles.link}>{t("viewHistory")}</Text>
        </Pressable>
      </View>

      <Card>
        <ClaimFields
          values={form}
          onChange={(p) => setForm((f) => ({ ...f, ...p }))}
          projects={projects}
          suppliers={suppliers}
          errors={formErrors}
        />
        {editing ? (
          <View style={styles.editingBox}>
            <Text style={styles.editingText}>
              {t("pcEditingQueued")}: {editing.original.supplier || "—"} · {editing.original.currency} {Number(editing.original.amount || 0).toFixed(2)}
            </Text>
            <View style={styles.actionsRow}>
              <View style={{ flex: 1 }}>
                <PrimaryButton label={t("pcUpdateQueued")} onPress={updateQueued} disabled={submitting} />
              </View>
              <View style={{ flex: 1 }}>
                <SecondaryButton label={t("pcCancelEdit")} onPress={cancelEdit} />
              </View>
            </View>
          </View>
        ) : (
          <SecondaryButton label={`+ ${t("pcAddAnother")}`} onPress={addAnother} />
        )}
      </Card>

      {queue.length > 0 && (
        <Card>
          <View style={styles.topRow}>
            <Text style={styles.sectionTitle}>{t("pcQueued")}</Text>
            <Text style={styles.strong}>{queuedTotal}</Text>
          </View>
          {queue.map((q) => (
            <View key={q.key} style={styles.queueRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.queueSupplier} numberOfLines={1}>{q.supplier}</Text>
                <Text style={styles.muted}>{q.currency} {Number(q.amount).toFixed(2)} · {q.date}</Text>
              </View>
              <Pressable onPress={() => startEdit(q.key)} disabled={submitting}>
                <Text style={styles.edit}>{t("pcEditQueued")}</Text>
              </Pressable>
              <Pressable onPress={() => setQueue((x) => x.filter((c) => c.key !== q.key))} disabled={submitting}>
                <Text style={styles.remove}>{t("pcRemove")}</Text>
              </Pressable>
            </View>
          ))}
        </Card>
      )}

      {!!error && <Text style={styles.danger}>{error}</Text>}

      <PrimaryButton
        label={queue.length > 0 ? `${t("pcSubmitAll")} (${queue.length + (formValid && form.attachment ? 1 : 0)})` : t("pcSubmit")}
        onPress={submitAll}
        disabled={!canSubmit}
        busy={submitting}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  center: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: colors.bg },
  big: { fontSize: 20, fontWeight: "700", color: colors.text },
  heading: { fontSize: 20, fontWeight: "700", color: colors.text },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { color: colors.primary, fontWeight: "600" },
  strong: { fontWeight: "700", color: colors.text },
  muted: { fontSize: 12, color: colors.muted },
  danger: { fontSize: 13, color: colors.danger },
  queueRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.bg, borderRadius: 10, padding: 12, gap: 8 },
  queueSupplier: { fontSize: 14, fontWeight: "600", color: colors.text },
  edit: { color: colors.primary, fontWeight: "600", fontSize: 13 },
  remove: { color: colors.danger, fontWeight: "600", fontSize: 13 },
  actionsRow: { flexDirection: "row", gap: 8 },
  editingBox: { backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a", borderRadius: 12, padding: 12, gap: 10 },
  editingText: { fontSize: 12, fontWeight: "600", color: "#b45309" },
});
