import { describe, expect, it } from "vitest";
import { checkFile, checkWords } from "./on-device";
import { createHash } from "node:crypto";

describe("on-device checks", () => {
  it("checks links and pasted messages without a server", () => {
    expect(checkWords("url", "https://example.com").level).toBe("safe");
    expect(checkWords("url", "http://example.com/login").level).toBe("suspicious");
    expect(checkWords("text", "Urgent! Verify your account with your password.").level).toBe("dangerous");
    expect(() => checkWords("url", "some words")).toThrow();
    expect(() => checkWords("text", "  ")).toThrow();
  });
  it("preserves a full fingerprint across chunk boundaries and flags misleading names", async () => {
    const data = new Uint8Array(2 ** 20 + 5).fill(42);
    const result = await checkFile(new File([data], "report.pdf.exe"), () => {});
    expect(result.level).toBe("dangerous");
    expect(result.sha256).toBe(createHash("sha256").update(data).digest("hex"));
  });
  it("explains the limits of file checks", async () => {
    const result = await checkFile(new File(["Hello"], "note.txt"), () => {});
    expect(result.advice).toContain("antivirus");
    await expect(checkFile(new File([], "empty"), () => {})).rejects.toThrow("empty");
  });
});
