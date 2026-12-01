import React, { useCallback } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useAuth } from "../lib/auth";
import { colors } from "../lib/theme";
import { useAttendance } from "../lib/attendance";

// Compact clock-in / clock-out card for the role dashboards (admin, HR, sales,
// accounts, vendor). Every staff role clocks in; only the field-staff Home screen
// has its own, larger layout. The StartDay and RecordProject screens are registered
// on every role stack, so this only needs a navigator that can reach them.
type Nav = { navigate: (...args: any[]) => void };

export default function AttendanceCard({ navigation, accent = colors.primary }: { navigation: Nav; accent?: string }) {
  const { staffId } = useAuth();
  const {
    loading, active, projectRows, activeProjectEntryId, load, endDay,
    dayEndedWithoutClockInAt, endingWithoutClockIn, endDayWithoutClockIn,
  } = useAttendance(staffId);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function confirmEndDay() {
    Alert.alert("End your day?", "This records your clock-out time now.", [
      { text: "Not yet", style: "cancel" },
      { text: "End My Day", onPress: () => endDay().catch(() => Alert.alert("Could not clock out. Please try again.")) },
    ]);
  }

  function confirmEndDayWithoutClockIn() {
    Alert.alert(
      "Forgot to clock in?",
      "Your clock-out will be recorded now and the entry flagged so HR can fill in your start time.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "End day anyway",
          onPress: async () => {
            const ok = await endDayWithoutClockIn();
            if (!ok) Alert.alert("Could not record your clock-out. Please try again or tell HR.");
          },
        },
      ],
    );
  }

  if (!staffId) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Attendance</Text>
        <Text style={styles.muted}>No staff record is linked to your account yet, so clock-in is unavailable. Ask HR to add you under Staff.</Text>
      </View>
    );
  }

  if (loading && !active) {
    return (
      <View style={[styles.card, styles.loadingRow]}>
        <Text style={styles.title}>Attendance</Text>
        <ActivityIndicator color={accent} />
      </View>
    );
  }

  if (!active) {
    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Attendance</Text>
            <Text style={styles.muted}>Not clocked in today</Text>
          </View>
          <Pressable style={[styles.button, { backgroundColor: accent }]} onPress={() => navigation.navigate("StartDay")}>
            <Text style={styles.buttonText}>Start My Day</Text>
          </Pressable>
        </View>
        {dayEndedWithoutClockInAt ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>Day ended at {dayEndedWithoutClockInAt}</Text>
            <Text style={styles.noticeText}>No clock-in was recorded. HR will fill in your start time.</Text>
          </View>
        ) : (
          <Pressable onPress={confirmEndDayWithoutClockIn} disabled={endingWithoutClockIn} style={styles.forgotLink}>
            <Text style={styles.forgotLinkText}>{endingWithoutClockIn ? "Ending day…" : "Forgot to clock in? End my day"}</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Attendance</Text>
          <Text style={styles.muted}>Started at <Text style={styles.strong}>{active.clockedIn}</Text></Text>
        </View>
        <Pressable style={[styles.button, { backgroundColor: accent }]} onPress={confirmEndDay}>
          <Text style={styles.buttonText}>End My Day</Text>
        </Pressable>
      </View>

      {projectRows.length > 0 && (
        <View style={{ gap: 6 }}>
          {projectRows.map((r) => (
            <View key={r.id} style={styles.projectRow}>
              <Text style={styles.projectName} numberOfLines={1}>{r.name}</Text>
              <Text style={styles.muted}>{r.startTime} – {r.endTime || "Ongoing"}</Text>
            </View>
          ))}
        </View>
      )}

      <Pressable
        style={[styles.outlineButton, { borderColor: accent }]}
        onPress={() => navigation.navigate("RecordProject", { timesheetEntryId: active.timesheetEntryId, staffId, activeProjectEntryId: activeProjectEntryId || undefined })}
      >
        <Text style={[styles.outlineButtonText, { color: accent }]}>{activeProjectEntryId ? "Clock Out Project" : "Record Project Attendance"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border },
  loadingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  title: { fontSize: 15, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  strong: { color: colors.text, fontWeight: "700" },
  button: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 14 },
  outlineButton: { borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  outlineButtonText: { fontWeight: "600", fontSize: 14 },
  projectRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: colors.bg, borderRadius: 10, padding: 10 },
  projectName: { fontSize: 13, fontWeight: "500", color: colors.text, flex: 1, marginRight: 8 },
  forgotLink: { alignItems: "flex-start" },
  forgotLinkText: { fontSize: 12, color: colors.muted, textDecorationLine: "underline" },
  noticeBox: { backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a", borderRadius: 12, padding: 12, gap: 2 },
  noticeTitle: { fontSize: 13, fontWeight: "700", color: "#92400e" },
  noticeText: { fontSize: 12, color: "#b45309" },
});
