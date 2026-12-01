import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

// Mobile equivalent of the web app's Blob+anchor CSV download — writes to the
// app's document directory, then opens the native share sheet so the person
// can save or send the file.
export async function shareCsv(filename: string, csv: string): Promise<void> {
  const uri = `${FileSystem.documentDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, csv, { encoding: "utf8" });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text" });
  }
}
