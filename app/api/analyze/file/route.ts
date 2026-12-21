import { createHash } from "node:crypto";
import { analyzeFile, MAX_FILE_BYTES } from "@/lib/file-heuristics";
import { checkHashVT } from "@/lib/virustotal";
import { mergeSignals } from "@/lib/verdict";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!rateLimit(req, 10)) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Upload a file." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return Response.json({ error: "File must be under 20 MB." }, { status: 413 });

  // Held in memory only. Never written to disk, executed or forwarded; only its SHA-256 goes to VirusTotal.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const local = analyzeFile(file.name, bytes);
  const vt = await checkHashVT(sha256);

  const decided = local.some((s) => s.level === "dangerous") || vt.length > 0;
  if (!decided)
    return Response.json({ error: "Can't fully check this file: no VirusTotal key is configured and local checks found nothing conclusive." }, { status: 503 });

  const verdict = mergeSignals([...local, ...vt]);
  return Response.json({ ...verdict, sha256 });
}
