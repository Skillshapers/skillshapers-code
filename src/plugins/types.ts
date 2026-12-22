/** Het pluginformaat. De harde regels staan in schema/plugin.schema.json; dit is de TypeScript-kant ervan. */
export type PartKind = "analog-in" | "digital-in" | "digital-out" | "pwm-out" | "servo" | "ultrasonic" | "onboard-led" | "internal-temp";

export interface PinSpec {
  id: string;
  label: string;
  default: number;
  /** Welke GP-pinnen mogen. Weglaten = pin ligt vast op de printplaat. */
  allowed?: number[];
}
export interface Part {
  id: string;
  label: string;
  kind: PartKind;
  help?: string;
  /** Optionele onderdelen kan de begeleider aan- en uitzetten. */
  optional?: boolean;
  enabledByDefault?: boolean;
  pins: PinSpec[];
  sim?: { min: number; max: number; start: number; unit?: string; label?: string; live?: string; rawAtMin?: string | number; rawAtMax?: string | number };
}
export interface Setting { id: string; label: string; help?: string; default: number; min: number; max: number }
export type BlockArg =
  | { type: "number"; default: number; min?: number; max?: number }
  | { type: "text"; default: string }
  | { type: "choice"; options: [label: string, python: string][] };
export interface PluginBlock {
  id: string;
  kind: "command" | "value" | "boolean";
  text: string;
  help?: string;
  args?: Record<string, BlockArg>;
  python: string;
  needs?: string[];
}
export interface ExampleNode {
  block: string;
  fields?: Record<string, string | number | boolean>;
  inputs?: Record<string, ExampleNode | ExampleNode[] | number | string>;
}
export interface Challenge { title: string; text: string; tip?: string; example: ExampleNode[] }
export interface Effect { when?: string; change: string; perSecond: number }

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  status: "klaar" | "concept";
  summary: string;
  target: "browser" | "pico";
  notice?: string;
  python: { module: string; className: string; variable: string; args?: { name: string; value: string; needs?: string }[] };
  parts: Part[];
  settings?: Setting[];
  effects?: Effect[];
  categories: { name: string; blocks: PluginBlock[] }[];
  challenges: Challenge[];
  /** Oude bloknaam naar nieuwe, zodat bewaarde projecten blijven openen. */
  renamed?: Record<string, string>;
}
export interface Plugin { manifest: PluginManifest; driver: string; scene: string }

/** Wat de begeleider of leerling per kit heeft ingesteld. */
export interface KitConfig { pins: Record<string, number>; settings: Record<string, number>; enabled: Record<string, boolean> }
