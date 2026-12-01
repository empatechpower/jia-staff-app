import React, { useState } from "react";
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../lib/api";
import { chooseFile, takePhoto } from "../../lib/pickFile";
import { uploadToCloudinary, validateFile } from "../../lib/upload";
import { colors } from "../../lib/theme";
import { SecondaryButton } from "../ui";
import ImageLightbox from "./ImageLightbox";

function img(url: string) {
  return { uri: url.startsWith("//") ? `https:${url}` : url };
}

export default function ImageLibraryModal({
  visible,
  orderId,
  images,
  onClose,
}: {
  visible: boolean;
  orderId: string;
  images: string[];
  onClose: () => void;
}) {
  const [localImages, setLocalImages] = useState<string[]>(images);
  const [uploading, setUploading] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  async function handlePick(picker: () => Promise<any>) {
    const file = await picker();
    if (!file) return;
    const err = validateFile(file);
    if (err) return;
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      const next = [...localImages, url];
      setLocalImages(next);
      await api.admin.updateOrderImages(orderId, next);
    } catch {
      // swallow, matches web's console.error-and-continue
    } finally {
      setUploading(false);
    }
  }

  function handleDelete(url: string) {
    Alert.alert("Delete this image?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const next = localImages.filter((u) => u !== url);
          setLocalImages(next);
          try {
            await api.admin.updateOrderImages(orderId, next);
          } catch {
            setLocalImages(localImages);
          }
        },
      },
    ]);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Image Library</Text>
          <Pressable onPress={onClose}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        <View style={styles.actions}>
          <View style={{ flex: 1 }}>
            <SecondaryButton label={uploading ? "Uploading…" : "Take Photo"} onPress={() => handlePick(takePhoto)} />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton label={uploading ? "Uploading…" : "Choose Photo"} onPress={() => handlePick(chooseFile)} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {localImages.length === 0 && <Text style={styles.empty}>No images yet.</Text>}
          {localImages.map((url, i) => (
            <View key={i} style={styles.thumbWrap}>
              <Pressable onPress={() => setLightboxIndex(i)}>
                <Image source={img(url)} style={styles.thumb} />
              </Pressable>
              <Pressable style={styles.deleteBtn} onPress={() => handleDelete(url)}>
                <Text style={styles.deleteX}>✕</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
        <ImageLightbox urls={localImages} index={lightboxIndex} onClose={() => setLightboxIndex(null)} onChangeIndex={setLightboxIndex} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.card },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  close: { fontSize: 18, color: colors.muted },
  actions: { flexDirection: "row", gap: 10, padding: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, padding: 16 },
  empty: { fontSize: 13, color: colors.muted },
  thumbWrap: { position: "relative" },
  thumb: { width: 100, height: 100, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  deleteBtn: { position: "absolute", top: -8, right: -8, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" },
  deleteX: { color: "#fff", fontSize: 12, fontWeight: "700" },
});
