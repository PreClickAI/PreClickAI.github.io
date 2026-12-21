export type ImageType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Identify by magic bytes, not the client-supplied MIME type. */
export function sniffImage(b: Uint8Array): ImageType | null {
  const eq = (o: number, s: number[]) => s.every((v, i) => b[o + i] === v);
  if (eq(0, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (eq(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (eq(0, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (eq(0, [0x52, 0x49, 0x46, 0x46]) && eq(8, [0x57, 0x45, 0x42, 0x50])) return "image/webp";
  return null;
}
