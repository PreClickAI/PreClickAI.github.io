import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { classifyQrPayload, decodeRgba } from "./qr";

/** Rasterize a QR code into RGBA pixels, like a screenshot of one would be. */
function raster(text: string, { scale = 6, quiet = 4, invert = false }: { scale?: number; quiet?: number; invert?: boolean } = {}) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const size = (n + quiet * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const mx = Math.floor(x / scale) - quiet;
      const my = Math.floor(y / scale) - quiet;
      const dark = mx >= 0 && my >= 0 && mx < n && my < n && qr.modules.get(mx, my) === 1;
      const v = dark !== invert ? 0 : 255;
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  return { data, size };
}

describe("decodeRgba", () => {
  const url = "http://paypa1-secure-login.xyz/verify?acct=1";
  it("decodes a plain QR code", async () => {
    const { data, size } = raster(url);
    expect(await decodeRgba(data, size, size)).toBe(url);
  });
  it("decodes small and large renderings", async () => {
    for (const scale of [2, 3, 12]) {
      const { data, size } = raster("https://github.com", { scale });
      expect(await decodeRgba(data, size, size), `scale ${scale}`).toBe("https://github.com");
    }
  });
  it("decodes an inverted (light on dark) code", async () => {
    const { data, size } = raster(url, { invert: true });
    expect(await decodeRgba(data, size, size)).toBe(url);
  });
  it("decodes non-URL payloads", async () => {
    const wifi = "WIFI:T:WPA;S:Cafe;P:secret123;;";
    const { data, size } = raster(wifi);
    expect(await decodeRgba(data, size, size)).toBe(wifi);
  });
  it("returns null for a blank image", async () => {
    const data = new Uint8ClampedArray(100 * 100 * 4).fill(255);
    expect(await decodeRgba(data, 100, 100)).toBeNull();
  });
});

describe("classifyQrPayload", () => {
  const kind = (s: string) => classifyQrPayload(s).kind;
  it("treats web addresses as urls", () => {
    expect(kind("https://example.com/a")).toBe("url");
    expect(kind("http://paypa1.xyz")).toBe("url");
    expect(kind("www.example.com")).toBe("url");
    expect(kind("example.com/pay?id=1")).toBe("url");
  });
  it("sends dangerous schemes to the url check, which flags them", () => {
    expect(kind("javascript:alert(1)")).toBe("url");
    expect(kind("data:text/html,<script>x</script>")).toBe("url");
    expect(kind("file:///etc/passwd")).toBe("url");
  });
  it("recognizes non-web payloads", () => {
    expect(kind("WIFI:T:WPA;S:Cafe;P:x;;")).toBe("wifi");
    expect(kind("BEGIN:VCARD\nFN:A")).toBe("contact");
    for (const s of ["tel:+15551234", "SMSTO:555:hi", "mailto:a@b.com", "otpauth://totp/x?secret=A", "bitcoin:bc1xyz"]) expect(kind(s), s).toBe("other");
  });
  it("falls back to text", () => {
    expect(kind("Pay me 50 dollars")).toBe("text");
    expect(kind("hello")).toBe("text");
  });
  it("trims", () => expect(classifyQrPayload("  https://a.com \n").value).toBe("https://a.com"));
});
