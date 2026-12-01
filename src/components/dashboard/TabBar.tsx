import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors } from "../../lib/theme";

export interface TabDef<T extends string> {
  id: T;
  label: string;
}

// A few short tabs (e.g. 3-4) look lopsided as left-aligned scrolling pills —
// there's nothing to scroll, just dead space after them. Those stretch to
// fill the row instead. Longer tab lists (HR's 7) keep the scrolling pills,
// since evenly stretching that many would make each one too cramped.
const MAX_TABS_TO_STRETCH = 4;

export default function TabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: TabDef<T>[];
  active: T;
  onChange: (id: T) => void;
}) {
  if (tabs.length <= MAX_TABS_TO_STRETCH) {
    return (
      <View style={[styles.scroll, styles.stretchRow]}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.id}
            onPress={() => onChange(tab.id)}
            style={[styles.tab, styles.stretchTab, active === tab.id && styles.tabActive]}
          >
            <Text style={[styles.tabText, active === tab.id && styles.tabTextActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
      {tabs.map((tab) => (
        <Pressable key={tab.id} onPress={() => onChange(tab.id)} style={[styles.tab, active === tab.id && styles.tabActive]}>
          <Text style={[styles.tabText, active === tab.id && styles.tabTextActive]}>{tab.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  row: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  stretchRow: { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.bg },
  stretchTab: { flex: 1, alignItems: "center" },
  tabActive: { backgroundColor: colors.text },
  tabText: { fontSize: 13, fontWeight: "600", color: colors.muted },
  tabTextActive: { color: "#fff" },
});
