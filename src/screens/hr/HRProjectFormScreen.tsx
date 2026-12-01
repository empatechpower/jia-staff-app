import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { hrProjectToPayload, type HRProject } from "../../lib/hr";
import { colors, roleAccent } from "../../lib/theme";
import { Card, Field, Label, PrimaryButton, SecondaryButton } from "../../components/ui";
import GeoTagInput from "../../components/hr/GeoTagInput";
import type { HRStackParamList } from "../../navigation.hr";

type Props = NativeStackScreenProps<HRStackParamList, "HRProjectForm">;

const WORK_TYPE_ROWS = [
  { key: "dc" as const, label: "Design & Consultation" },
  { key: "td" as const, label: "Technical & Documentation" },
  { key: "pe" as const, label: "Project Execution" },
  { key: "pw" as const, label: "Production Work" },
];

export default function HRProjectFormScreen({ navigation, route }: Props) {
  const project = route.params?.project;
  const isEdit = !!project;

  const [name, setName] = useState(project?.name ?? "");
  const [geolocations, setGeolocations] = useState<string[]>(project?.geolocations ?? []);
  const [dcTarget, setDcTarget] = useState(String(project?.designConsultationTarget ?? 40));
  const [tdTarget, setTdTarget] = useState(String(project?.technicalDocTarget ?? 40));
  const [peTarget, setPeTarget] = useState(String(project?.projectExecutionTarget ?? 40));
  const [pwTarget, setPwTarget] = useState(String(project?.productionWorkTarget ?? 40));
  const [dateStarted, setDateStarted] = useState(project?.dateStarted ?? "");
  const [endDate, setEndDate] = useState(project?.endDate ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const targets = { dc: [dcTarget, setDcTarget] as const, td: [tdTarget, setTdTarget] as const, pe: [peTarget, setPeTarget] as const, pw: [pwTarget, setPwTarget] as const };
  const hoursLogged = {
    dc: project?.designConsultationHours ?? 0,
    td: project?.technicalDocHours ?? 0,
    pe: project?.projectExecutionHours ?? 0,
    pw: project?.productionWorkHours ?? 0,
  };

  async function handleSubmit() {
    const p: Omit<HRProject, "id"> = {
      name,
      geolocations,
      designConsultationHours: hoursLogged.dc,
      designConsultationTarget: Number(dcTarget) || 40,
      technicalDocHours: hoursLogged.td,
      technicalDocTarget: Number(tdTarget) || 40,
      projectExecutionHours: hoursLogged.pe,
      projectExecutionTarget: Number(peTarget) || 40,
      productionWorkHours: hoursLogged.pw,
      productionWorkTarget: Number(pwTarget) || 40,
      dateStarted,
      endDate,
    };
    setSubmitting(true);
    setSubmitError("");
    try {
      if (isEdit) await api.hr.updateProject(project!.id, hrProjectToPayload(p));
      else await api.hr.createProject(hrProjectToPayload(p));
      navigation.goBack();
    } catch {
      setSubmitError("Failed to save project. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!project) return;
    setDeleting(true);
    try {
      await api.hr.deleteProject(project.id);
      navigation.goBack();
    } catch {
      setSubmitError("Failed to delete project. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.sectionTitle}>Basic Information</Text>
        <Field>
          <Label>Project Name</Label>
          <TextInput style={styles.input} placeholder="Enter a name" value={name} onChangeText={setName} />
        </Field>
        <Field>
          <Label>Geolocation</Label>
          <Text style={styles.hint}>You may add multiple locations</Text>
          <GeoTagInput value={geolocations} onChange={setGeolocations} />
        </Field>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Work Type Hours</Text>
        {WORK_TYPE_ROWS.map(({ key, label }) => {
          const [target, setTarget] = targets[key];
          const logged = hoursLogged[key];
          const targetNum = Number(target) || 40;
          const pct = Math.min(Math.round((logged / targetNum) * 100), 100);
          return (
            <View key={key} style={styles.workTypeCard}>
              <Text style={styles.workTypeLabel}>{label}</Text>
              {isEdit && (
                <View style={{ gap: 4 }}>
                  <Text style={styles.hint}>Logged Hours</Text>
                  <View style={styles.progressRow}>
                    <Text style={styles.hoursText}>{logged} / {targetNum} hrs</Text>
                    <Text style={styles.hint}>{pct}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              )}
              <Field>
                <Label>Target Hours</Label>
                <TextInput style={styles.input} keyboardType="numeric" placeholder="40" value={target} onChangeText={setTarget} />
              </Field>
            </View>
          );
        })}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Timeline</Text>
        <Field>
          <Label>Date Started</Label>
          <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={dateStarted} onChangeText={setDateStarted} />
        </Field>
        <Field>
          <Label>End Date</Label>
          <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={endDate} onChangeText={setEndDate} />
        </Field>
      </Card>

      {!!submitError && <Text style={styles.errorText}>{submitError}</Text>}

      <PrimaryButton label={submitting ? "Saving…" : isEdit ? "Update Project Details" : "Create Project"} busy={submitting} onPress={handleSubmit} color={roleAccent.hr} />

      {isEdit && (
        confirmDelete ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.errorText}>Delete this project?</Text>
            <SecondaryButton label={deleting ? "Deleting…" : "Yes, delete"} onPress={handleDelete} />
            <SecondaryButton label="Cancel" onPress={() => setConfirmDelete(false)} />
          </View>
        ) : (
          <SecondaryButton label="Delete Project" onPress={() => setConfirmDelete(true)} />
        )
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: colors.text },
  hint: { fontSize: 11, color: colors.muted },
  workTypeCard: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, gap: 8 },
  workTypeLabel: { fontSize: 13, fontWeight: "600", color: colors.text },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  hoursText: { fontSize: 13, fontWeight: "600", color: colors.text },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 3 },
  errorText: { fontSize: 12, color: colors.danger },
});
