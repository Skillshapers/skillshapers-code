import { useEffect, useReducer, type PointerEvent } from "react";

const W = 240, H = 150, EDGE = 24;
const COLORS: Record<string, string> = { oranje: "#FF6B00", blauw: "#0B63B8", groen: "#1B7A3D", paars: "#6D28D9" };
const KEYS: Record<string, string> = { ArrowUp: "omhoog", ArrowDown: "omlaag", ArrowLeft: "links", ArrowRight: "rechts", " ": "spatie" };
/** Elk geluid is een rij tonen: [hertz, seconden]. */
const SOUNDS: Record<string, [number, number][]> = { hoorn: [[140, 0.7]], bel: [[1320, 0.15], [990, 0.35]], piep: [[880, 0.12]] };
const BEGIN = { x: 0, y: 0, angle: 0, down: false, color: "oranje", width: 5, text: "", size: 100, visible: true, loud: 100, question: "" };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Het speelveld van 'Vrij programmeren': 480 bij 300, met 0, 0 in het midden.
 * `angle` is de draaiing op het scherm (0 = rechts); een leerling ziet de Scratch-richting (90 = rechts).
 */
export class Veld {
  x = 0; y = 0; angle = 0; down = false; color = "oranje"; width = 5; text = ""; size = 100; visible = true; loud = 100; question = "";
  trail: { color: string; width: number; points: string }[] = [];
  readonly mouse = { x: 0, y: 0, down: false };
  /** Wordt aangeroepen bij elke toetsaanslag, voor 'wanneer toets ingedrukt'. */
  onKey?: (key: string) => void;
  private keys = new Set<string>();
  private halted = false;
  private audio?: AudioContext;
  private playing = new Set<OscillatorNode>();
  private reply?: (text: string) => void;
  private speech = 0;
  private listeners = new Set<() => void>();

  onChange(fn: () => void) { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private changed() { this.listeners.forEach((f) => f()); }
  halt() { this.halted = true; this.keys.clear(); this.host.stop_geluiden(); this.answer(""); }
  start() { this.halted = false; }
  key(e: KeyboardEvent, isDown: boolean) {
    const k = KEYS[e.key] ?? (/^[a-z0-9]$/i.test(e.key) && !e.ctrlKey && !e.metaKey ? e.key.toLowerCase() : "");
    if (!k) return;
    if (KEYS[e.key]) e.preventDefault();
    if (isDown) { this.keys.add(k); this.onKey?.(k); } else this.keys.delete(k);
  }
  answer(text: string) { this.question = ""; this.reply?.(text); this.reply = undefined; this.changed(); }

  private mark(fresh = false) {
    if (!this.down) return;
    const p = `${this.x.toFixed(1)},${(-this.y).toFixed(1)}`;
    const last = this.trail.at(-1);
    if (fresh || !last) this.trail.push({ color: this.color, width: this.width, points: p }); else last.points += ` ${p}`;
  }
  private async animate(ms: number, step: (part: number) => void) {
    const n = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < n && !this.halted; i++) { step(1 / n); this.changed(); await new Promise((r) => setTimeout(r, 16)); }
  }
  private to(x: number, y: number) { this.x = clamp(x, -W + EDGE, W - EDGE); this.y = clamp(y, -H + EDGE, H - EDGE); }
  private atEdge = () => ({ x: Math.abs(this.x) >= W - EDGE - 0.5, y: Math.abs(this.y) >= H - EDGE - 0.5 });
  /** Speelt tonen na elkaar en geeft de totale duur in ms. */
  private play(notes: [number, number][]): number {
    let at = 0;
    try {
      this.audio ??= new AudioContext();
      for (const [hz, sec] of notes) {
        const o = this.audio.createOscillator(), v = this.audio.createGain();
        o.type = "triangle"; o.frequency.value = clamp(hz, 50, 2000); v.gain.value = 0.1 * (this.loud / 100);
        o.connect(v).connect(this.audio.destination);
        o.start(this.audio.currentTime + at); o.stop(this.audio.currentTime + at + sec);
        o.onended = () => this.playing.delete(o);
        this.playing.add(o);
        at += sec;
      }
    } catch { at = notes.reduce((s, [, sec]) => s + sec, 0); }
    return at * 1000;
  }

