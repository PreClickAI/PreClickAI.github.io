import { expect, it } from "vitest";
import { sniffImage } from "./image-validate";

it("detects real formats and rejects others", () => {
  expect(sniffImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toBe("image/png");
  expect(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(sniffImage(new TextEncoder().encode("MZ\x90\x00 not an image"))).toBeNull();
});
