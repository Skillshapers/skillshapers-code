import { useEffect, useReducer, useState } from "react";
import { wiringProblems } from "../plugins/config";
import { pluginErrors, plugins } from "../plugins/registry";
import type { Challenge, KitConfig, Part, Plugin, PluginManifest } from "../plugins/types";
import type { SimBoard } from "../runtime/board";
import { Dialog } from "./Dialog";
import { cleanSvg } from "./KitScene";

const KIND: Record<Part["kind"], string> = { "analog-in": "meet", "digital-in": "meet", ultrasonic: "meet", "internal-temp": "meet", "digital-out": "doet", "pwm-out": "doet", servo: "beweegt", "onboard-led": "doet" };

/** Sensoren verschuif je zelf, bij de rest lees je de stand af. */
interface Live { on: boolean; busy: boolean; possible: boolean; status: string; toggle(): void }

export function Controls({ board, live }: { board: SimBoard; live: Live }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => board.onChange(redraw), [board]);
  const state = (p: Part) => { const v = board.value(p.id); return p.kind === "pwm-out" ? (v ? `${v} %` : "uit") : p.kind === "servo" ? `${v}°` : v ? "aan" : "uit"; };
  return (
    <div className="controls">
      {board.parts.some((p) => p.sim) && <div className="live">
        <p>{live.on ? "Je ziet nu de echte metingen van je Pico." : "Dit is een simulatie. Schuif zelf aan de sensor."}</p>
        {live.possible && <button className="btn" disabled={live.busy} onClick={live.toggle}>{live.on ? "Stop met meten" : "Meet met je Pico"}</button>}
        {live.status && <p role="status">{live.status}</p>}
      </div>}
      {board.parts.filter((p) => p.sim).map((p) => (
        <label key={p.id} className="slider"><span>{p.sim!.label ?? p.label}</span><output>{live.on ? board.value(p.id) : Math.round(board.value(p.id))} {p.sim!.unit}</output>
          <input id={`sim-${p.id}`} type="range" min={p.sim!.min} max={p.sim!.max} value={board.value(p.id)} step={live.on ? "any" : "1"} disabled={live.on} onChange={(e) => board.setInput(p.id, Number(e.target.value))} />
        </label>
      ))}
      <ul className="states">{board.parts.filter((p) => !p.sim).map((p) => <li key={p.id} className={board.value(p.id) && p.kind !== "servo" ? "on" : ""}>{p.label}: <b>{state(p)}</b></li>)}</ul>
    </div>
  );
}

export function Wiring({ m, config, onChange }: { m: PluginManifest; config: KitConfig; onChange(c: KitConfig): void }) {
  if (!m.parts.length) return <p>Vrij programmeren heeft geen kit nodig. Kies een kit om onderdelen aan te sluiten.</p>;
  const problems = wiringProblems(m, config);
  return (
    <div className="wiring">
      {m.notice && <p className="note"><b>Let op.</b> {m.notice}</p>}
      {problems.map((p) => <p key={p} className="note error" role="alert"><b>Dit klopt nog niet.</b> {p}</p>)}
      {m.parts.map((p) => (
        <section key={p.id} className={config.enabled[p.id] ? "" : "off"}>
          <h3>{p.label} <small>{KIND[p.kind]}</small></h3>
          {p.optional && <label className="check"><input id={`use-${p.id}`} type="checkbox" checked={!!config.enabled[p.id]} onChange={(e) => onChange({ ...config, enabled: { ...config.enabled, [p.id]: e.target.checked } })} />Gebruik dit onderdeel</label>}
          {config.enabled[p.id] && <>
            {p.help && <p>{p.help}</p>}
            {!p.pins.length && <p>Zit al op de Pico.</p>}
            {p.pins.map((pin) => pin.allowed ? (
              <label key={pin.id} className="wire"><span>Draad van <code>{pin.label}</code> naar</span>
                <select id={`pin-${pin.id}`} value={config.pins[pin.id]} onChange={(e) => onChange({ ...config, pins: { ...config.pins, [pin.id]: Number(e.target.value) } })}>{pin.allowed.map((g) => <option key={g} value={g}>GP{g}</option>)}</select>
              </label>
            ) : <p key={pin.id}><code>{pin.label}</code> zit vast op GP{config.pins[pin.id]}.</p>)}
          </>}
        </section>
      ))}
      {!!m.settings?.length && <section><h3>Sensor ijken</h3>{m.settings.map((s) => (
        <label key={s.id} className="field">{s.label}<input id={`set-${s.id}`} type="number" min={s.min} max={s.max} value={config.settings[s.id]} onChange={(e) => { const v = Number(e.target.value); if (v >= s.min && v <= s.max) onChange({ ...config, settings: { ...config.settings, [s.id]: v } }); }} />{s.help && <small>{s.help}</small>}</label>
      ))}</section>}
    </div>
  );
}

export function Challenges({ list, onExample }: { list: Challenge[]; onExample(c: Challenge): void }) {
  return <ol className="challenges">{list.map((c) => (
    <li key={c.title}><h3>{c.title}</h3><p>{c.text}</p>{c.tip && <details><summary>Geef een tip</summary><p>{c.tip}</p></details>}<button className="btn" onClick={() => onExample(c)}>Bekijk een voorbeeld</button></li>
  ))}</ol>;
}

export function KitPicker({ current, extra, onPick, onLoad, onClose }: { current: string; extra: Plugin[]; onPick(id: string): void; onLoad(p: Plugin): void; onClose(): void }) {
  const [errors, setErrors] = useState<string[]>([]);
  async function test(files: FileList) {
    const read = async (match: (n: string) => boolean) => { const f = [...files].find((x) => match(x.name)); return f ? f.text() : ""; };
    try {
      const manifest = JSON.parse(await read((n) => n.endsWith(".json"))) as PluginManifest;
      const p: Plugin = { manifest, driver: await read((n) => n.endsWith(".py")), scene: await read((n) => n.endsWith(".svg")) };
      const found = pluginErrors(p);
      setErrors(found);
      if (!found.length) onLoad(p);
    } catch { setErrors(["plugin.json ontbreekt of is geen geldige JSON. Kies plugin.json, het .py-bestand en scene.svg samen."]); }
  }
  return (
    <Dialog title="Met welke kit ga je bouwen?" onClose={onClose} wide>
      <div className="kits">
        {[...plugins, ...extra].map(({ manifest: m, scene }) => (
          <button key={m.id} className={m.id === current ? "kit current" : "kit"} onClick={() => onPick(m.id)}>
            <span className="thumb" dangerouslySetInnerHTML={{ __html: cleanSvg(scene) }} />
            <b>{m.name}</b><span>{m.summary}</span>
            {(m.id === current || m.status === "concept") && <em>{m.id === current ? "Hier werk je nu mee" : "Concept"}</em>}
          </button>
        ))}
      </div>
      <details className="makers"><summary>Voor makers: eigen plugin testen</summary>
        <p>Kies de drie bestanden van je plugin samen: plugin.json, het .py-bestand en scene.svg. De plugin blijft geladen tot je de pagina ververst.</p>
        <input id="plugin-files" type="file" multiple accept=".json,.py,.svg" aria-label="Pluginbestanden" onChange={(e) => e.target.files?.length && void test(e.target.files)} />
        {!!errors.length && <ul className="note error">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      </details>
    </Dialog>
  );
}
