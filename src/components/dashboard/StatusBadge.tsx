import React from "react";
import { StyleSheet, Text } from "react-native";
import { statusColor, statusLabel } from "../../lib/orders";

export default function StatusBadge({ status }: { status: string }) {
  const { bg, text } = statusColor(status);
  return <Text style={[styles.badge, { backgroundColor: bg, color: text }]}>{statusLabel(status)}</Text>;
}

const styles = StyleSheet.create({
  badge: { fontSize: 11, fontWeight: "600", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: "flex-start" },
});
