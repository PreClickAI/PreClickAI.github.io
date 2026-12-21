import type { Signal } from "./verdict";

const VT = "https://www.virustotal.com/api/v3";

function fromStats(stats: Record<string, number> | undefined, what: string): Signal {
  const bad = (stats?.malicious ?? 0);
  const sus = (stats?.suspicious ?? 0);
  if (bad >= 3) return { source: "virustotal", level: "dangerous", message: `${bad} security vendors flag this ${what} as malicious.`, code: "vt.malicious" };
  if (bad + sus >= 1) return { source: "virustotal", level: "suspicious", message: `${bad + sus} security vendor(s) flag this ${what}.`, code: "vt.suspicious" };
  return { source: "virustotal", level: "safe", message: `No security vendors flag this ${what}.`, code: "vt.clean" };
}

/** Looks up an existing URL report. Never asks VirusTotal to scan/visit new URLs. Skipped without a key. */
export async function checkUrlVT(url: string): Promise<Signal[]> {
  const key = process.env.VIRUSTOTAL_API_KEY;
  if (!key) return [];
  try {
    const id = Buffer.from(url).toString("base64url");
    const res = await fetch(`${VT}/urls/${id}`, { headers: { "x-apikey": key }, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return [{ source: "virustotal", level: "safe", message: "VirusTotal has no record of this URL.", code: "vt.clean" }];
    if (!res.ok) return [];
    const data = await res.json();
    return [fromStats(data?.data?.attributes?.last_analysis_stats, "URL")];
  } catch {
    return [];
  }
}

export async function checkHashVT(sha256: string): Promise<Signal[]> {
  const key = process.env.VIRUSTOTAL_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(`${VT}/files/${sha256}`, { headers: { "x-apikey": key }, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return [{ source: "virustotal", level: "suspicious", message: "VirusTotal has never seen this file, so it can't be vouched for.", code: "vt.unknown-file" }];
    if (!res.ok) return [];
    const data = await res.json();
    return [fromStats(data?.data?.attributes?.last_analysis_stats, "file")];
  } catch {
    return [];
  }
}
