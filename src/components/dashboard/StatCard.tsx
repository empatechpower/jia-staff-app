import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../lib/theme";

export default function StatCard({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 14, gap: 4, minWidth: 100 },
  icon: { fontSize: 18 },
  value: { fontSize: 18, fontWeight: "700", color: colors.text },
  label: { fontSize: 11, color: colors.muted },
});
