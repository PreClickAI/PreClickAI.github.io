import { describe, expect, it } from "vitest";
import { analyzeFile } from "./file-heuristics";
import { mergeSignals } from "./verdict";

const enc = (s: string) => new TextEncoder().encode(s);
const level = (n: string, b: Uint8Array) => mergeSignals(analyzeFile(n, b)).level;
const EICAR = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!", "$H+H*"].join("");

describe("analyzeFile", () => {
  it("detects EICAR", () => expect(level("t.txt", enc(EICAR))).toBe("dangerous"));
  it("detects exe disguised as pdf", () => expect(level("invoice.pdf", Uint8Array.from([0x4d, 0x5a, 0, 0]))).toBe("dangerous"));
  it("detects double extension", () => expect(level("invoice.pdf.exe", enc("hello"))).toBe("dangerous"));
  it("flags macro docs", () => expect(level("a.docm", enc("hello"))).toBe("suspicious"));
  it("passes plain text", () => expect(level("notes.txt", enc("hello"))).toBe("safe"));
});
