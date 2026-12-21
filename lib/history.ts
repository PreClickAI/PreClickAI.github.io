import { z } from "zod";
import { VerdictResultSchema } from "./verdict";

export const HISTORY_KEY = "preclick.history.v1";
export const MAX_ENTRIES = 50;

export const KINDS = ["url", "text", "image", "file", "qr"] as const;
export type HistoryKind = (typeof KINDS)[number];

const EntrySchema = z.object({
  id: z.string(),
  at: z.number(),
  kind: z.enum(KINDS),
  label: z.string(),
  verdict: VerdictResultSchema,
});
export type HistoryEntry = z.infer<typeof EntrySchema>;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Short, privacy-friendly description of what was checked. Never the full pasted message. */
export function makeLabel(kind: HistoryKind, raw: string): string {
  const flat = raw.replace(/\s+/g, " ").trim();
  const max = kind === "text" ? 120 : 200;
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

/** Parse stored JSON, dropping anything malformed instead of throwing. */
export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.flatMap((item) => {
      const r = EntrySchema.safeParse(item);
      return r.success ? [r.data] : [];
    });
  } catch {
    return [];
  }
}

export function loadHistory(store: Store): HistoryEntry[] {
  try {
    return parseHistory(store.getItem(HISTORY_KEY));
  } catch {
    return [];
  }
}

function save(store: Store, entries: HistoryEntry[]): HistoryEntry[] {
  try {
    if (entries.length) store.setItem(HISTORY_KEY, JSON.stringify(entries));
    else store.removeItem(HISTORY_KEY);
  } catch {
    // Storage full or blocked (private mode): history is a convenience, never fail the check.
  }
  return entries;
}

export function addEntry(store: Store, entry: Omit<HistoryEntry, "id" | "at">, now = Date.now()): HistoryEntry[] {
  const full: HistoryEntry = { ...entry, id: `${now}-${Math.random().toString(36).slice(2, 8)}`, at: now };
  return save(store, [full, ...loadHistory(store)].slice(0, MAX_ENTRIES));
}

export function removeEntry(store: Store, id: string): HistoryEntry[] {
  return save(store, loadHistory(store).filter((e) => e.id !== id));
}

export function clearHistory(store: Store): HistoryEntry[] {
  return save(store, []);
}
