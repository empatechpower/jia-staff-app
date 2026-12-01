import React, { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { ORDER_STATUSES } from "../../lib/orderActivity";
import { formatDate, type BubbleOrder } from "../../lib/orders";
import { colors } from "../../lib/theme";
import { Card } from "../ui";
import ImageLightbox from "./ImageLightbox";

// Ported from the web app's AdminPortal.tsx OrderDetailPanel "Status Activity"
// block — a visual step tracker showing the evidence captured at each status
// transition (site visit date/address, site-visit photos, inspector info,
// signed delivery order, completion photos). Previously that evidence was
// uploaded via StatusChangeModal but never viewable again on mobile.

function img(url: string) {
  return { uri: url.startsWith("//") ? `https:${url}` : url };
}

function parseUrls(v: string | string[] | undefined): string[] {
  if (Array.isArray(v)) return v;
  return (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function normalize(s: string): string {
  const n = s.toLowerCase().replace(/[\s_]/g, "");
  return n === "orderconfirmed" ? "confirmed" : n;
}

function PhotoGrid({ urls, label, onOpen }: { urls: string[]; label: string; onOpen: (i: number) => void }) {
  if (urls.length === 0) return null;
  return (
    <View style={{ marginTop: 8, gap: 6 }}>
      <Text style={styles.photoGridLabel}>{label} ({urls.length})</Text>
      <View style={styles.photoGrid}>
        {urls.map((url, i) => (
          <Pressable key={i} onPress={() => onOpen(i)} style={styles.photoThumbWrap}>
            <Image source={img(url)} style={styles.photoThumb} resizeMode="cover" />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function StatusActivity({ order }: { order: BubbleOrder }) {
  const [lightbox, setLightbox] = useState<{ urls: string[]; index: number } | null>(null);

  const svPhotos = parseUrls(order.site_visit_photos);
  const doFiles = parseUrls(order.signed_do);
  const cpPhotos = parseUrls(order.completion_photos);

  const statusOrder = ORDER_STATUSES.map((s) => s.value);
  const currentIdx = statusOrder.findIndex((s) => normalize(s) === normalize(order.paidStatus ?? ""));
  const svDate = order.siteVisitDate || order.site_visit_date;

  type Step = { label: string; detail?: React.ReactNode };
  const steps: Step[] = [
    { label: "Order Confirmed" },
    {
      label: "Site Visit",
      detail: svDate || order.corrected_address ? (
        <View style={{ marginTop: 4, gap: 2 }}>
          {!!svDate && <Text style={styles.detailLine}>Visit date: <Text style={styles.detailBold}>{formatDate(svDate)}</Text></Text>}
          {!!order.corrected_address && <Text style={styles.detailLine}>Address: <Text style={styles.detailBold}>{order.corrected_address}</Text></Text>}
        </View>
      ) : undefined,
    },
    {
      label: "Fabricating",
      detail: <PhotoGrid urls={svPhotos} label="Site visit photos" onOpen={(i) => setLightbox({ urls: svPhotos, index: i })} />,
    },
    {
      label: "Delivering",
      detail: order.inspector_name || order.inspection_date || doFiles.length > 0 ? (
        <View style={{ marginTop: 4, gap: 6 }}>
          {!!order.inspector_name && <Text style={styles.detailLine}>Inspector: <Text style={styles.detailBold}>{order.inspector_name}</Text></Text>}
          {!!order.inspection_date && <Text style={styles.detailLine}>Inspection date: <Text style={styles.detailBold}>{formatDate(order.inspection_date)}</Text></Text>}
          <PhotoGrid urls={doFiles} label="Signed delivery order" onOpen={(i) => setLightbox({ urls: doFiles, index: i })} />
        </View>
      ) : undefined,
    },
    {
      label: "Completed",
      detail: <PhotoGrid urls={cpPhotos} label="Completion photos" onOpen={(i) => setLightbox({ urls: cpPhotos, index: i })} />,
    },
  ];

  return (
    <Card>
      <Text style={styles.title}>Status Activity</Text>
      {steps.map((step, i) => {
        const reached = currentIdx >= 0 && i <= currentIdx;
        const isCurrent = i === currentIdx;
        const isLast = i === steps.length - 1;
        return (
          <View key={step.label} style={styles.row}>
            <View style={styles.timelineCol}>
              <View style={[styles.dot, reached && styles.dotReached, isCurrent && styles.dotCurrent]}>
                <Text style={[styles.dotText, reached && styles.dotTextReached]}>{reached ? "✓" : i + 1}</Text>
              </View>
              {!isLast && <View style={[styles.line, i < currentIdx && styles.lineReached]} />}
            </View>
            <View style={[styles.contentCol, !isLast && { paddingBottom: 12 }]}>
              <View style={styles.labelRow}>
                <Text style={[styles.stepLabel, reached && styles.stepLabelReached]}>{step.label}</Text>
                {isCurrent && <Text style={styles.currentBadge}>Current</Text>}
              </View>
              {reached && step.detail}
            </View>
          </View>
        );
      })}
      <ImageLightbox
        urls={lightbox?.urls ?? []}
        index={lightbox?.index ?? null}
        onClose={() => setLightbox(null)}
        onChangeIndex={(i) => setLightbox((prev) => (prev ? { ...prev, index: i } : prev))}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 10 },
  row: { flexDirection: "row", gap: 10 },
  timelineCol: { alignItems: "center", width: 24 },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  dotReached: { backgroundColor: colors.text },
  dotCurrent: { borderWidth: 2, borderColor: colors.primary },
  dotText: { fontSize: 10, fontWeight: "700", color: colors.muted },
  dotTextReached: { color: "#fff" },
  line: { width: 2, flex: 1, minHeight: 10, marginVertical: 4, backgroundColor: colors.border, borderRadius: 1 },
  lineReached: { backgroundColor: colors.text },
  contentCol: { flex: 1 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8, height: 24 },
  stepLabel: { fontSize: 13, fontWeight: "600", color: colors.faint },
  stepLabelReached: { color: colors.text },
  currentBadge: { fontSize: 10, fontWeight: "700", color: "#1d4ed8", backgroundColor: "#eff6ff", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  detailLine: { fontSize: 12, color: "#555" },
  detailBold: { fontWeight: "700", color: colors.text },
  photoGridLabel: { fontSize: 10, color: colors.muted, letterSpacing: 0.5, textTransform: "uppercase" },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  photoThumbWrap: { width: 56, height: 56, borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  photoThumb: { width: "100%", height: "100%" },
});
