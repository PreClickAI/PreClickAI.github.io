import type { Signal } from "./verdict";

const BRANDS = [
  "paypal", "apple", "google", "microsoft", "amazon", "netflix", "facebook",
  "instagram", "whatsapp", "binance", "coinbase", "chase", "wellsfargo",
  "bankofamerica", "dhl", "fedex", "ups", "usps", "irs", "dropbox", "linkedin",
];
const BAD_TLDS = new Set(["zip", "mov", "xyz", "top", "click", "country", "gq", "tk", "ml", "cf", "work", "support", "rest", "icu"]);
const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "cutt.ly", "rb.gy", "shorturl.at"]);

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const LEET: Record<string, string> = { "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "$": "s" };
const unleet = (s: string) => s.replace(/[01345 7$]/g, (c) => LEET[c] ?? c);

/** Pure local checks. Never makes a network request to the URL. */
export function analyzeUrl(raw: string): { signals: Signal[]; host: string | null } {
  const signals: Signal[] = [];
  const add = (level: Signal["level"], message: string, code?: string) => signals.push({ source: "heuristics", level, message, code });

  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw.trim()) ? raw.trim() : `http://${raw.trim()}`);
  } catch {
    add("suspicious", "This isn't a valid web address.", "url.invalid");
    return { signals, host: null };
  }
  if (!/^https?:$/.test(u.protocol)) add("dangerous", `Unusual link type "${u.protocol}" can run code or open apps.`, "url.scheme");
  if (u.protocol === "http:") add("suspicious", "Connection is not encrypted (http, not https).", "url.http");
  if (u.username || u.password) add("dangerous", "Contains a username/@ trick that hides the real destination.", "url.userinfo");

  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) add("suspicious", "Uses a raw IP address instead of a domain name.", "url.ip");

  const labels = host.split(".");
  const tld = labels[labels.length - 1];
  const base = labels.length >= 2 ? labels[labels.length - 2] : labels[0];
  if (labels.some((l) => l.startsWith("xn--"))) add("dangerous", "Domain uses punycode and may impersonate another site with look-alike characters.", "url.punycode");
  if (BAD_TLDS.has(tld)) add("suspicious", `The ".${tld}" extension is frequently abused for scams.`, "url.badtld");
  if (labels.length > 4) add("suspicious", "Unusually many subdomains, a common way to disguise the real domain.", "url.subdomains");
  if (SHORTENERS.has(host)) add("suspicious", "Link shortener hides the real destination.", "url.shortener");

  const registrable = labels.slice(-2).join(".");
  for (const brand of BRANDS) {
    const exact = base === brand;
    const simple = unleet(base.replace(/-/g, ""));
    const lookalike = !exact && (levenshtein(simple, brand) <= 1 && brand.length >= 5 || (simple.includes(brand) && base !== brand));
    if (lookalike) {
      add("dangerous", `"${registrable}" looks like an imitation of ${brand}.`, "url.lookalike");
      break;
    }
    if (!exact && labels.slice(0, -2).some((l) => l.includes(brand))) {
      add("dangerous", `"${brand}" appears in a subdomain of a different site (${registrable}).`, "url.brand-subdomain");
      break;
    }
  }
  if (/(login|verify|secure|update|account|wallet|billing)/.test(u.pathname + u.hostname) && signals.every((s) => s.level === "safe"))
    add("suspicious", "Contains credential/account keywords. Make sure you reached it from an official source.", "url.keywords");

  if (signals.length === 0) add("safe", "No suspicious patterns in the address itself.", "url.clean");
  return { signals, host };
}
