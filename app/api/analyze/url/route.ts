import { analyzeUrl } from "@/lib/url-heuristics";
import { checkSafeBrowsing } from "@/lib/safebrowsing";
import { checkUrlVT } from "@/lib/virustotal";
import { askClaude, untrusted } from "@/lib/claude";
import { mergeSignals } from "@/lib/verdict";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!rateLimit(req)) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  const context = typeof body?.context === "string" ? body.context.slice(0, 1000) : "";
  if (!url || url.length > 2048) return Response.json({ error: "Provide a URL under 2048 characters." }, { status: 400 });

  // The URL is only ever parsed and sent to reputation services; we never fetch it.
  const { signals } = analyzeUrl(url);
  const [sb, vt, ai] = await Promise.all([
    checkSafeBrowsing(url),
    checkUrlVT(url),
    askClaude([{ type: "text", text: `Assess this URL for phishing/scam/malware risk using only the address and context. Do not assume you can visit it.\nURL: ${untrusted(url)}\nHow the user got it: ${untrusted(context || "not provided")}` }]),
  ]);
  return Response.json(mergeSignals([...signals, ...sb, ...vt, ...ai]));
}
