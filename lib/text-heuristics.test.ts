import { describe, expect, it } from "vitest";
import { analyzeText } from "./text-heuristics";
import { mergeSignals } from "./verdict";

const level = (t: string) => mergeSignals(analyzeText(t)).level;

describe("analyzeText", () => {
  it("flags a classic smish", () =>
    expect(level("URGENT: your account has been suspended. Verify your account at http://paypa1.com/login within 24 hours")).toBe("dangerous"));
  it("flags a bad link alone", () => expect(level("see https://xn--pple-43d.com")).toBe("dangerous"));
  it("passes normal chat", () => expect(level("Hey, lunch at 12? Here's the menu https://github.com")).toBe("safe"));
});
