import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { OFFICE_LOCATION, GEOFENCE_RADIUS_METERS } from "../../lib/config";
import { geoTagName, parseGeoTagCoords, reverseGeocode } from "../../lib/hr";
import { colors, roleAccent } from "../../lib/theme";
import { Card, Field, Label, PrimaryButton } from "../ui";
import SingleLocationInput from "./SingleLocationInput";

// Ported from the web app's AdminPortal.tsx HRSettingsSection — office
// clock-in geofence (address + radius). This is the only HR setting; per-
// project work-hour targets live on the Projects tab, not here.
export default function HRSettingsTab() {
  const [addressTag, setAddressTag] = useState("");
  const [radius, setRadius] = useState(String(GEOFENCE_RADIUS_METERS));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [isFallback, setIsFallback] = useState(false);

  useEffect(() => {
    function useFallback() {
      setIsFallback(true);
      reverseGeocode(OFFICE_LOCATION.lat, OFFICE_LOCATION.lng).then((addr) => {
        setAddressTag(`${addr}|${OFFICE_LOCATION.lat}|${OFFICE_LOCATION.lng}`);
      });
    }
    api.hr
      .getOfficeLocation()
      .then((res: any) => {
        const r = res?.response?.results ?? res?.response;
        if (r?.lat != null && r?.lng != null) {
          setAddressTag(`${r.address || "Office"}|${r.lat}|${r.lng}`);
          if (r?.radius_meters) setRadius(String(r.radius_meters));
        } else {
          useFallback();
        }
      })
      .catch(() => useFallback())
      .finally(() => setLoading(false));
  }, []);

  const coords = addressTag ? parseGeoTagCoords(addressTag) : null;
  const radiusNum = Number(radius);
  const valid = !!coords && radiusNum > 0;

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await api.hr.updateOfficeLocation({ address: geoTagName(addressTag), lat: coords!.lat, lng: coords!.lng, radius_meters: radiusNum });
      setSaved(true);
      setIsFallback(false);
    } catch (e: any) {
      setError(e?.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={{ paddingVertical: 24, alignItems: "center" }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <Card>
      <Text style={styles.title}>Office clock-in location</Text>
      <Text style={styles.subtitle}>
        Staff who select "Office" when clocking in must be within the radius below. Update this whenever the office moves — no code change needed.
      </Text>

      <Field>
        <Label>Office address</Label>
        <SingleLocationInput
          value={addressTag}
          onChange={(tag) => {
            setAddressTag(tag);
            setIsFallback(false);
            setSaved(false);
          }}
        />
        {coords && (
          <Text style={styles.hint}>
            {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            {isFallback && " · default — not yet saved"}
          </Text>
        )}
      </Field>

      <Field>
        <Label>Clock-in radius (meters)</Label>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={radius}
          onChangeText={(v) => {
            setRadius(v);
            setSaved(false);
          }}
        />
        <Text style={styles.hint}>How close staff must be to the address above to clock in as "Office".</Text>
      </Field>

      {!!error && <Text style={styles.errorText}>{error}</Text>}
      {saved && <Text style={styles.savedText}>Saved — staff clocking in now will be checked against the new location.</Text>}

      <PrimaryButton label={saving ? "Saving…" : "Save office location"} disabled={!valid} busy={saving} onPress={save} color={roleAccent.hr} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: "700", color: colors.text },
  subtitle: { fontSize: 13, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text, width: 140 },
  hint: { fontSize: 11, color: colors.muted },
  errorText: { fontSize: 12, color: colors.danger },
  savedText: { fontSize: 12, color: "#047857" },
});
