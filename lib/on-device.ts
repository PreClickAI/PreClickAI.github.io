import { analyzeFile } from "./file-heuristics";
import { analyzeText } from "./text-heuristics";
import { analyzeUrl } from "./url-heuristics";
import { MAX_IMAGE_BYTES, sniffImage } from "./image-validate";
import { mergeSignals, type VerdictResult } from "./verdict";

export function checkWords(kind: "url" | "text", value: string) {
  const text = value.trim();
  if (!text) throw new Error("Add something to check first.");
  if (kind === "text") {
    if (text.length > 20000) throw new Error("Use a message under 20,000 characters.");
    return mergeSignals(analyzeText(text));
  }
  if (text.length > 2048) throw new Error("Use a shorter address (up to 2,048 characters).");
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text) && (!text.includes(".") || /\s/.test(text))) {
    throw new Error("Paste a complete web address, such as example.com.");
  }
  return mergeSignals(analyzeUrl(text).signals);
}

export async function checkFile(file: File, progress: (message: string) => void): Promise<VerdictResult> {
  if (!file.size) throw new Error("That file is empty. Choose another file.");
  if (file.size > 500 * 1024 * 1024) throw new Error("Choose a file up to 500 MB.");
  const { sha256 } = await import("@noble/hashes/sha2.js");
  const { bytesToHex } = await import("@noble/hashes/utils.js");
  const data = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const signals = analyzeFile(file.name, data);
  const hash = sha256.create();
  const chunk = 1024 * 1024;
  for (let offset = 0; offset < file.size; offset += chunk) {
    const end = Math.min(offset + chunk, file.size);
    hash.update(new Uint8Array(await file.slice(offset, end).arrayBuffer()));
    if (file.size > 8 * chunk) progress(`Fingerprinting · ${Math.floor(end / file.size * 100)}%`);
  }
  signals.push({ source: "device", level: "safe", message: "PreClick checked the file name and header and calculated its fingerprint. This check does not scan for viruses." });
  const verdict = mergeSignals(signals);
  if (verdict.level === "safe") verdict.advice = "Only the file name and header were checked. Scan it with your antivirus before opening.";
  return { ...verdict, sha256: bytesToHex(hash.digest()) };
}

export async function checkScreenshot(file: File, progress: (message: string) => void) {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Choose a screenshot up to 5 MB.");
  if (!sniffImage(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) throw new Error("Choose a PNG, JPEG, GIF, or WebP image.");
  progress("Preparing text reader…");
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, 2600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot read the screenshot.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  const { createWorker, OEM } = await import("tesseract.js");
  const base = location.origin + "/ocr";
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: base + "/worker.min.js", corePath: base, langPath: base,
    logger: (event) => {
      if (event.status === "recognizing text") progress(`Reading text · ${Math.round(event.progress * 100)}%`);
    },
  });
  try {
    const { data } = await worker.recognize(canvas);
    if (data.confidence < 35 || !/[a-z]{2}/i.test(data.text)) {
      throw new Error("Couldn’t read enough text. Try a clearer English screenshot or paste the message.");
    }
    const verdict = checkWords("text", data.text.replace(/\s+/g, " "));
    verdict.signals.push({ source: "device", level: "safe", message: "Only recognized English text was checked. Visual clues and unreadable text may be missed." });
    return verdict;
  } finally {
    await worker.terminate();
  }
}
