import type { Signal } from "./verdict";

/** Google Safe Browsing v4 lookup. Skipped (returns []) when no key is set. */
export async function checkSafeBrowsing(url: string): Promise<Signal[]> {
  const key = process.env.SAFE_BROWSING_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: { clientId: "preclick", clientVersion: "0.1" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: [{ url }],
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { matches?: { threatType: string }[] };
    if (!data.matches?.length) return [{ source: "safebrowsing", level: "safe", message: "Not on Google Safe Browsing's threat lists.", code: "sb.clean" }];
    const types = [...new Set(data.matches.map((m) => m.threatType.toLowerCase().replace(/_/g, " ")))].join(", ");
    return [{ source: "safebrowsing", level: "dangerous", message: `Google Safe Browsing lists this URL (${types}).`, code: "sb.listed" }];
  } catch {
    return [];
  }
}
