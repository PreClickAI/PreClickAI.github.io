import { analyzeUrl } from "./url-heuristics";
import { mergeSignals, type Signal, type VerdictResult } from "./verdict";

type Snapshot = { checked: string | null; hosts: string[] };

export async function compareHost(host: string, list: Snapshot, now = Date.now()): Promise<Signal> {
  const when = Date.parse(list.checked ?? "");
  if (!Number.isFinite(when) || when > now + 3600000 || now - when > 48*3600000 ||
      !Array.isArray(list.hosts) || !list.hosts.length) throw new Error("Missing or outdated list");
  const data = new TextEncoder().encode(host.toLowerCase().replace(/\.$/,""));
  const hash = await crypto.subtle.digest("SHA-256", data);
  const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,"0")).join("");
  const day = new Date(when).toISOString().slice(0,10);
  return list.hosts.includes(key)
    ? { source:"phishunt", level:"suspicious", code:"url.feed", message:"This hostname appears in Phishunt’s "+day+" snapshot. One reported page can share a host with other sites. Verify the destination independently." }
    : { source:"phishunt", level:"safe", message:"No exact hostname match in Phishunt’s "+day+" snapshot. Coverage is limited." };
}

export async function checkReputation(address: string, result: VerdictResult) {
  const {host} = analyzeUrl(address);
  if (!host || /^[a-z][a-z0-9+.-]*:(?!\/\/)/i.test(address)) return result;
  let report: Signal;
  try {
    // Every visitor receives the same snapshot. Never place a user address in a request.
    const response = await fetch("/reputation.json", {
      referrerPolicy:"no-referrer", credentials:"omit", cache:"no-cache", signal:AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error();
    report = await compareHost(host, await response.json());
  } catch {
    report = { source:"phishunt", level:"safe", code:"url.unavailable", message:"The phishing list is unavailable or out of date. Only local address patterns were checked." };
  }
  return mergeSignals([...result.signals, report],result.score);
}
