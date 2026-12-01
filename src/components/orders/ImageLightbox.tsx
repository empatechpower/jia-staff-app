import React from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../../lib/theme";

// Full-size image viewer with prev/next nav — shared by ImageLibraryModal and
// the Status Activity evidence grids, which previously only showed thumbnails
// with no way to view them at full size (web opens them in a new tab).

function img(url: string) {
  return { uri: url.startsWith("//") ? `https:${url}` : url };
}

export default function ImageLightbox({
  urls,
  index,
  onClose,
  onChangeIndex,
}: {
  urls: string[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (i: number) => void;
}) {
  if (index === null) return null;
  const hasPrev = index > 0;
  const hasNext = index < urls.length - 1;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.closeArea} onPress={onClose} />
        <Image source={img(urls[index])} style={styles.image} resizeMode="contain" />
        <View style={styles.topBar}>
          <Text style={styles.counter}>{index + 1} / {urls.length}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        <View style={styles.navRow} pointerEvents="box-none">
          <Pressable disabled={!hasPrev} onPress={() => onChangeIndex(index - 1)} style={[styles.navBtn, !hasPrev && styles.navBtnDisabled]} hitSlop={12}>
            <Text style={styles.navArrow}>‹</Text>
          </Pressable>
          <Pressable disabled={!hasNext} onPress={() => onChangeIndex(index + 1)} style={[styles.navBtn, !hasNext && styles.navBtnDisabled]} hitSlop={12}>
            <Text style={styles.navArrow}>›</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)" },
  closeArea: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  image: { flex: 1, width: "100%" },
  topBar: { position: "absolute", top: 48, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  counter: { color: "#fff", fontSize: 13, fontWeight: "600" },
  close: { color: "#fff", fontSize: 20 },
  navRow: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4 },
  navBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  navBtnDisabled: { opacity: 0 },
  navArrow: { color: colors.card, fontSize: 28, fontWeight: "700", marginTop: -2 },
});
