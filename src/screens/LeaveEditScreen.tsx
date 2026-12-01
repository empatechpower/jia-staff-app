import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, fetchAllBubblePages } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Card, Chip, Field, Label, PrimaryButton, SecondaryButton } from "../components/ui";
import { calcDays, DayType, Entitlement, isValidDateKey, LEAVE_FIELDS, LEAVE_TYPES, mapEntitlements } from "../lib/leave";
import { chooseFile, takePhoto } from "../lib/pickFile";
import { uploadToCloudinary, validateFile, type PickedFile } from "../lib/upload";
import type { RootStackParamList } from "../navigation";

type Props = NativeStackScreenProps<RootStackParamList, "LeaveEdit">;

const DAY_TYPES: DayType[] = ["full", "am", "pm"];

export default function LeaveEditScreen({ navigation, route }: Props) {
  const { t } = useT();
  const { staffId } = useAuth();
  const { requestId } = route.params;

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);

  const [leaveType, setLeaveType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [startDay, setStartDay] = useState<DayType>("full");
  const [endDay, setEndDay] = useState<DayType>("full");
  const [reason, setReason] = useState("");
  const [existingCert, setExistingCert] = useState("");
  const [cert, setCert] = useState<PickedFile | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!staffId) return;
    api.hr.getLeaveEntitlements(staffId)
      .then((res: any) => setEntitlements(mapEntitlements(res?.response)))
      .catch(() => {});
    // Re-read the request: it may have been decided since the history screen loaded.
    fetchAllBubblePages<any>((c) => api.hr.getStaffLeaveRequests(staffId, c))
      .then((rows) => {
        const row = rows.find((r: any) => r._id === requestId);
        const status = String(row?.status ?? "pending").toLowerCase();
        if (!row || status !== "pending") {
          setNotFound(true);
          return;
        }
        setLeaveType(row.is_emergency ? "" : row.leave_type ?? "");
        setFrom(String(row.from_date ?? ""));
        setTo(String(row.to_date ?? ""));
        setStartDay((row.start_day_type ?? row.day_type ?? "full") as DayType);
        setEndDay((row.end_day_type ?? row.day_type ?? "full") as DayType);
        setReason(row.reason ?? "");
        setExistingCert(row.certificate ?? "");
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [staffId, requestId]);

  const requiresCert = leaveType === "Medical Leave (MC)" || leaveType === "Hospitalisation Leave (HL)";
  const requiresReason = leaveType === "Annual Leave" || leaveType === "Unpaid Leave";
  const selected = entitlements.find((e) => e.type === leaveType);
  const remaining = selected ? Math.max(0, selected.entitlement - selected.used) : null;

  const available = entitlements.length === 0
    ? LEAVE_TYPES
    : LEAVE_TYPES.filter((lt) => {
        if (lt === "Unpaid Leave" || lt === leaveType) return true;
        const e = entitlements.find((x) => x.type === lt);
        return e ? e.entitlement - e.used > 0 : true;
      });

  const sameDay = from !== "" && from === to;
  const days = calcDays(from, to, startDay, endDay);
  const dateOrderBad = isValidDateKey(from) && isValidDateKey(to) && to < from;
  const overBalance = leaveType !== "" && leaveType !== "Unpaid Leave" && remaining !== null && days > remaining;

  const errors = {
    type: leaveType === "" ? "Select a leave type." : "",
    from: !isValidDateKey(from) ? "Enter a date as yyyy-mm-dd." : "",
    to: !isValidDateKey(to) ? "Enter a date as yyyy-mm-dd." : dateOrderBad ? t("toDateBeforeFrom") : "",
    reason: requiresReason && reason.trim() === "" ? "Reason is required for this leave type." : "",
    cert: requiresCert && !cert && !existingCert ? t("attachmentRequired") : "",
    balance: overBalance ? t("insufficientBalance") : "",
  };
  const hasErrors = Object.values(errors).some(Boolean);

  async function attach(fn: () => Promise<PickedFile | null>) {
    const f = await fn();
    if (f) setCert(f);
  }

  async function save() {
    setAttempted(true);
    if (hasErrors || saving) return;
    setSaving(true);
    setError("");
    try {
      let certificateUrl = existingCert;
      if (cert) {
        const bad = validateFile(cert);
        if (bad) throw new Error(bad);
        certificateUrl = await uploadToCloudinary(cert);
      }
      await api.hr.updateLeaveRequest(requestId, {
        leave_type: leaveType,
        from_date: from,
        to_date: to,
        day_type: startDay,
        start_day_type: startDay,
        end_day_type: endDay,
        days_requested: String(days),
        reason,
        certificate: certificateUrl,
      });
      setSaved(true);
    } catch (e: any) {
      setError(e?.message || t("submitError"));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>…</Text>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={styles.center}>
        <Card style={{ alignItems: "center", gap: 12, padding: 24 }}>
          <Text style={styles.muted}>{t("leaveEditUnavailable")}</Text>
          <SecondaryButton label={t("backHome")} onPress={() => navigation.goBack()} />
        </Card>
      </View>
    );
  }

  if (saved) {
    return (
      <View style={styles.center}>
        <Card style={{ alignItems: "center", gap: 12, padding: 24 }}>
          <Text style={styles.big}>{t("leaveUpdated")}</Text>
          <Text style={styles.muted}>{t("leaveUpdatedDesc")}</Text>
          <PrimaryButton label={t("backHome")} onPress={() => navigation.goBack()} />
        </Card>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.sectionTitle}>{t("editLeaveApplication")}</Text>

        <Field error={attempted ? errors.type : ""}>
          <Label required>{t("leaveType")}</Label>
          <View style={styles.chips}>
            {available.map((lt) => (
              <Chip key={lt} label={LEAVE_FIELDS[lt].abbr + " · " + lt} selected={leaveType === lt} onPress={() => { setLeaveType(lt); setCert(null); }} />
            ))}
          </View>
        </Field>

        <Field error={attempted ? errors.from : ""}>
          <Label required>{t("fromDate")}</Label>
          <TextInput style={styles.input} value={from} onChangeText={setFrom} placeholder="2026-10-06" placeholderTextColor={colors.faint} autoCapitalize="none" />
        </Field>

        <Field error={attempted ? errors.to : ""}>
          <Label required>{t("toDate")}</Label>
          <TextInput style={styles.input} value={to} onChangeText={setTo} placeholder="2026-10-06" placeholderTextColor={colors.faint} autoCapitalize="none" />
        </Field>

        <Label>{t("startDayType")}</Label>
        <View style={styles.chips}>
          {DAY_TYPES.map((d) => <Chip key={d} label={d === "full" ? t("fullDay") : d === "am" ? t("amHalf") : t("pmHalf")} selected={startDay === d} onPress={() => setStartDay(d)} />)}
        </View>

        {!sameDay && (
          <>
            <Label>{t("endDayType")}</Label>
            <View style={styles.chips}>
              {DAY_TYPES.map((d) => <Chip key={d} label={d === "full" ? t("fullDay") : d === "am" ? t("amHalf") : t("pmHalf")} selected={endDay === d} onPress={() => setEndDay(d)} />)}
            </View>
          </>
        )}

        <Field error={attempted ? errors.reason : ""}>
          <Label required={requiresReason}>{t("reason")}{!requiresReason ? ` (${t("optional")})` : ""}</Label>
          <TextInput style={[styles.input, styles.multiline]} value={reason} onChangeText={setReason} placeholder={t("reasonPlaceholder")} placeholderTextColor={colors.faint} multiline />
        </Field>

        {requiresCert && (
          <Field error={attempted ? errors.cert : ""}>
            <Label required>{cert ? cert.name : existingCert ? t("pcReplaceAttachment") : t("uploadCert")}</Label>
            <View style={styles.rowGap}>
              <SecondaryButton label={t("takePhoto")} onPress={() => attach(takePhoto)} />
              <SecondaryButton label={t("chooseFile")} onPress={() => attach(chooseFile)} />
            </View>
          </Field>
        )}

        {!!days && (
          <View style={styles.summary}>
            <Text style={styles.muted}>{t("leaveRequested")}: <Text style={styles.strong}>{days}</Text></Text>
            {remaining !== null && leaveType !== "Unpaid Leave" && (
              <Text style={styles.muted}>{t("balanceAfter")}: <Text style={[styles.strong, overBalance && { color: colors.danger }]}>{Math.max(0, remaining - days)}</Text></Text>
            )}
          </View>
        )}

        {attempted && !!errors.balance && <Text style={styles.danger}>{errors.balance}</Text>}
        {!!error && <Text style={styles.danger}>{error}</Text>}

        <PrimaryButton label={saving ? t("pcSubmitting") : t("pcSaveChanges")} onPress={save} disabled={saving} busy={saving} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  center: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: colors.bg },
  big: { fontSize: 18, fontWeight: "700", color: colors.text },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  rowGap: { flexDirection: "row", gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  muted: { fontSize: 14, color: colors.muted, textAlign: "center" },
  strong: { fontWeight: "700", color: colors.text },
  danger: { fontSize: 13, color: colors.danger },
  summary: { gap: 4, backgroundColor: colors.bg, borderRadius: 12, padding: 12 },
});
