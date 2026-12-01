import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import { chooseFile } from "../../lib/pickFile";
import { uploadToCloudinary, validateFile, type PickedFile } from "../../lib/upload";
import { StepHeader, RadioPill, FieldLabel, ErrorText, PrimaryButton } from "../../components/shop/ui";
import type { ShopStackParamList } from "../../navigation.shop";

type Props = NativeStackScreenProps<ShopStackParamList, "PropertyDetails">;

const PROPERTY_TYPES = ["BTO", "Resale", "Condo", "Landed"] as const;

// Same five fields + floorplan the web app's NewProjectPage collects, same
// validation rules, same create-vs-update branching off an existing project.
export default function PropertyDetailsScreen({ navigation }: Props) {
  const { setPropertyInfo, setNumberOfRooms } = useShop();
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [existingProjectId, setExistingProjectId] = useState("");
  const [propertyType, setPropertyType] = useState<string>("BTO");
  const [ownership, setOwnership] = useState<"own" | "rented">("own");
  const [zipCode, setZipCode] = useState("");
  const [unit, setUnit] = useState("");
  const [numRooms, setNumRooms] = useState("");
  const [keyDate, setKeyDate] = useState("");
  const [floorplanFile, setFloorplanFile] = useState<PickedFile | null>(null);
  const [floorplanUrl, setFloorplanUrl] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    Promise.all([api.shop.projects.getUserProject(), api.shop.projects.getPaidProjects()])
      .then(([res, paidRes]: any[]) => {
        const project = res?.response?.results;
        if (!project || !mounted.current) return;
        // getUserProject can keep returning the same row after it's been paid for —
        // the web app has no guard against this either. Cross-check against paid
        // orders so we never silently resume configuring an already-paid project.
        const paidIds = new Set((paidRes?.response?.results ?? []).map((o: any) => o._id));
        if (project._id && paidIds.has(project._id)) return;
        setExistingProjectId(project._id ?? "");
        setPropertyType(project.Property_Type_Text || "BTO");
        setOwnership(project.propertyOwner === "rented" ? "rented" : "own");
        setZipCode(project.postalCode ?? "");
        setUnit(project.unit ?? "");
        setNumRooms(project.roomNumber != null ? String(project.roomNumber) : "");
        setKeyDate(project.keyCollectionDate ?? "");
        if (project.floorPlan) setFloorplanUrl(project.floorPlan);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted.current) setLoadingExisting(false);
      });
    return () => {
      mounted.current = false;
    };
  }, []);

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!/^\d{6}$/.test(zipCode)) e.zipCode = "Please enter a valid 6-digit postal code.";
    if (!unit.trim()) e.unit = "Unit number is required.";
    const n = parseInt(numRooms, 10);
    if (isNaN(n) || n < 1 || n > 10) e.numRooms = "Number of rooms must be between 1 and 10.";
    if (!floorplanFile && !floorplanUrl) e.floorPlan = "Floor plan is required.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function pickFloorplan() {
    const picked = await chooseFile();
    if (!picked) return;
    const bad = validateFile(picked);
    if (bad) {
      setErrors((prev) => ({ ...prev, floorPlan: bad }));
      return;
    }
    setFloorplanFile(picked);
    setFloorplanUrl("");
    setErrors((prev) => {
      const next = { ...prev };
      delete next.floorPlan;
      return next;
    });
  }

  function buildPayload(url: string): FormData {
    const fd = new FormData();
    fd.append("propertyType", propertyType);
    fd.append("propertyOwner", ownership);
    fd.append("postalCode", zipCode);
    fd.append("unit", unit);
    fd.append("roomNumber", numRooms);
    if (keyDate) fd.append("keyCollectionDate", keyDate);
    if (url) fd.append("floorPlan", url);
    return fd;
  }

  async function submit() {
    if (!validate() || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      let uploadedUrl = floorplanUrl;
      if (floorplanFile) uploadedUrl = await uploadToCloudinary(floorplanFile);

      let projectId = existingProjectId;
      if (!projectId) {
        const createRes: any = await api.shop.projects.create(buildPayload(uploadedUrl));
        projectId = createRes?.response?.project_id ?? "";
      } else {
        await api.shop.projects.update(projectId, buildPayload(uploadedUrl));
      }

      setPropertyInfo({ projectId, propertyType, ownership, zipCode, unit, keyDate });
      setNumberOfRooms(parseInt(numRooms, 10));
      navigation.navigate("AreaSelection");
    } catch (e: any) {
      setSubmitError(e?.message ?? "Could not save your property details. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingExisting) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={brand.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <StepHeader current={1} total={4} />
      <Text style={styles.title}>Tell us about your property</Text>
      <Text style={styles.subtitle}>We'll use this information to tailor our recommendations for your space.</Text>

      <FieldLabel>Property type</FieldLabel>
      <View style={styles.pillRow}>
        {PROPERTY_TYPES.map((opt) => (
          <RadioPill key={opt} label={opt} selected={propertyType === opt} onPress={() => setPropertyType(opt)} />
        ))}
      </View>

      <FieldLabel>Is this your property?</FieldLabel>
      <View style={styles.pillRow}>
        <RadioPill label="Own Property" selected={ownership === "own"} onPress={() => setOwnership("own")} />
        <RadioPill label="Rented Property" selected={ownership === "rented"} onPress={() => setOwnership("rented")} />
      </View>

      <View style={styles.row}>
        <View style={styles.half}>
          <FieldLabel>Home zip code</FieldLabel>
          <TextInput
            style={styles.input}
            value={zipCode}
            onChangeText={setZipCode}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="6-digit postal code"
            placeholderTextColor={brand.faint}
          />
          <ErrorText>{errors.zipCode}</ErrorText>
        </View>
        <View style={styles.half}>
          <FieldLabel>Home unit</FieldLabel>
          <TextInput
            style={styles.input}
            value={unit}
            onChangeText={setUnit}
            placeholder="#00-00"
            placeholderTextColor={brand.faint}
          />
          <ErrorText>{errors.unit}</ErrorText>
        </View>
      </View>

      <FieldLabel>Number of rooms</FieldLabel>
      <TextInput
        style={styles.input}
        value={numRooms}
        onChangeText={setNumRooms}
        keyboardType="number-pad"
        placeholder="1-10"
        placeholderTextColor={brand.faint}
      />
      <ErrorText>{errors.numRooms}</ErrorText>

      <FieldLabel>Key collection date (optional)</FieldLabel>
      <TextInput
        style={styles.input}
        value={keyDate}
        onChangeText={setKeyDate}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={brand.faint}
      />

      <FieldLabel>Upload floorplan</FieldLabel>
      <Pressable style={styles.uploadBox} onPress={pickFloorplan}>
        <Text style={styles.uploadText}>
          {floorplanFile ? floorplanFile.name : floorplanUrl ? "Existing file uploaded — tap to replace" : "Choose a file…"}
        </Text>
      </Pressable>
      <ErrorText>{errors.floorPlan}</ErrorText>

      {!!submitError && <Text style={styles.submitError}>{submitError}</Text>}

      <View style={{ marginTop: 20 }}>
        <PrimaryButton label="Next: Select Area" onPress={submit} busy={submitting} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "700", color: brand.dark, marginBottom: 6 },
  subtitle: { fontSize: 14, color: brand.muted, marginBottom: 20 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  row: { flexDirection: "row", gap: 12, marginBottom: 16 },
  half: { flex: 1 },
  input: { backgroundColor: "#ECECEC", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: brand.text, marginBottom: 16 },
  uploadBox: { backgroundColor: "#ECECEC", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 14, marginBottom: 4 },
  uploadText: { fontSize: 14, color: "#878787" },
  submitError: { color: brand.danger, fontSize: 13, marginTop: 12, textAlign: "center" },
});
