import type { KitConfig, Part, PluginManifest } from "./types";

export function defaultConfig(m: PluginManifest): KitConfig {
  return {
    pins: Object.fromEntries(m.parts.flatMap((p) => p.pins.map((x) => [x.id, x.default]))),
    settings: Object.fromEntries((m.settings ?? []).map((s) => [s.id, s.default])),
    enabled: Object.fromEntries(m.parts.map((p) => [p.id, !p.optional || !!p.enabledByDefault])),
  };
}

/** Bewaarde instellingen aanvullen met nieuwe onderdelen, en onbekende of onmogelijke waarden negeren. */
export function mergeConfig(m: PluginManifest, saved?: Partial<KitConfig>): KitConfig {
  const base = defaultConfig(m);
  for (const part of m.parts) {
    for (const pin of part.pins) {
      const v = saved?.pins?.[pin.id];
      if (v !== undefined && pin.allowed?.includes(v)) base.pins[pin.id] = v;
    }
    const on = saved?.enabled?.[part.id];
    if (part.optional && typeof on === "boolean") base.enabled[part.id] = on;
  }
  for (const s of m.settings ?? []) {
    const v = saved?.settings?.[s.id];
    if (typeof v === "number" && v >= s.min && v <= s.max) base.settings[s.id] = v;
  }
  return base;
}

export const activeParts = (m: PluginManifest, c: KitConfig): Part[] => m.parts.filter((p) => c.enabled[p.id]);

/** Pinnen die iets aansturen. Die moeten bij Stop laag worden; sensorpinnen laten we met rust. */
export const outputPins = (m: PluginManifest, c: KitConfig): number[] =>
  activeParts(m, c).filter((p) => ["digital-out", "pwm-out", "servo"].includes(p.kind)).flatMap((p) => p.pins.map((x) => c.pins[x.id]!));

/** De Pico heeft 8 PWM-blokken; twee pinnen in hetzelfde blok delen hun frequentie. */
export const pwmSlice = (gp: number) => (gp >> 1) & 7;

/** Problemen in de aansluiting, in taal die een leerling begrijpt. */
export function wiringProblems(m: PluginManifest, c: KitConfig): string[] {
  const out: string[] = [];
  const used = activeParts(m, c).flatMap((part) => part.pins.map((pin) => ({ part, gp: c.pins[pin.id]! })));
  used.forEach((a, i) =>
    used.slice(i + 1).forEach((b) => {
      if (a.gp === b.gp) out.push(`${a.part.label} en ${b.part.label} zitten allebei op GP${a.gp}. Kies voor één van de twee een andere pin.`);
      const kinds = [a.part.kind, b.part.kind].sort().join();
      if (a.gp !== b.gp && kinds === "pwm-out,servo" && pwmSlice(a.gp) === pwmSlice(b.gp))
        out.push(`${a.part.label} (GP${a.gp}) en ${b.part.label} (GP${b.gp}) storen elkaar op deze twee pinnen. Verplaats er één.`);
    }),
  );
  return out;
}
