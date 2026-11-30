"use client";
/**
 * Small app-only store in localStorage "sa-app": the saved home address from Profile. Everything the website also
 * shows (orders, design approval, nominee) lives in the shared demo state (lib/demo-state.ts) instead.
 * Reset demo on the website clears this store too (clearAppLocal).
 */
import { useCallback, useSyncExternalStore } from "react";
import type { Address } from "@/lib/demo-state";

export interface AppLocal {
  address?: Address;
}

const KEY = "sa-app";
const EVENT = "sa-app-change";
const EMPTY: AppLocal = {};

let cacheRaw: string | null = null;
let cacheVal: AppLocal = EMPTY;
let memory: AppLocal | null = null; // used when storage is blocked (private mode)

function read(): AppLocal {
  if (memory) return memory;
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(KEY); } catch { /* blocked */ }
  if (raw === cacheRaw) return cacheVal;
  cacheRaw = raw;
  try {
    const v = raw ? JSON.parse(raw) : null;
    const a = v && typeof v === "object" ? v.address : undefined;
    const ok = a && typeof a === "object" && typeof a.line === "string" && typeof a.city === "string" && typeof a.pin === "string";
    cacheVal = ok ? { address: { line: a.line, city: a.city, pin: a.pin } } : EMPTY;
  } catch { cacheVal = EMPTY; }
  return cacheVal;
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) cb(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, cb);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(EVENT, cb); };
}

export function useAppLocal(): [AppLocal, (patch: Partial<AppLocal>) => void] {
  const value = useSyncExternalStore(subscribe, read, () => EMPTY);
  const update = useCallback((patch: Partial<AppLocal>) => {
    const next = { ...read(), ...patch };
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); memory = null; } catch { memory = next; }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [value, update];
}

/** Forget everything in "sa-app" (Reset demo). */
export function clearAppLocal(): void {
  memory = null;
  try { window.localStorage.removeItem(KEY); } catch { /* blocked */ }
  window.dispatchEvent(new Event(EVENT));
}
