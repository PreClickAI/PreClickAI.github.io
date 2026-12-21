import { describe, expect, it } from "vitest";
import { analyzeUrl } from "./url-heuristics";
import { mergeSignals } from "./verdict";

const level = (u: string) => mergeSignals(analyzeUrl(u).signals).level;

describe("analyzeUrl", () => {
  it("flags digit lookalike", () => expect(level("https://paypa1.com/signin")).toBe("dangerous"));
  it("flags brand in subdomain", () => expect(level("https://paypal.secure-login.xyz")).toBe("dangerous"));
  it("flags punycode", () => expect(level("https://xn--pple-43d.com")).toBe("dangerous"));
  it("flags @ trick", () => expect(level("https://google.com@evil.com")).toBe("dangerous"));
  it("flags IP host", () => expect(level("http://192.168.1.5/a")).not.toBe("safe"));
  it("flags bad TLD", () => expect(level("https://free-gift.top")).not.toBe("safe"));
  it("passes benign sites", () => {
    expect(level("https://github.com")).toBe("safe");
    expect(level("https://www.paypal.com/signin")).toBe("safe");
    expect(level("https://www.google.com")).toBe("safe");
  });
  it("handles garbage", () => expect(level("http://")).not.toBe("safe"));
});
