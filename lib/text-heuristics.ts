import { analyzeUrl } from "./url-heuristics";
import type { Signal } from "./verdict";

const PATTERNS: [RegExp, Signal["level"], string, string][] = [
  [/\b(urgent|immediately|act now|within \d+ ?(hours?|minutes?)|final notice|last warning)\b/i, "suspicious", "Uses urgency or deadlines to pressure you.", "text.urgency"],
  [/\b(account (has been )?(suspended|locked|compromised|limited)|unusual (sign.?in|activity)|verify your (account|identity))\b/i, "suspicious", "Claims a problem with your account to get you to act.", "text.account-problem"],
  [/\b(gift ?cards?|wire transfer|bitcoin|crypto(currency)?|western union|zelle)\b/i, "suspicious", "Mentions hard-to-reverse payment methods.", "text.payment"],
  [/\b(one.?time (code|passcode)|otp|verification code|\bpin\b|password|ssn|social security)\b/i, "suspicious", "Asks about codes, passwords or ID numbers. Legitimate companies don't request these by message.", "text.credentials"],
  [/\b(you('ve| have)? (won|been selected)|claim your (prize|reward)|inheritance|lottery)\b/i, "suspicious", "Offers a prize or windfall you didn't expect.", "text.prize"],
  [/\b(do not (tell|share)|keep this (secret|confidential)|don'?t tell anyone)\b/i, "suspicious", "Asks you to keep it secret.", "text.secrecy"],
];

/** Local checks on pasted message text; also runs every link through the URL heuristics. */
export function analyzeText(text: string): Signal[] {
  const signals: Signal[] = [];
  for (const [re, level, message, code] of PATTERNS) if (re.test(text)) signals.push({ source: "heuristics", level, message, code });

  const urls = [...new Set(text.match(/\bhttps?:\/\/[^\s<>"')]+|\bwww\.[^\s<>"')]+/gi) ?? [])].slice(0, 10);
  for (const u of urls) {
    for (const s of analyzeUrl(u).signals) if (s.level !== "safe") signals.push({ ...s, message: `Link ${u}: ${s.message}` });
  }
  if (signals.length >= 3 && !signals.some((s) => s.level === "dangerous"))
    signals.push({ source: "heuristics", level: "dangerous", message: "Several scam warning signs appear together.", code: "text.combo" });
  if (!signals.length) signals.push({ source: "heuristics", level: "safe", message: "No common scam phrases or bad links found.", code: "text.clean" });
  return signals;
}
