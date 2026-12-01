import React, { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { chooseFile, takePhoto } from "../../lib/pickFile";
import { uploadToCloudinary, validateFile, type PickedFile } from "../../lib/upload";
import {
  CHINESE_ZODIAC,
  DEFAULT_LEAVE_ENTITLEMENTS,
  STAFF_DEPARTMENT_OPTIONS,
  STAFF_PIC_OPTIONS,
  STAFF_ROLES_OPTIONS,
  staffMemberToPayload,
  validateStaffForm,
  type SalaryRecord,
  type StaffMember,
} from "../../lib/hr";
import { colors, roleAccent } from "../../lib/theme";
import { Card, Chip, Field, Label, PrimaryButton, SecondaryButton } from "../../components/ui";
import type { HRStackParamList } from "../../navigation.hr";

type Props = NativeStackScreenProps<HRStackParamList, "HRStaffForm">;

const BLANK: StaffMember = { _id: "", firstName: "", lastName: "", email: "" };

function LabeledInput({ label, value, onChange, error, placeholder }: { label: string; value?: string; onChange: (v: string) => void; error?: string; placeholder?: string }) {
  return (
    <Field error={error}>
      <Label>{label}</Label>
      <TextInput style={styles.input} placeholder={placeholder} value={value ?? ""} onChangeText={onChange} />
    </Field>
  );
}

function LabeledChips({ label, value, onChange, options }: { label: string; value?: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <Field>
      <Label>{label}</Label>
      <View style={styles.chipRow}>
        {options.map((o) => (
          <Chip key={o} label={o} selected={value === o} onPress={() => onChange(o)} />
        ))}
      </View>
    </Field>
  );
}

export default function HRStaffFormScreen({ navigation, route }: Props) {
  const mode = route.params?.staff ? "edit" : "create";
  const initial = route.params?.staff;
  const [form, setForm] = useState<StaffMember>(initial ?? BLANK);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [salaryYear, setSalaryYear] = useState(String(new Date().getFullYear()));
  const [salaryRows, setSalaryRows] = useState<SalaryRecord[]>(route.params?.salaryRecords ?? []);
  const [salarySaving, setSalarySaving] = useState(false);

  function set(key: keyof StaffMember) {
    return (v: string) => {
      setForm((f) => ({ ...f, [key]: v }));
      setErrors((e) => {
        if (!e[key]) return e;
        const { [key]: _removed, ...rest } = e;
        return rest;
      });
    };
  }

  async function handlePhoto(picker: () => Promise<PickedFile | null>) {
    const file = await picker();
    if (!file) return;
    const err = validateFile(file);
    if (err) return;
    setPhotoUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setForm((f) => ({ ...f, photo: url }));
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleSave() {
    const validationErrors = validateStaffForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;
    setSaving(true);
    setSaveError("");
    try {
      if (mode === "create") {
        const res: any = await api.hr.createStaff(staffMemberToPayload(form));
        const newStaffId = res?.response?.results?._id ?? Date.now().toString();
        try {
          await api.hr.createLeaveEntitlements(newStaffId, DEFAULT_LEAVE_ENTITLEMENTS);
        } catch {
          // non-fatal — HR can set entitlements manually from the Leave tab
        }
      } else {
        await api.hr.updateStaff(staffMemberToPayload(form));
      }
      navigation.goBack();
    } catch (e: any) {
      setSaveError(e?.message || "Failed to save staff. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function addSalaryRow() {
    setSalaryRows((prev) => [...prev, { _id: Date.now().toString(), staffId: form._id, date: "", basicSalary: "", advanceSalary: "", housingAllowance: "", levyRate: "", otherAllowance: "", remarks: "" }]);
  }
  function updateSalaryRow(id: string, key: keyof SalaryRecord, val: string) {
    setSalaryRows((prev) => prev.map((r) => (r._id === id ? { ...r, [key]: val } : r)));
  }
  function deleteSalaryRow(id: string) {
    setSalaryRows((prev) => prev.filter((r) => r._id !== id));
  }
  async function handleSaveSalary() {
    setSalarySaving(true);
    try {
      await api.hr.saveSalaryRecords(
        form._id,
        salaryRows.map((r) => ({
          salary_id: r._id,
          date: r.date,
          basic_salary: r.basicSalary,
          advance_salary: r.advanceSalary,
          housing_allowance: r.housingAllowance,
          levy_rate: r.levyRate,
          other_allowance: r.otherAllowance,
          remarks: r.remarks,
        })),
      );
    } finally {
      setSalarySaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.sectionTitle}>Basic Information</Text>
        <Field>
          <Label>Photo</Label>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {form.photo && <Image source={{ uri: form.photo }} style={styles.photo} />}
            <View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <SecondaryButton label={photoUploading ? "Uploading…" : "Take Photo"} onPress={() => handlePhoto(takePhoto)} />
              </View>
              <View style={{ flex: 1 }}>
                <SecondaryButton label="Choose Photo" onPress={() => handlePhoto(chooseFile)} />
              </View>
            </View>
          </View>
        </Field>
        <LabeledInput label="First Name" placeholder="Enter a name" value={form.firstName} onChange={set("firstName")} error={errors.firstName} />
        <LabeledInput label="Last Name" placeholder="Enter a name" value={form.lastName} onChange={set("lastName")} error={errors.lastName} />
        <LabeledInput label="Email" placeholder="Enter an email" value={form.email} onChange={set("email")} error={errors.email} />
        <LabeledInput label="Working Days" placeholder="5" value={form.workingDays} onChange={set("workingDays")} error={errors.workingDays} />
        <LabeledInput label="Date of Birth" placeholder="DD/MM/YYYY" value={form.dateOfBirth} onChange={set("dateOfBirth")} error={errors.dateOfBirth} />
        <LabeledChips label="Chinese Zodiac" value={form.chineseZodiac} onChange={set("chineseZodiac")} options={CHINESE_ZODIAC} />
        <LabeledInput label="Nationality" value={form.nationality} onChange={set("nationality")} />
        <LabeledInput label="IC Number" value={form.icNumber} onChange={set("icNumber")} />
        <LabeledInput label="Passport Number" value={form.passportNumber} onChange={set("passportNumber")} />
        <LabeledInput label="Passport Expiry Date" placeholder="DD/MM/YYYY" value={form.passportExpiryDate} onChange={set("passportExpiryDate")} error={errors.passportExpiryDate} />
        <LabeledInput label="CSOC Number" value={form.csocNumber} onChange={set("csocNumber")} />
        <LabeledInput label="CSOC Expiry Date" placeholder="DD/MM/YYYY" value={form.csocExpiryDate} onChange={set("csocExpiryDate")} error={errors.csocExpiryDate} />
        <LabeledInput label="Address" value={form.address} onChange={set("address")} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Contact Information</Text>
        <LabeledInput label="Singapore Number" value={form.singaporeNumber} onChange={set("singaporeNumber")} />
        <LabeledInput label="Other Country Number" value={form.otherCountryNumber} onChange={set("otherCountryNumber")} />
        <LabeledInput label="Whatsapp Number" value={form.whatsappNumber} onChange={set("whatsappNumber")} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Salary Information</Text>
        <LabeledInput label="Basic Salary (Monthly)" placeholder="3000" value={form.basicSalary} onChange={set("basicSalary")} error={errors.basicSalary} />
        <LabeledInput label="SDL" placeholder="11.20" value={form.sdl} onChange={set("sdl")} error={errors.sdl} />
        <LabeledInput label="CPF Contribution" placeholder="500" value={form.cpfContribution} onChange={set("cpfContribution")} error={errors.cpfContribution} />
        <LabeledInput label="Housing Allowance" value={form.housingAllowance} onChange={set("housingAllowance")} error={errors.housingAllowance} />
        <LabeledInput label="Transport Allowance" value={form.transportAllowance} onChange={set("transportAllowance")} error={errors.transportAllowance} />
        <LabeledInput label="Variable Allowance" value={form.variableAllowance} onChange={set("variableAllowance")} error={errors.variableAllowance} />
        <LabeledInput label="Other Allowance" value={form.otherAllowance} onChange={set("otherAllowance")} error={errors.otherAllowance} />
        <LabeledInput label="Levy Rate" value={form.levyRate} onChange={set("levyRate")} error={errors.levyRate} />
        <LabeledInput label="OT Basic Rate" value={form.otBasicRate} onChange={set("otBasicRate")} error={errors.otBasicRate} />
        <LabeledInput label="Sunday Rate" value={form.sundayRate} onChange={set("sundayRate")} error={errors.sundayRate} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Bank Information</Text>
        <LabeledInput label="Bank" value={form.bank} onChange={set("bank")} />
        <LabeledInput label="A/C Number" value={form.accountNumber} onChange={set("accountNumber")} />
        <LabeledInput label="Full Name" value={form.accountName} onChange={set("accountName")} />
        <LabeledInput label="Type" placeholder="Savings / Current" value={form.accountType} onChange={set("accountType")} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Hiring Information</Text>
        <LabeledInput label="Confirmation Date" placeholder="DD/MM/YYYY" value={form.confirmationDate} onChange={set("confirmationDate")} error={errors.confirmationDate} />
        <LabeledInput label="Joined Date" placeholder="DD/MM/YYYY" value={form.joinedDate} onChange={set("joinedDate")} error={errors.joinedDate} />
        <LabeledInput label="Resigned Date" placeholder="DD/MM/YYYY" value={form.resignedDate} onChange={set("resignedDate")} error={errors.resignedDate} />
        <LabeledInput label="Designation" value={form.designation} onChange={set("designation")} />
        <LabeledChips label="Role" value={form.staffRole} onChange={set("staffRole")} options={STAFF_ROLES_OPTIONS} />
        <LabeledChips label="PIC" value={form.pic} onChange={set("pic")} options={STAFF_PIC_OPTIONS} />
        <LabeledChips label="Department" value={form.department} onChange={set("department")} options={STAFF_DEPARTMENT_OPTIONS} />
        <LabeledInput label="Work Permit Number" value={form.workPermitNumber} onChange={set("workPermitNumber")} />
        <LabeledInput label="FIN Number" value={form.finNumber} onChange={set("finNumber")} />
        <LabeledInput label="WP Application Date" placeholder="DD/MM/YYYY" value={form.wpApplicationDate} onChange={set("wpApplicationDate")} error={errors.wpApplicationDate} />
        <LabeledInput label="WP Expiry Date" placeholder="DD/MM/YYYY" value={form.wpExpiryDate} onChange={set("wpExpiryDate")} error={errors.wpExpiryDate} />
      </Card>

      {!!saveError && <Text style={styles.errorText}>{saveError}</Text>}
      <PrimaryButton label={saving ? "Saving…" : mode === "create" ? "Create New Staff" : "Save Staff Details"} busy={saving || photoUploading} onPress={handleSave} color={roleAccent.hr} />

      {mode === "edit" && (
        <Card>
          <View style={styles.salaryHeader}>
            <Text style={styles.sectionTitle}>Salary History</Text>
            <TextInput style={styles.yearInput} value={salaryYear} onChangeText={setSalaryYear} keyboardType="numeric" />
          </View>
          {salaryRows.length === 0 && <Text style={styles.muted}>No salary records. Tap "Add Row" to add one.</Text>}
          {salaryRows.map((row) => (
            <View key={row._id} style={styles.salaryRow}>
              <TextInput style={styles.input} placeholder="Date (YYYY-MM-DD)" value={row.date} onChangeText={(v) => updateSalaryRow(row._id, "date", v)} />
              <TextInput style={styles.input} placeholder="Basic Salary" value={row.basicSalary} onChangeText={(v) => updateSalaryRow(row._id, "basicSalary", v)} />
              <TextInput style={styles.input} placeholder="Advance Salary" value={row.advanceSalary ?? ""} onChangeText={(v) => updateSalaryRow(row._id, "advanceSalary", v)} />
              <TextInput style={styles.input} placeholder="Housing Allowance" value={row.housingAllowance ?? ""} onChangeText={(v) => updateSalaryRow(row._id, "housingAllowance", v)} />
              <TextInput style={styles.input} placeholder="Levy Rate" value={row.levyRate ?? ""} onChangeText={(v) => updateSalaryRow(row._id, "levyRate", v)} />
              <TextInput style={styles.input} placeholder="Other Allowance" value={row.otherAllowance ?? ""} onChangeText={(v) => updateSalaryRow(row._id, "otherAllowance", v)} />
              <TextInput style={styles.input} placeholder="Remarks" value={row.remarks ?? ""} onChangeText={(v) => updateSalaryRow(row._id, "remarks", v)} />
              <SecondaryButton label="Delete row" onPress={() => deleteSalaryRow(row._id)} />
            </View>
          ))}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="+ Add Row" onPress={addSalaryRow} />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton label={salarySaving ? "Saving…" : "Save Salary Information"} onPress={handleSaveSalary} />
            </View>
          </View>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: colors.text },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  photo: { width: 48, height: 48, borderRadius: 24 },
  errorText: { fontSize: 12, color: colors.danger },
  muted: { fontSize: 12, color: colors.muted },
  salaryHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  yearInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, color: colors.text, width: 80 },
  salaryRow: { gap: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, marginTop: 6 },
});
