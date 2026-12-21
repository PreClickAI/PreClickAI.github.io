import { z } from "zod";

export const LEVELS = ["safe", "suspicious", "dangerous"] as const;
export type Level = (typeof LEVELS)[number];

export const SignalSchema = z.object({
  source: z.string(), // e.g. "heuristics", "safebrowsing", "virustotal", "claude"
  level: z.enum(LEVELS),
  message: z.string(),
  code: z.string().optional(), // stable id used to look up a lesson, e.g. "url.http"
});
export type Signal = z.infer<typeof SignalSchema>;

export const VerdictSchema = z.object({
  level: z.enum(LEVELS),
  score: z.number().min(0).max(100), // likelihood of being malicious/scam
  reasons: z.array(z.string()),
  signals: z.array(SignalSchema),
  advice: z.string(),
});
export type Verdict = z.infer<typeof VerdictSchema>;

/** What the analyze routes return: a verdict, plus the file hash for file checks. */
export const VerdictResultSchema = VerdictSchema.extend({ sha256: z.string().optional() });
export type VerdictResult = z.infer<typeof VerdictResultSchema>;

const RANK: Record<Level, number> = { safe: 0, suspicious: 1, dangerous: 2 };
const MIN_SCORE: Record<Level, number> = { safe: 0, suspicious: 35, dangerous: 75 };

export function levelFromScore(score: number): Level {
  return score >= 75 ? "dangerous" : score >= 35 ? "suspicious" : "safe";
}

const ADVICE: Record<Level, string> = {
  safe: "No red flags found, but no check is perfect. Stay cautious with unexpected requests.",
  suspicious: "Don't click, reply or download yet. Verify through an official channel you find yourself.",
  dangerous: "Do not open, click, reply or download. Delete it and report it as phishing or spam.",
};

/** Merge signals: the worst signal wins; score is never below that level's floor. */
export function mergeSignals(signals: Signal[], baseScore = 0): Verdict {
  const worst = signals.reduce<Level>((w, s) => (RANK[s.level] > RANK[w] ? s.level : w), "safe");
  const score = Math.min(100, Math.max(baseScore, MIN_SCORE[worst]));
  const level = RANK[levelFromScore(score)] > RANK[worst] ? levelFromScore(score) : worst;
  const reasons = signals.filter((s) => s.level !== "safe").map((s) => s.message);
  return {
    level,
    score,
    reasons: reasons.length ? reasons : ["No warning signs detected."],
    signals,
    advice: ADVICE[level],
  };
}
