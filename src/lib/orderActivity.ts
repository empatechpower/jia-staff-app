// Ported from the web app's AdminPortal.tsx — order status progression,
// activity-log shape, and the extraData/summary builders shared verbatim by
// admin and salesperson (web duplicates this logic; mobile does not).

export interface OrderActivity {
  _id: string;
  order_id: string;
  status: string;
  actor_name: string;
  actor_email: string;
  summary: string;
  "Created Date": number;
}

export interface StatusTransitionData {
  siteVisitDate?: string;
  addressVerified?: boolean;
  correctedAddress?: string;
  siteVisitPhotos?: string[];
  inspectorName?: string;
  inspectionDate?: string;
  signedDO?: string[];
  completionPhotos?: string[];
}

export const ORDER_STATUSES = [
  { value: "Confirmed", label: "Order Confirmed" },
  { value: "Site Visit", label: "Site Visit" },
  { value: "Fabricating", label: "Fabricating" },
  { value: "Delivering", label: "Delivering" },
  { value: "Completed", label: "Completed" },
] as const;

export function isCurrentStatus(paidStatus: string | undefined, value: string): boolean {
  const val = value.toLowerCase().replace(" ", "_");
  const cur = (paidStatus ?? "").toLowerCase();
  return (
    cur === val ||
    cur === value.toLowerCase() ||
    (value === "Confirmed" && cur.replace(/[\s_]/g, "") === "orderconfirmed")
  );
}

export function buildExtraData(data?: StatusTransitionData): Record<string, string> {
  const extraData: Record<string, string> = {};
  if (data?.siteVisitDate) extraData.site_visit_date = data.siteVisitDate;
  if (data?.correctedAddress) extraData.corrected_address = data.correctedAddress;
  if (data?.siteVisitPhotos?.length) extraData.site_visit_photos = data.siteVisitPhotos.join(",");
  if (data?.inspectorName) extraData.inspector_name = data.inspectorName;
  if (data?.inspectionDate) extraData.inspection_date = data.inspectionDate;
  if (data?.signedDO?.length) extraData.signed_do = data.signedDO.join(",");
  if (data?.completionPhotos?.length) extraData.completion_photos = data.completionPhotos.join(",");
  return extraData;
}

export function buildActivitySummary(data?: StatusTransitionData): string {
  if (!data) return "";
  const parts: string[] = [];
  if (data.siteVisitDate) parts.push(`Visit date: ${data.siteVisitDate}`);
  if (data.addressVerified) parts.push("Address verified");
  if (data.correctedAddress) parts.push(`Address: ${data.correctedAddress}`);
  if (data.siteVisitPhotos?.length) parts.push(`${data.siteVisitPhotos.length} site visit photo(s) uploaded`);
  if (data.inspectorName) parts.push(`Inspector: ${data.inspectorName}`);
  if (data.inspectionDate) parts.push(`Inspection date: ${data.inspectionDate}`);
  if (data.signedDO?.length) parts.push(`${data.signedDO.length} signed DO file(s) uploaded`);
  if (data.completionPhotos?.length) parts.push(`${data.completionPhotos.length} completion photo(s) uploaded`);
  return parts.join(" · ");
}
