import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LESSONS, lessonFor } from "./lessons";

const SOURCES = ["url-heuristics", "text-heuristics", "file-heuristics", "virustotal", "safebrowsing"];

describe("lessons", () => {
  it("has a lesson for every non-clean signal code used in the source", () => {
    const codes = new Set<string>();
    for (const f of SOURCES)
      for (const m of readFileSync(`lib/${f}.ts`, "utf8").matchAll(/"((?:url|text|file|vt|sb)\.[a-z-]+)"/g)) codes.add(m[1]);
    expect(codes.size).toBeGreaterThan(20);
    const missing = [...codes].filter((c) => !c.endsWith(".clean") && !LESSONS[c]);
    expect(missing).toEqual([]);
  });

  it("every lesson is complete", () => {
    for (const [code, l] of Object.entries(LESSONS)) {
      expect(l.title, code).toBeTruthy();
      expect(l.why.length, code).toBeGreaterThan(30);
      expect(l.spot.length, code).toBeGreaterThan(30);
    }
  });

  it("looks up by code", () => expect(lessonFor({ source: "heuristics", code: "url.http", message: "x" })?.title).toMatch(/encryption/i));
  it("falls back for AI findings", () => {
    expect(lessonFor({ source: "ai", message: "Requests gift card codes" })).toBe(LESSONS["text.payment"]);
    expect(lessonFor({ source: "ai", message: "Typosquatting: paypa1" })).toBe(LESSONS["url.lookalike"]);
  });
  it("returns null when nothing fits", () => {
    expect(lessonFor({ source: "ai", message: "Looks fine" })).toBeNull();
    expect(lessonFor({ source: "heuristics", message: "no code" })).toBeNull();
  });
});
