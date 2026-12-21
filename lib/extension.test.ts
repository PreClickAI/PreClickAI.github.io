import { describe, expect, it } from "vitest";
import { assess, browserAllows } from "../extension/rules.mjs";

describe("PreClick download pre-check", () => {
  const url = "https://example.org/download/";
  it("leaves ordinary HTTPS transfers alone", () => {
    expect(assess({ url: url + "picture.png" }).score).toBe(0);
  });
  it("catches a misleading name before the final path is known", () => {
    expect(assess({ url: url + "invoice.pdf%2Eexe" }).score).toBe(4);
    expect(assess({ url, filename: "invoice.pdf.exe" }).score).toBe(4);
    expect(assess({ url, filename: "setup.msi" }).score).toBe(3);
  });
  it("uses the final address and excludes private query data from the explanation", () => {
    const result = assess({ url, finalUrl: "http://example.org/demo.txt?ref=private" });
    expect(result.score).toBe(2);
    expect(JSON.stringify(result)).not.toContain("private");
  });
  it("leaves blocked and uncertain transfers under browser control", () => {
    for (const danger of ["dangerous", "uncommon", "sensitiveContentBlock", "blockedTooLarge", "asyncScanning"]) {
      expect(browserAllows({ danger })).toBe(false);
    }
    expect(browserAllows({ danger: "safe" })).toBe(true);
  });
});
