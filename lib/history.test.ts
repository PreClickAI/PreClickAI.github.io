import { describe, expect, it } from "vitest";
import { HISTORY_KEY, MAX_ENTRIES, addEntry, clearHistory, loadHistory, makeLabel, removeEntry } from "./history";
import { exportJson, formatReport, reportFileName } from "./report";
import { mergeSignals } from "./verdict";

function memStore(initial?: string) {
  const m = new Map<string, string>(initial === undefined ? [] : [[HISTORY_KEY, initial]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), raw: () => m.get(HISTORY_KEY) };
}

const verdict = mergeSignals([
  { source: "heuristics", level: "suspicious", message: "Connection is not encrypted (http, not https).", code: "url.http" },
  { source: "virustotal", level: "safe", message: "No security vendors flag this URL.", code: "vt.clean" },
]);
const entry = { kind: "url" as const, label: "http://example.test", verdict };

describe("history", () => {
  it("adds newest first and persists", () => {
    const s = memStore();
    addEntry(s, { ...entry, label: "first" }, 1);
    addEntry(s, { ...entry, label: "second" }, 2);
    expect(loadHistory(s).map((e) => e.label)).toEqual(["second", "first"]);
  });
  it("caps at MAX_ENTRIES, dropping the oldest", () => {
    const s = memStore();
    for (let i = 0; i < MAX_ENTRIES + 5; i++) addEntry(s, { ...entry, label: `n${i}` }, i);
    const list = loadHistory(s);
    expect(list).toHaveLength(MAX_ENTRIES);
    expect(list[0].label).toBe(`n${MAX_ENTRIES + 4}`);
    expect(list.at(-1)?.label).toBe("n5");
  });
  it("removes one entry and clears all", () => {
    const s = memStore();
    addEntry(s, { ...entry, label: "a" }, 1);
    const [b] = addEntry(s, { ...entry, label: "b" }, 2);
    expect(removeEntry(s, b.id).map((e) => e.label)).toEqual(["a"]);
    expect(clearHistory(s)).toEqual([]);
    expect(s.raw()).toBeUndefined(); // key removed, not left as "[]"
  });
  it("ignores corrupt data instead of throwing", () => {
    expect(loadHistory(memStore("{not json"))).toEqual([]);
    expect(loadHistory(memStore('{"a":1}'))).toEqual([]);
  });
  it("drops malformed entries but keeps good ones", () => {
    const s = memStore();
    addEntry(s, entry, 1);
    const good = JSON.parse(s.raw()!);
    s.setItem(HISTORY_KEY, JSON.stringify([{ id: 1 }, ...good, "junk"]));
    expect(loadHistory(s)).toHaveLength(1);
  });
  it("survives a storage that throws", () => {
    const bad = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("quota"); }, removeItem: () => { throw new Error("blocked"); } };
    expect(loadHistory(bad)).toEqual([]);
    expect(() => addEntry(bad, entry)).not.toThrow();
    expect(() => clearHistory(bad)).not.toThrow();
  });
  it("stores only a short label for messages", () => {
    const long = "scam ".repeat(200);
    const label = makeLabel("text", long);
    expect(label.length).toBeLessThanOrEqual(121);
    expect(label.endsWith("…")).toBe(true);
    expect(makeLabel("file", "  a\n b.txt ")).toBe("a b.txt");
  });
});

describe("report", () => {
  const e = { id: "1", at: Date.UTC(2026, 11, 19, 18, 30), ...entry };
  it("contains the verdict, warnings, lesson and disclaimer", () => {
    const t = formatReport(e);
    expect(t).toContain("Verdict: SUSPICIOUS");
    expect(t).toContain("Item: http://example.test");
    expect(t).toContain("- Connection is not encrypted");
    expect(t).toContain("How to spot it:");
    expect(t).not.toContain("No security vendors flag"); // safe signals are not warnings
    expect(t).toContain("never opened");
  });
  it("includes the hash for file checks", () => {
    const t = formatReport({ ...e, kind: "file", verdict: { ...verdict, sha256: "abc123" } });
    expect(t).toContain("SHA-256: abc123");
  });
  it("exports valid JSON and a safe file name", () => {
    expect(JSON.parse(exportJson([e])).entries).toHaveLength(1);
    expect(reportFileName(e)).toMatch(/^preclick-url-suspicious-2026-12-19-18-30\.txt$/);
  });
});
