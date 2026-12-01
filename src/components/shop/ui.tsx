import React from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { brand } from "../../lib/theme";

// Shop-only counterpart to ../ui.tsx — same small API shape, brand (taupe/cream)
// palette instead of the staff tool's purple, kept separate so nothing here can
// change how the existing staff screens look.

export function StepHeader({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.stepRow}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.stepDot, i < current && styles.stepDotActive]} />
      ))}
    </View>
  );
}

export function RadioPill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.pill, selected && styles.pillSelected]}>
      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function PrimaryButton({ label, onPress, disabled, busy }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <Pressable style={[styles.primaryButton, (disabled || busy) && styles.disabled]} onPress={onPress} disabled={disabled || busy}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{label}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.secondaryButton} onPress={onPress}>
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

// Single-open accordion row for the product configurator — mirrors the web app's
// Accordion sections (one open at a time, a check mark once that section's field(s)
// are filled in, same visibility-gating pattern: hidden sections just aren't rendered).
export function OptionSection({
  title,
  value,
  complete,
  open,
  onToggle,
  children,
}: {
  title: string;
  value?: string;
  complete: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Pressable style={styles.sectionHeader} onPress={onToggle}>
        <View style={styles.sectionTitleRow}>
          <View style={[styles.checkDot, complete && styles.checkDotDone]}>
            {complete && <Text style={styles.checkMark}>✓</Text>}
          </View>
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        {!open && !!value && <Text style={styles.sectionValue} numberOfLines={1}>{value}</Text>}
        <Text style={styles.sectionChevron}>{open ? "▲" : "▼"}</Text>
      </Pressable>
      {open && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

export function Checkbox({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable style={styles.checkboxRow} onPress={onToggle}>
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>{checked && <Text style={styles.checkMark}>✓</Text>}</View>
      <Text style={styles.checkboxLabel}>{label}</Text>
    </Pressable>
  );
}

export function Swatch({
  label,
  sublabel,
  imageUri,
  selected,
  onPress,
}: {
  label: string;
  sublabel?: string;
  imageUri?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.swatch, selected && styles.swatchSelected]} onPress={onPress}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.swatchImage} resizeMode="cover" />
      ) : (
        <View style={styles.swatchImagePlaceholder} />
      )}
      <Text style={styles.swatchLabel} numberOfLines={1}>{label}</Text>
      {!!sublabel && <Text style={styles.swatchSublabel} numberOfLines={1}>{sublabel}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
  stepDot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: "#E5E0D8" },
  stepDotActive: { backgroundColor: brand.dark },
  pill: { borderWidth: 1, borderColor: "#D6D0C4", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: "#fff" },
  pillSelected: { backgroundColor: brand.dark, borderColor: brand.dark },
  pillText: { fontSize: 13, color: brand.text, fontWeight: "500" },
  pillTextSelected: { color: "#fff" },
  card: { backgroundColor: "#fff", borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: brand.border },
  label: { fontSize: 13, fontWeight: "600", color: brand.text, marginBottom: 4 },
  error: { fontSize: 12, color: brand.danger, marginTop: 4 },
  primaryButton: { backgroundColor: brand.dark, borderRadius: 12, paddingVertical: 15, alignItems: "center", justifyContent: "center", minHeight: 50 },
  primaryButtonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  secondaryButton: { borderWidth: 1, borderColor: brand.primary, borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  secondaryButtonText: { color: brand.primary, fontWeight: "600", fontSize: 14 },
  disabled: { opacity: 0.5 },
  section: { borderWidth: 1, borderColor: brand.border, borderRadius: 14, marginBottom: 10, overflow: "hidden", backgroundColor: "#fff" },
  sectionHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 14, gap: 8 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  checkDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: brand.faint, alignItems: "center", justifyContent: "center" },
  checkDotDone: { backgroundColor: brand.success, borderColor: brand.success },
  checkMark: { color: "#fff", fontSize: 11, fontWeight: "700" },
  sectionTitle: { fontSize: 14, fontWeight: "600", color: brand.text, flexShrink: 1 },
  sectionValue: { fontSize: 12, color: brand.muted, maxWidth: 110, marginRight: 6 },
  sectionChevron: { fontSize: 10, color: brand.muted },
  sectionBody: { paddingHorizontal: 14, paddingBottom: 16, gap: 12 },
  swatch: { width: 84, borderWidth: 1.5, borderColor: brand.border, borderRadius: 12, padding: 6, alignItems: "center" },
  swatchSelected: { borderColor: brand.dark },
  swatchImage: { width: 56, height: 56, borderRadius: 8, backgroundColor: "#F3F1EC" },
  swatchImagePlaceholder: { width: 56, height: 56, borderRadius: 8, backgroundColor: "#F3F1EC" },
  swatchLabel: { fontSize: 11, fontWeight: "600", color: brand.text, marginTop: 4, textAlign: "center" },
  swatchSublabel: { fontSize: 9, color: brand.muted, textAlign: "center" },
  checkboxRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: brand.faint, alignItems: "center", justifyContent: "center", marginTop: 1 },
  checkboxChecked: { backgroundColor: brand.dark, borderColor: brand.dark },
  checkboxLabel: { flex: 1, fontSize: 13, color: brand.text, lineHeight: 18 },
});
