import React, { useState } from "react";
import { ActivityIndicator, Image, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { chooseFile, takePhoto } from "../../lib/pickFile";
import { uploadToCloudinary, validateFile, type PickedFile } from "../../lib/upload";
import type { BubbleOrder } from "../../lib/orders";
import type { StatusTransitionData } from "../../lib/orderActivity";
import { colors } from "../../lib/theme";
import { PrimaryButton, SecondaryButton } from "../ui";

// Ported from the web app's AdminPortal.tsx ConfirmStatusModal — per-transition
// required fields + photo/file upload, shared verbatim by admin and salesperson.

function img(url: string) {
  return { uri: url.startsWith("//") ? `https:${url}` : url };
}

function PhotoPicker({
  urls,
  onChange,
  accept,
  label,
}: {
  urls: string[];
  onChange: (urls: string[]) => void;
  accept: "image" | "file";
  label: string;
}) {
  const [uploading, setUploading] = useState(false);

  async function handlePick(file: PickedFile | null) {
    if (!file) return;
    const err = validateFile(file);
    if (err) return;
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      onChange([...urls, url]);
    } catch {
      // swallow — matches web's console.error-and-continue behavior
    } finally {
      setUploading(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={uploading ? "Uploading…" : "Take Photo"}
            onPress={async () => {
              if (uploading) return;
              const f = await takePhoto();
              handlePick(f);
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={uploading ? "Uploading…" : accept === "file" ? "Choose File" : "Choose Photo"}
            onPress={async () => {
              if (uploading) return;
              const f = await chooseFile();
              handlePick(f);
            }}
          />
        </View>
      </View>
      <Text style={styles.hint}>{label}</Text>
      {urls.length > 0 && (
        <View style={styles.thumbRow}>
          {urls.map((u, i) => (
            <View key={i} style={styles.thumbWrap}>
              <Image source={img(u)} style={styles.thumb} />
              <Text style={styles.removeX} onPress={() => onChange(urls.filter((_, j) => j !== i))}>
                ✕
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export default function StatusChangeModal({
  visible,
  currentStatus,
  newStatus,
  order,
  confirming,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  currentStatus: string;
  newStatus: string;
  order: BubbleOrder;
  confirming: boolean;
  onConfirm: (data: StatusTransitionData) => void;
  onCancel: () => void;
}) {
  const [siteVisitDate, setSiteVisitDate] = useState("");
  const [addressVerified, setAddressVerified] = useState(false);
  const [correctedAddress, setCorrectedAddress] = useState("");
  const [siteVisitPhotos, setSiteVisitPhotos] = useState<string[]>([]);
  const [inspectorName, setInspectorName] = useState("");
  const [inspectionDate, setInspectionDate] = useState("");
  const [signedDO, setSignedDO] = useState<string[]>([]);
  const [completionPhotos, setCompletionPhotos] = useState<string[]>([]);

  const toSiteVisit = newStatus === "Site Visit";
  const toFabricating = newStatus === "Fabricating";
  const toDelivering = newStatus === "Delivering";
  const toCompleted = newStatus === "Completed";

  // Web's date input enforces min={today} natively; mobile's plain text
  // field needs the same check done by hand.
  const today = new Date().toISOString().slice(0, 10);
  const siteVisitDateValid = !siteVisitDate || /^\d{4}-\d{2}-\d{2}$/.test(siteVisitDate) && siteVisitDate >= today;

  let canConfirm = true;
  if (toSiteVisit) canConfirm = !!siteVisitDate && addressVerified && siteVisitDateValid;
  if (toFabricating) canConfirm = siteVisitPhotos.length > 0;
  if (toDelivering) canConfirm = inspectorName.trim().length > 0 && !!inspectionDate && signedDO.length > 0;
  if (toCompleted) canConfirm = completionPhotos.length > 0;

  const deliveryAddress = order.homeUnit ? `${order.homeUnit}, ${order.homeZipCode}` : order.homeZipCode || "Not provided";

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={{ gap: 14 }}>
            <Text style={styles.title}>Update Order Status?</Text>
            <Text style={styles.subtitle}>
              Change from <Text style={styles.bold}>{currentStatus}</Text> to <Text style={styles.bold}>{newStatus}</Text>?
            </Text>

            {toSiteVisit && (
              <>
                <Field label="Site Visit Date" required>
                  <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={siteVisitDate} onChangeText={setSiteVisitDate} />
                  {!!siteVisitDate && !siteVisitDateValid && <Text style={styles.fieldError}>Enter a valid date (YYYY-MM-DD) that isn't in the past.</Text>}
                </Field>
                <View style={styles.addressBox}>
                  <Text style={styles.addressLabel}>CURRENT DELIVERY ADDRESS</Text>
                  <Text style={styles.addressValue}>{deliveryAddress}</Text>
                </View>
                <View style={styles.switchRow}>
                  <Switch value={addressVerified} onValueChange={setAddressVerified} />
                  <Text style={styles.switchLabel}>I confirm the client's delivery address has been verified and is correct *</Text>
                </View>
                <Field label="Corrected Address (fill in if address above is incorrect)">
                  <TextInput style={styles.input} placeholder="Enter correct delivery address" value={correctedAddress} onChangeText={setCorrectedAddress} />
                </Field>
              </>
            )}

            {toFabricating && (
              <Field label="Site Visit Photos" required>
                <PhotoPicker urls={siteVisitPhotos} onChange={setSiteVisitPhotos} accept="image" label="Upload at least 1 photo from the site visit." />
              </Field>
            )}

            {toDelivering && (
              <>
                <Field label="Inspector's Name" required>
                  <TextInput style={styles.input} placeholder="Enter inspector's full name" value={inspectorName} onChangeText={setInspectorName} />
                </Field>
                <Field label="Inspection Date" required>
                  <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={inspectionDate} onChangeText={setInspectionDate} />
                </Field>
                <Field label="Delivery Order" required>
                  <PhotoPicker urls={signedDO} onChange={setSignedDO} accept="file" label="Upload the delivery order that customers can view once delivery begins." />
                </Field>
              </>
            )}

            {toCompleted && (
              <Field label="Completed Installation Photos" required>
                <PhotoPicker urls={completionPhotos} onChange={setCompletionPhotos} accept="image" label="Upload completed installation photos." />
              </Field>
            )}

            <PrimaryButton
              label="Yes, Update Status"
              disabled={!canConfirm}
              busy={confirming}
              onPress={() =>
                onConfirm({ siteVisitDate, addressVerified, correctedAddress, siteVisitPhotos, inspectorName, inspectionDate, signedDO, completionPhotos })
              }
            />
            <SecondaryButton label="Cancel" onPress={onCancel} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>
        {label} {required && <Text style={styles.required}>*</Text>}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: "88%" },
  title: { fontSize: 17, fontWeight: "700", color: colors.text, textAlign: "center" },
  subtitle: { fontSize: 13, color: "#666", textAlign: "center" },
  bold: { fontWeight: "700", color: colors.text },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.text },
  required: { color: colors.danger },
  fieldError: { fontSize: 11, color: colors.danger },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  addressBox: { backgroundColor: colors.bg, borderRadius: 12, padding: 12 },
  addressLabel: { fontSize: 10, color: colors.muted, letterSpacing: 0.5 },
  addressValue: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 2 },
  switchRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  switchLabel: { flex: 1, fontSize: 13, color: colors.text },
  hint: { fontSize: 12, color: colors.muted },
  thumbRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumbWrap: { position: "relative" },
  thumb: { width: 60, height: 60, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
  removeX: { position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, color: "#fff", textAlign: "center", fontSize: 11, lineHeight: 18 },
});
