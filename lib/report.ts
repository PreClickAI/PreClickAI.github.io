import type { HistoryEntry, HistoryKind } from "./history";
import { lessonFor } from "./lessons";

const KIND_LABEL: Record<HistoryKind, string> = { url: "Link", text: "Message", image: "Screenshot", file: "File", qr: "QR code" };
export const kindLabel = (k: HistoryKind) => KIND_LABEL[k];

/** A plain-text report a person can save, print or send to someone. */
export function formatReport(e: HistoryEntry): string {
  const v = e.verdict;
  const lines: string[] = [
    "PreClick report",
    "===============",
    `Checked: ${new Date(e.at).toLocaleString()}`,
    `Type: ${KIND_LABEL[e.kind]}`,
    `Item: ${e.label}`,
    ...(v.sha256 ? [`SHA-256: ${v.sha256}`] : []),
    "",
    `Verdict: ${v.level.toUpperCase()} (risk ${v.score}/100)`,
    `Advice: ${v.advice}`,
    "",
    "Warning signs:",
  ];
  const warnings = v.signals.filter((s) => s.level !== "safe");
  if (!warnings.length) lines.push("- None detected.");
  const taught = new Set<string>();
  for (const s of warnings) {
    lines.push(`- ${s.message}`);
    const lesson = lessonFor(s);
    if (lesson && !taught.has(lesson.title)) {
      taught.add(lesson.title);
      lines.push(`    Why it matters (${lesson.title}): ${lesson.why}`, `    How to spot it: ${lesson.spot}`);
    }
  }
  lines.push("", "Results are likelihoods, not guarantees. The item was analyzed, never opened.");
  return lines.join("\n");
}

export function exportJson(entries: HistoryEntry[], now = new Date()): string {
  return JSON.stringify({ app: "PreClick", exportedAt: now.toISOString(), entries }, null, 2);
}

export function reportFileName(e: HistoryEntry): string {
  const d = new Date(e.at).toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return `preclick-${e.kind}-${e.verdict.level}-${d}.txt`;
}
