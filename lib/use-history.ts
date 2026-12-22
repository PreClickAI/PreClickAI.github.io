"use client";
import { useSyncExternalStore } from "react";
import { HISTORY_KEY, addEntry, clearHistory, parseHistory, removeEntry, type HistoryEntry } from "./history";

const EMPTY: HistoryEntry[] = [];
const PAUSED = "preclick.history.paused";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: HistoryEntry[] = EMPTY;

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked (some private modes)
  }
}

// useSyncExternalStore needs a stable reference between reads, so re-parse only when the raw string changes.
function getSnapshot(): HistoryEntry[] {
  let raw: string | null = null;
  try {
    raw = store()?.getItem(HISTORY_KEY) ?? null;
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = raw ? parseHistory(raw) : EMPTY;
  }
  return cached;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === HISTORY_KEY || e.key === PAUSED || e.key === null) cb(); };
  window.addEventListener("storage", onStorage); // other tabs
  return () => { listeners.delete(cb); window.removeEventListener("storage", onStorage); };
}

const emit = () => listeners.forEach((l) => l());

function mutate(fn: (s: Storage) => void) {
  const s = store();
  if (!s) return;
  fn(s);
  emit();
}

function saving() {
  try { const s = store(); return !!s && s.getItem(PAUSED) !== "yes"; } catch { return false; }
}
export function useHistorySaving() {
  return useSyncExternalStore(subscribe, saving, () => true);
}
export const historyActions = {
  setSaving: (enabled: boolean) => {
    try { mutate(s=>enabled ? s.removeItem(PAUSED) : s.setItem(PAUSED,"yes")); } catch { return false; }
    return enabled===saving();
  },
  add: (entry: Omit<HistoryEntry, "id" | "at">) => { if(saving()) mutate((s) => addEntry(s, entry)); },
  remove: (id: string) => mutate((s) => removeEntry(s, id)),
  clear: () => mutate((s) => clearHistory(s)),
};

/** Reactive view of the saved history. Empty on the server and first render, so no hydration mismatch. */
export function useHistory(): HistoryEntry[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}
