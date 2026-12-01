import React, { useCallback } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { colors } from "../lib/theme";
import { useAttendance } from "../lib/attendance";
import { Card, SecondaryButton } from "../components/ui";
import type { RootStackParamList } from "../navigation";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export default function HomeScreen({ navigation }: Props) {
  const { t, lang, setLang } = useT();
  const { staffId, email, signOut } = useAuth();
  const {
    loading, active, projectRows, activeProjectEntryId, load, endDay,
    dayEndedWithoutClockInAt, endingWithoutClockIn, endDayWithoutClockIn,
  } = useAttendance(staffId);

  const firstName = email.split("@")[0].split(".")[0] || "";
  const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function confirmEndDayWithoutClockIn() {
    Alert.alert(t("forgotClockInTitle"), t("forgotClockInDesc"), [
      { text: t("forgotClockInCancel"), style: "cancel" },
      {
        text: t("endDayAnyway"),
        onPress: async () => {
          const ok = await endDayWithoutClockIn();
          if (!ok) Alert.alert(t("forgotClockInError"));
        },
      },
    ]);
  }

  if (loading && !active) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.greeting}>{t("hello")} {displayName}.</Text>
        <Pressable onPress={() => setLang(lang === "en" ? "zh" : "en")} style={styles.langBtn}>
          <Text style={styles.langText}>{t("lang")}</Text>
        </Pressable>
      </View>

      <Card>
        {!active ? (
          <>
            <Tile title={t("startMyDay")} sub={t("clockInSub")} onPress={() => navigation.navigate("StartDay")} />
            {dayEndedWithoutClockInAt ? (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeTitle}>{t("dayEndedAt")} {dayEndedWithoutClockInAt}</Text>
                <Text style={styles.noticeText}>{t("dayEndedNoClockInDesc")}</Text>
              </View>
            ) : (
              <Pressable onPress={confirmEndDayWithoutClockIn} disabled={endingWithoutClockIn} style={styles.forgotLink}>
                <Text style={styles.forgotLinkText}>{endingWithoutClockIn ? t("endingDay") : t("forgotClockIn")}</Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <View style={styles.center2}>
              <Text style={styles.muted}>{t("startedAt")}</Text>
              <Text style={styles.bigTime}>{active.clockedIn}</Text>
            </View>
            <Pressable style={styles.primaryButton} onPress={endDay}>
              <Text style={styles.primaryButtonText}>{t("endMyDay")}</Text>
            </Pressable>

            {projectRows.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionTitle}>{t("todayProjects")}</Text>
                {projectRows.map((r) => (
                  <View key={r.id} style={styles.projectRow}>
                    <Text style={styles.projectName} numberOfLines={1}>{r.name}</Text>
                    <Text style={styles.muted}>{r.startTime} – {r.endTime || t("ongoing")}</Text>
                  </View>
                ))}
              </View>
            )}

            <Tile
              title={activeProjectEntryId ? t("clockOutProject") : t("recordProject")}
              sub=""
              onPress={() => navigation.navigate("RecordProject", { timesheetEntryId: active.timesheetEntryId, staffId, activeProjectEntryId: activeProjectEntryId || undefined })}
            />
          </>
        )}
      </Card>

      <Card style={{ gap: 10 }}>
        <Tile title={t("myRecords")} sub={t("myRecordsSub")} onPress={() => navigation.navigate("MyRecords")} />
        <Tile title={t("leaveRequest")} sub={t("leaveRequestSub")} onPress={() => navigation.navigate("LeaveRequest")} />
        <Tile title={t("pettyCash")} sub={t("pettyCashSub")} onPress={() => navigation.navigate("PettyCash")} />
      </Card>

      <SecondaryButton label={t("signOut")} onPress={signOut} />
    </ScrollView>
  );
}

function Tile({ title, sub, onPress }: { title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable style={styles.tile} onPress={onPress}>
      <Text style={styles.tileTitle}>{title}</Text>
      {!!sub && <Text style={styles.tileSub}>{sub}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  center2: { alignItems: "center", paddingVertical: 8 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  greeting: { fontSize: 22, fontWeight: "700", color: colors.text },
  langBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.card },
  langText: { fontSize: 12, color: colors.text, fontWeight: "600" },
  tile: { backgroundColor: colors.bg, borderRadius: 14, padding: 16 },
  tileTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  tileSub: { fontSize: 13, color: colors.muted, marginTop: 4 },
  muted: { fontSize: 13, color: colors.muted },
  bigTime: { fontSize: 30, fontWeight: "700", color: colors.text, marginTop: 4 },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: colors.text },
  projectRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: colors.bg, borderRadius: 10, padding: 12 },
  projectName: { fontSize: 14, fontWeight: "500", color: colors.text, flex: 1, marginRight: 8 },
  forgotLink: { alignItems: "center", paddingVertical: 6 },
  forgotLinkText: { fontSize: 12, color: colors.muted, textDecorationLine: "underline" },
  noticeBox: { backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a", borderRadius: 12, padding: 12, gap: 2 },
  noticeTitle: { fontSize: 13, fontWeight: "700", color: "#92400e" },
  noticeText: { fontSize: 12, color: "#b45309" },
});
