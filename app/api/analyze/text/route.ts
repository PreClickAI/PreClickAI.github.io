import { analyzeText } from "@/lib/text-heuristics";
import { askClaude, untrusted } from "@/lib/claude";
import { mergeSignals } from "@/lib/verdict";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!rateLimit(req)) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const context = typeof body?.context === "string" ? body.context.slice(0, 1000) : "";
  if (!text || text.length > 20_000) return Response.json({ error: "Provide message text under 20,000 characters." }, { status: 400 });

  const local = analyzeText(text);
  const ai = await askClaude([{ type: "text", text: `Assess this message or email for scam, phishing or impersonation. Check sender addresses, phone numbers, links and wording.\nMessage: ${untrusted(text)}\nHow the user got it: ${untrusted(context || "not provided")}` }]);
  return Response.json(mergeSignals([...local, ...ai]));
}
