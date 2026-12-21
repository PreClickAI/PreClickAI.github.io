import { MAX_IMAGE_BYTES, sniffImage } from "./image-validate";

export type QrKind = "url" | "text" | "wifi" | "contact" | "other";

// Payload types that are not web links. They go through the text check instead of the URL check.
const NON_WEB_SCHEMES = /^(tel|sms|smsto|mms|mmsto|mailto|geo|otpauth|bitcoin|ethereum|upi|matmsg|market):/i;

/** Decide how a decoded QR payload should be checked. Pure, never fetches anything. */
export function classifyQrPayload(raw: string): { kind: QrKind; value: string } {
  const value = raw.trim();
  if (/^wifi:/i.test(value)) return { kind: "wifi", value };
  if (/^(begin:vcard|mecard:|begin:vcalendar)/i.test(value)) return { kind: "contact", value };
  if (NON_WEB_SCHEMES.test(value)) return { kind: "other", value };
  // Any other scheme (http, https, javascript:, data:, file:...) is a link; the URL checks flag odd ones.
  if (/^[a-z][a-z0-9+.-]*:\S/i.test(value) && !/\s/.test(value)) return { kind: "url", value };
  // Bare domains such as "example.com/pay" or "www.example.com".
  if (!/\s/.test(value) && /^(www\.)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(value)) return { kind: "url", value };
  return { kind: "text", value };
}

/** Decode a QR code from raw RGBA pixels. Returns null when none is found. */
export async function decodeRgba(data: Uint8ClampedArray, width: number, height: number): Promise<string | null> {
  const { default: jsQR } = await import("jsqr");
  return jsQR(data, width, height, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

export const QR_ERRORS = {
  notFound: "No QR code found. Try a sharper, closer, well-lit picture where the whole code is visible.",
  unreadable: "Couldn't read that image.",
  badType: "Only PNG, JPEG, WebP or GIF images are supported.",
  tooBig: "Image must be under 5 MB.",
} as const;

/**
 * Browser only: decode a QR code from an uploaded picture, entirely on the device.
 * Resolves to the decoded text, or throws an Error with a user-facing message.
 */
export async function decodeQrFile(file: File): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error(QR_ERRORS.tooBig);
  if (!sniffImage(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) throw new Error(QR_ERRORS.badType);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(QR_ERRORS.unreadable);
  }
  try {
    // jsQR can miss a code at one size but find it at another, so try a few.
    for (const max of [1600, 800, 400]) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error(QR_ERRORS.unreadable);
      ctx.drawImage(bitmap, 0, 0, w, h);
      const found = await decodeRgba(ctx.getImageData(0, 0, w, h).data, w, h);
      if (found) return found;
    }
  } finally {
    bitmap.close();
  }
  throw new Error(QR_ERRORS.notFound);
}
