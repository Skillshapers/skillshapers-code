import type { KitConfig } from "../plugins/types";

export type Level = 1 | 2 | 3;
export interface Project { workspace?: object; python?: string; config?: Partial<KitConfig> }

/** Alles blijft in de browser van de leerling. Er gaat niets naar een server. */
const KEY = "skillshapers-code:v1:";
export function load<T>(key: string): T | undefined {
  try { const v = localStorage.getItem(KEY + key); return v ? (JSON.parse(v) as T) : undefined; } catch { return undefined; }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem(KEY + key, JSON.stringify(value)); } catch { /* opslag vol of uitgezet: dan werkt alles nog, maar niet na herladen */ }
}
