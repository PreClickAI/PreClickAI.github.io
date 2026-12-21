import { aiConfigured, askClaude, untrusted } from "@/lib/claude";
import { mergeSignals } from "@/lib/verdict";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_IMAGE_BYTES, sniffImage } from "@/lib/image-validate";

export async function POST(req: Request) {
  if (!rateLimit(req, 10)) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  if (!aiConfigured())
    return Response.json({ error: "Image analysis is unavailable: the server has no AI provider key configured." }, { status: 503 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  const context = typeof form?.get("context") === "string" ? (form!.get("context") as string).slice(0, 1000) : "";
  if (!(file instanceof File)) return Response.json({ error: "Upload an image." }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return Response.json({ error: "Image must be under 5 MB." }, { status: 413 });

  // Held in memory only; never written to disk.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return Response.json({ error: "Only PNG, JPEG, WebP or GIF images are supported." }, { status: 415 });

  const signals = await askClaude([
    { type: "image", source: { type: "base64", media_type: type, data: Buffer.from(bytes).toString("base64") } },
    { type: "text", text: `Read all text in this screenshot/photo and assess it for scams, phishing or impersonation (fake sender, mismatched domains, urgency, payment requests). Also note visual cues that it may be AI-generated or edited; AI detection is probabilistic, so word those findings as "may" and rate "suspicious" at most unless there are other scam signs.\nHow the user got it: ${untrusted(context || "not provided")}` },
  ]);
  if (!signals.length) return Response.json({ error: "The analysis service didn't respond. Please try again." }, { status: 502 });
  return Response.json(mergeSignals(signals));
}
