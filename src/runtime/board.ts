import { activeParts } from "../plugins/config";
import type { KitConfig, Part, Plugin } from "../plugins/types";

/** De gesimuleerde Pico: onthoudt wat er op elke pin staat en wat de sensoren 'zien'. */
export class SimBoard {
  private out = new Map<string, number>();
  private duties = new Map<string, number>();
  private freqs = new Map<string, number>();
  /** Waarde van elke sensor in de eenheid van de leerling (%, cm, °C). */
  readonly inputs: Record<string, number> = {};
  private listeners = new Set<() => void>();
  readonly parts: Part[];

  constructor(readonly plugin: Plugin, readonly config: KitConfig) {
    this.parts = activeParts(plugin.manifest, config);
    for (const p of this.parts) if (p.sim) this.inputs[p.id] = p.sim.start;
  }
  onChange(fn: () => void) { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private changed() { this.listeners.forEach((f) => f()); }

  reset() { this.out.clear(); this.duties.clear(); this.freqs.clear(); this.changed(); }
  setInput(id: string, v: number) {
    const s = this.parts.find((p) => p.id === id)?.sim;
    if (!s) return;
    this.inputs[id] = Math.min(s.max, Math.max(s.min, v));
    this.changed();
  }
  /** Laat de wereld reageren, bijvoorbeeld: de pomp maakt de grond natter. */
  tick(seconds: number) {
    for (const e of this.plugin.manifest.effects ?? []) {
      if (this.inputs[e.change] === undefined) continue;
      const strength = e.when ? this.fraction(e.when) : 1;
      if (strength) this.setInput(e.change, this.inputs[e.change]! + e.perSecond * strength * seconds);
    }
  }
  private gp = (part: Part, i = 0) => String(this.config.pins[part.pins[i]!.id]);
  private raw(v: string | number | undefined, fallback: number) { return typeof v === "string" ? (this.config.settings[v] ?? fallback) : (v ?? fallback); }

  /** Stand van een onderdeel in gewone eenheden: 0/1, procenten, graden, cm. */
  value(id: string): number {
    const p = this.parts.find((x) => x.id === id);
    if (!p) return 0;
    if (p.sim) return this.inputs[id]!;
    if (p.kind === "onboard-led") return this.out.get("LED") ?? 0;
    if (p.kind === "digital-out") return this.out.get(this.gp(p)) ?? 0;
    const duty = this.duties.get(this.gp(p)) ?? 0;
    if (p.kind === "pwm-out") return Math.round((duty / 65535) * 100);
    if (p.kind === "servo") return duty ? Math.round((((duty / 65535) * 20000 - 500) / 2000) * 180) : 90;
    return 0;
  }
  /** Dezelfde stand als getal van 0 tot 1. */
  fraction(id: string): number {
    const p = this.parts.find((x) => x.id === id);
    if (!p) return 0;
    const v = this.value(id);
    if (p.sim) return (v - p.sim.min) / (p.sim.max - p.sim.min);
    return p.kind === "pwm-out" ? v / 100 : p.kind === "servo" ? v / 180 : v;
  }

  /** De functies die de nagebootste machine-module (src/sim-python/machine.py) aanroept. */
  readonly host = {
    schrijf: (pin: number | string, v: number) => { this.out.set(String(pin), v); this.changed(); },
    lees: (pin: number | string) => this.out.get(String(pin)) ?? 0,
    freq: (pin: number, f: number) => { this.freqs.set(String(pin), f); },
    lees_freq: (pin: number) => this.freqs.get(String(pin)) ?? 0,
    duty: (pin: number, d: number) => { this.duties.set(String(pin), d); this.changed(); },
    lees_duty: (pin: number) => this.duties.get(String(pin)) ?? 0,
    meet: (pin: number) => {
      const p = this.parts.find((x) => (x.kind === "analog-in" && this.gp(x) === String(pin)) || (x.kind === "internal-temp" && pin === 4));
      if (!p?.sim) return 0;
      if (p.kind === "internal-temp") return Math.round(((0.706 - 0.001721 * (this.inputs[p.id]! - 27)) * 65535) / 3.3);
      const lo = this.raw(p.sim.rawAtMin, 0), hi = this.raw(p.sim.rawAtMax, 65535);
      return Math.round(lo + this.fraction(p.id) * (hi - lo));
    },
    puls: (pin: number, timeout: number) => {
      const p = this.parts.find((x) => x.kind === "ultrasonic" && this.gp(x, 1) === String(pin));
      const us = p ? Math.round(this.inputs[p.id]! * 58) : timeout + 1;
      return us > timeout ? -2 : us;
    },
  };
}
