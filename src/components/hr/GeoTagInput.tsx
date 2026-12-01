import React, { useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { geoTagName, GMAPS_KEY } from "../../lib/hr";
import { colors } from "../../lib/theme";

// Ported from the web app's AdminPortal.tsx GeoTagInput — Google Places API
// (New) autocomplete + place-details lookup, same hardcoded key.

interface Suggestion {
  description: string;
  placeId: string;
}

export default function GeoTagInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [inputVal, setInputVal] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [fetching, setFetching] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function search(q: string) {
    if (!q.trim()) {
      setSuggestions([]);
      setErrorMsg("");
      return;
    }
    setFetching(true);
    setErrorMsg("");
    try {
      const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": GMAPS_KEY },
        body: JSON.stringify({ input: q }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setSuggestions([]);
        setErrorMsg(data.error?.message || `Location search failed (${res.status}). Try again or enter the address manually.`);
        return;
      }
      setSuggestions(
        (data.suggestions ?? [])
          .map((s: any) => ({ description: s.placePrediction?.text?.text ?? "", placeId: s.placePrediction?.placeId ?? "" }))
          .filter((s: Suggestion) => s.description),
      );
    } catch {
      setSuggestions([]);
      setErrorMsg("Couldn't reach the location search service. Check your connection and try again.");
    } finally {
      setFetching(false);
    }
  }

  async function pick(s: Suggestion) {
    let tag = s.description;
    try {
      const res = await fetch(`https://places.googleapis.com/v1/places/${s.placeId}?fields=location&key=${GMAPS_KEY}`);
      const data = await res.json();
      const { latitude: lat, longitude: lng } = data.location ?? {};
      if (lat != null && lng != null) tag = `${s.description}|${lat}|${lng}`;
    } catch {
      // store name only if coords fail
    }
    if (!value.includes(tag)) onChange([...value, tag]);
    setInputVal("");
    setSuggestions([]);
  }

  return (
    <View>
      <View style={styles.chipRow}>
        {value.map((loc) => (
          <View key={loc} style={styles.chip}>
            <Text style={styles.chipText}>{geoTagName(loc)}</Text>
            <Text style={styles.removeX} onPress={() => onChange(value.filter((l) => l !== loc))}>
              ✕
            </Text>
          </View>
        ))}
      </View>
      <TextInput
        style={styles.input}
        placeholder={value.length === 0 ? "Search a location…" : "Add another…"}
        value={inputVal}
        onChangeText={(text) => {
          setInputVal(text);
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(() => search(text), 350);
        }}
      />
      {(fetching || suggestions.length > 0 || !!errorMsg) && (
        <View style={styles.suggestions}>
          {fetching && <ActivityIndicator color={colors.primary} style={{ padding: 10 }} />}
          {!fetching && !!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
          {suggestions.map((s) => (
            <Pressable key={s.placeId} style={styles.suggestionRow} onPress={() => pick(s)}>
              <Text style={styles.suggestionText}>{s.description}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 13, color: colors.text },
  removeX: { color: "#f87171", fontWeight: "700" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  suggestions: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, marginTop: 6, backgroundColor: "#fff", overflow: "hidden" },
  suggestionRow: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  suggestionText: { fontSize: 13, color: colors.text },
  errorText: { fontSize: 12, color: colors.danger, padding: 10 },
});