  /** Wat plugins/speelveld/speelveld.py aanroept als module _veld. */
  readonly host = {
    reset: () => { Object.assign(this, BEGIN, { trail: [] }); this.changed(); },
    stappen: (n: number) => {
      const r = (this.angle * Math.PI) / 180;
      return this.animate(Math.min(600, Math.abs(n) * 5), (part) => { this.to(this.x + Math.cos(r) * n * part, this.y - Math.sin(r) * n * part); this.mark(); });
    },
    draai: (n: number) => this.animate(Math.min(400, Math.abs(n) * 2.5), (part) => { this.angle += n * part; }),
    ga_naar: (x: number, y: number) => { this.to(x, y); this.mark(); this.changed(); },
    ga_naar_plek: (p: string) => { if (p === "muis") this.to(this.mouse.x, this.mouse.y); else this.to((Math.random() * 2 - 1) * W, (Math.random() * 2 - 1) * H); this.mark(); this.changed(); },
    schuif: (sec: number, x: number, y: number) => { const dx = x - this.x, dy = y - this.y; return this.animate(clamp(sec, 0, 30) * 1000, (part) => { this.to(this.x + dx * part, this.y + dy * part); this.mark(); }); },
    richt: (d: number) => { this.angle = d - 90; this.changed(); },
    richt_naar_muis: () => { this.angle = (Math.atan2(this.y - this.mouse.y, this.mouse.x - this.x) * 180) / Math.PI; this.changed(); },
    keer_om: () => {
      const edge = this.atEdge(), r = (this.angle * Math.PI) / 180;
      let dx = Math.cos(r), dy = Math.sin(r);
      if (edge.x) dx = -Math.sign(this.x) * Math.abs(dx);
      if (edge.y) dy = Math.sign(this.y) * Math.abs(dy);
      if (edge.x || edge.y) { this.angle = (Math.atan2(dy, dx) * 180) / Math.PI; this.changed(); }
    },
    x: () => this.x, y: () => this.y,
    richting: () => 180 - ((((90 - this.angle) % 360) + 360) % 360),
    zeg: (t: string, sec: number | null) => {
      this.text = t; this.changed();
      const mine = ++this.speech;
      if (sec !== null) return this.animate(clamp(sec, 0, 60) * 1000, () => {}).then(() => { if (mine === this.speech) { this.text = ""; this.changed(); } });
    },
    maak_grootte: (p: number) => { this.size = clamp(p, 10, 400); this.changed(); },
    grootte: () => Math.round(this.size),
    zichtbaar: (v: boolean) => { this.visible = v; this.changed(); },
    geluid: (naam: string, wacht: boolean) => { const ms = this.play(SOUNDS[naam] ?? SOUNDS.piep!); if (wacht) return this.animate(ms, () => {}); },
    toon: (hz: number, sec: number) => this.animate(this.play([[hz, clamp(sec, 0, 5)]]), () => {}),
    stop_geluiden: () => { this.playing.forEach((o) => { try { o.stop(); } catch { /* al klaar */ } }); this.playing.clear(); },
    maak_volume: (p: number) => { this.loud = clamp(p, 0, 100); },
    volume: () => this.loud,
    raakt: (wat: string) => { if (wat === "muis") return Math.hypot(this.mouse.x - this.x, this.mouse.y - this.y) < (EDGE * this.size) / 100; const e = this.atEdge(); return e.x || e.y; },
    afstand_tot_muis: () => Math.hypot(this.mouse.x - this.x, this.mouse.y - this.y),
    vraag: (t: string) => { this.question = t || "Wat is je antwoord?"; this.keys.clear(); this.changed(); return new Promise<string>((r) => { this.reply = r; }); },
    toets: (k: string) => this.keys.has(k),
    muis_ingedrukt: () => this.mouse.down, muis_x: () => this.mouse.x, muis_y: () => this.mouse.y,
    huidige: (wat: string) => { const d = new Date(); return ({ jaar: d.getFullYear(), maand: d.getMonth() + 1, datum: d.getDate(), dag: d.getDay() + 1, uur: d.getHours(), minuut: d.getMinutes(), seconde: d.getSeconds() } as Record<string, number>)[wat] ?? 0; },
    pen: (on: boolean) => { this.down = on; this.mark(true); this.changed(); },
    penkleur: (c: string) => { this.color = c; this.mark(true); },
    maak_pendikte: (d: number) => { this.width = clamp(d, 1, 50); this.mark(true); },
    pendikte: () => this.width,
    wis: () => { this.trail = []; this.mark(true); this.changed(); },
  };
}

export function VeldScene({ veld }: { veld: Veld }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => veld.onChange(redraw), [veld]);
  useEffect(() => { const up = () => { veld.mouse.down = false; }; addEventListener("pointerup", up); return () => removeEventListener("pointerup", up); }, [veld]);
  const track = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = Math.min(box.width / (2 * W), box.height / (2 * H));
    veld.mouse.x = clamp((e.clientX - box.left - box.width / 2) / scale, -W, W);
    veld.mouse.y = clamp(-(e.clientY - box.top - box.height / 2) / scale, -H, H);
  };
  return (
    <div className="veld">
      <svg viewBox="-240 -150 480 300" role="img" aria-label={`Schip op x ${Math.round(veld.x)}, y ${Math.round(veld.y)}`} onPointerMove={track} onPointerDown={(e) => { track(e); veld.mouse.down = true; }}>
        <rect x="-240" y="-150" width="480" height="300" fill="#E3F0FF" />
        <path d="M-240 0H240M0-150V150" stroke="#8CC3F5" strokeWidth="1" strokeDasharray="3 6" />
        <rect x="-236" y="-146" width="472" height="292" fill="none" stroke="#8A8378" strokeWidth="8" />
        {veld.trail.map((t, i) => <polyline key={i} points={t.points} fill="none" stroke={COLORS[t.color]} strokeWidth={t.width} strokeLinecap="round" strokeLinejoin="round" />)}
        {veld.visible && <g transform={`translate(${veld.x} ${-veld.y}) rotate(${veld.angle}) scale(${veld.size / 100})`}>
          <path d="M-22-10H12Q24-6 27 0Q24 6 12 10H-22Z" fill="#FF6B00" stroke="#1F2430" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="-19" y="-6" width="11" height="12" rx="2" fill="#D9D5CC" stroke="#1F2430" />
          <rect x="-4" y="-5.5" width="15" height="11" rx="1.5" fill="#1F2430" fillOpacity=".18" />
        </g>}
        {veld.text && <text x="0" y="-116" textAnchor="middle" className="veld-text">{veld.text}</text>}
      </svg>
      {veld.question && (
        <form className="veld-vraag" onSubmit={(e) => { e.preventDefault(); veld.answer(String(new FormData(e.currentTarget).get("antwoord"))); }}>
          <label htmlFor="veld-antwoord">{veld.question}</label>
          <div><input id="veld-antwoord" name="antwoord" autoFocus autoComplete="off" maxLength={80} /><button className="btn">Geef antwoord</button></div>
        </form>
      )}
    </div>
  );
}
