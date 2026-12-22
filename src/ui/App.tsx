import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mergeConfig, outputPins, wiringProblems } from "../plugins/config";
import { programFiles } from "../plugins/files";
import { plugins } from "../plugins/registry";
import type { Challenge, KitConfig, Plugin } from "../plugins/types";
import { Blockly, hasEvents } from "../blocks/core";
import { exampleToWorkspace, usesEvents } from "../blocks/example";
import { generate, setupLines, type Generated } from "../blocks/generator";
import { SimBoard } from "../runtime/board";
import { explainError } from "../runtime/errors";
import { liveProgram, liveReader } from "../runtime/live";
import { Pico, PicoError } from "../runtime/pico";
import { runSim, type Running } from "../runtime/sim";
import { connectSerial, serialSupported } from "../runtime/webserial";
import { BlockEditor } from "./BlockEditor";
import { Dialog, PromptHost } from "./Dialog";
import { KitScene } from "./KitScene";
import logo from "./logo.svg";
import { Challenges, Controls, KitPicker, Wiring } from "./panels";
import { PythonEditor } from "./PythonEditor";
import { load, save, type Level, type Project } from "./storage";
import { Veld, VeldScene } from "./Veld";

const LEVELS: [Level, string][] = [[1, "Blokken"], [2, "Blokken en Python"], [3, "Python"]];
type Tab = "opdrachten" | "aansluiten" | "logboek";
const EMPTY: Generated = { code: "", lineToBlock: new Map(), blockToLine: new Map() };
/** In een voorbeeldvenster (de demo-versie) werken downloads en USB niet. */
const DEMO = import.meta.env.MODE === "single";

export function App() {
  const [extra, setExtra] = useState<Plugin[]>([]);
  const [pluginId, setPluginId] = useState(() => load<string>("kit") ?? "speelveld");
  const all = [...plugins, ...extra];
  const plugin = all.find((p) => p.manifest.id === pluginId) ?? plugins[0]!;
  const [revision, setRevision] = useState(0);
  const [picking, setPicking] = useState(false);
  const [level, setLevel] = useState<Level>(() => load<Level>("niveau") ?? 1);
  useEffect(() => save("niveau", level), [level]);

  return (
    <>
      <Studio key={`${plugin.manifest.id}:${revision}`} plugin={plugin} level={level} setLevel={setLevel} openKits={() => setPicking(true)} reload={() => setRevision((n) => n + 1)} />
      {picking && <KitPicker current={plugin.manifest.id} extra={extra} onClose={() => setPicking(false)}
        onPick={(id) => { save("kit", id); setPluginId(id); setPicking(false); }}
        onLoad={(p) => { setExtra((x) => [...x.filter((y) => y.manifest.id !== p.manifest.id), p]); setPluginId(p.manifest.id); setRevision((n) => n + 1); setPicking(false); }} />}
      <PromptHost />
    </>
  );
}

function Studio({ plugin, level, setLevel, openKits, reload }: { plugin: Plugin; level: Level; setLevel(l: Level): void; openKits(): void; reload(): void }) {
  const m = plugin.manifest;
  const key = `project:${m.id}`;
  const saved = useMemo(() => load<Project>(key) ?? {}, [key]);
  const [config, setConfig] = useState<KitConfig>(() => mergeConfig(m, saved.config));
  const [gen, setGen] = useState<Generated>(EMPTY);
  const [typed, setTyped] = useState<string | undefined>(saved.python);
  const [line, setLine] = useState(0);
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState("");
  const [log, setLog] = useState("");
  const [tab, setTab] = useState<Tab>("opdrachten");
  const [before, setBefore] = useState<object | null>(null);
  const ws = useRef<import("blockly/core").WorkspaceSvg>(null);
  const run = useRef<Running>(null);
  const stage = useRef<HTMLDivElement>(null);
  const board = useMemo(() => new SimBoard(plugin, config), [plugin, config]);
  const veld = useMemo(() => new Veld(), []);
  const problems = wiringProblems(m, config);
  const events = hasEvents(m, level);
  const python = typed ?? gen.code;
  const picoPanel = usePico(m.target === "pico");

  // ---- blokken -> Python, en bewaren
  const refresh = useCallback(() => { if (ws.current) setGen(generate(ws.current, plugin, config)); }, [plugin, config]);
  useEffect(refresh, [refresh]);
  useEffect(() => {
    if (ws.current) save(key, { workspace: Blockly.serialization.workspaces.save(ws.current), python: typed, config } satisfies Project);
  }, [gen, typed, config, key]);

  // Aansluiting veranderd terwijl de leerling zelf Python typt: alleen de regel die de kit aanmaakt bijwerken.
  const setupLine = setupLines(m, config)[1]!;
  const lastSetup = useRef(setupLine);
  useEffect(() => {
    const old = lastSetup.current;
    lastSetup.current = setupLine;
    if (old !== setupLine) setTyped((t) => t?.replace(old, setupLine));
  }, [setupLine]);

  // ---- uitvoeren
  const showLine = (n: number) => { setLine(n); if (level < 3) ws.current?.highlightBlock(gen.lineToBlock.get(n) ?? null); };
  const stop = useCallback(() => { run.current?.stop(); veld.halt(); }, [veld]);
  useEffect(() => stop, [stop, board]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => board.tick(0.05), 50);
    const down = (e: KeyboardEvent) => { if (!(e.target as HTMLElement).closest("input, select, .cm-editor, dialog")) veld.key(e, true); };
    const up = (e: KeyboardEvent) => veld.key(e, false);
    if (m.target === "browser") { addEventListener("keydown", down, true); addEventListener("keyup", up, true); }
    return () => { clearInterval(t); removeEventListener("keydown", down, true); removeEventListener("keyup", up, true); };
  }, [running, board, veld, m.target]);

  const code = level === 3 ? python : gen.code;
  const empty = !code.trim();
  async function start() {
    setProblem(""); setLog("");
    if (empty) { setProblem("Je programma is nog leeg. Klik een blok vast onder 'wanneer op Start wordt geklikt'."); return; }
    if (problems.length) { setTab("aansluiten"); setProblem("Kijk eerst bij Aansluiten. Daar klopt nog iets niet."); return; }
    board.reset(); veld.host.reset(); veld.start();
    setRunning(true);
    stage.current?.focus();
    const r = runSim({
      code, files: programFiles(plugin), hosts: { _bord: board.host as never, _veld: veld.host as never },
      onOutput: (s) => { setTab("logboek"); setLog((l) => (l + s).slice(-6000)); },
      onLine: showLine,
      listenKeys: (press) => { veld.onKey = press; },
    });
    run.current = r;
    try { await r.done; } catch (e) { const err = e as Error & { line?: number }; setProblem(explainError(err.message, err.line)); if (err.line) showLine(err.line); }
    if (run.current === r) { setRunning(false); veld.halt(); ws.current?.highlightBlock(null); }
  }

  function toLevel(n: Level) { stop(); setProblem(""); setLine(0); if (n === 3 && typed === undefined) setTyped(gen.code); setLevel(n); }
  function example(c: Challenge) {
    const w = ws.current!;
    stop(); setProblem("");
    setBefore(Blockly.serialization.workspaces.save(w));
    Blockly.serialization.workspaces.load(exampleToWorkspace(m, c.example), w, { recordUndo: true });
    if (level === 3) setTyped(generate(w, plugin, config).code);
  }
  function download() {
    const file = new Blob([JSON.stringify({ kit: m.id, workspace: Blockly.serialization.workspaces.save(ws.current!), python: typed, config }, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: `${m.id}.skillshapers.json` });
    a.click(); URL.revokeObjectURL(a.href);
  }
  async function open(file: File) {
    try {
      const p = JSON.parse(await file.text()) as Project & { kit: string };
      if (p.kit !== m.id) { setProblem(`Dit project hoort bij een andere kit (${p.kit}). Kies eerst die kit.`); return; }
      ws.current = null; save(key, p); reload();
    } catch { setProblem("Dit bestand kan ik niet openen. Kies een bestand dat op .skillshapers.json eindigt."); }
  }
  const zoom = (d: number) => ws.current?.zoomCenter(d);

  return (
    <div className={`studio level-${level}`}>
      <header className="top">
        <img src={logo} alt="Skillshapers" /><h1>Code_</h1>
        <button className="btn kitname" onClick={openKits}><Icon d="M12 5v14M5 12h14" />{m.name}<span className="vh"> (kies een andere kit)</span></button>
        <div className="levels" role="group" aria-label="Niveau">{LEVELS.map(([n, t]) => <button key={n} aria-pressed={level === n} onClick={() => toLevel(n)}>{t}</button>)}</div>
        {!DEMO && <><button className="btn ghost" onClick={download}>Bewaar</button><label className="btn ghost file">Open<input id="open-project" type="file" accept=".json" onChange={(e) => e.target.files?.[0] && void open(e.target.files[0])} /></label></>}
        {m.target === "pico" && <button className="btn" onClick={picoPanel.open}><Icon d="M7 3v4M17 3v4M5 7h14v6a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5zM12 18v4" />Zet op de Pico</button>}
        <button className="btn primary" onClick={running ? stop : () => void start()}><Icon d={running ? "M6 6h12v12H6z" : "M7 4l13 8-13 8z"} solid />{running ? "Stop" : "Start"}</button>
      </header>

      <main>
        <section className="blocks" aria-label="Blokken" hidden={level === 3}>
          <BlockEditor plugin={plugin} config={config} events={events} initial={saved.workspace} onReady={(w) => { ws.current = w; refresh(); }} onChange={refresh}
            onSelect={(id) => { if (!run.current || !running) setLine(id ? (gen.blockToLine.get(id) ?? 0) : 0); }} />
          <button className="btn addkit" onClick={openKits}><Icon d="M12 5v14M5 12h14" />Kies een kit</button>
          <div className="zoom"><button aria-label="Ongedaan maken" onClick={() => ws.current?.undo(false)}><Icon d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></button><button aria-label="Inzoomen" onClick={() => zoom(1)}><Icon d="M12 5v14M5 12h14" /></button><button aria-label="Uitzoomen" onClick={() => zoom(-1)}><Icon d="M5 12h14" /></button></div>
        </section>

        {level > 1 && <section className="python" aria-label="Python">
          <div className="python-head"><h2>Python</h2>{level === 2 ? <p>Klik op een blok en zie welke regel erbij hoort.</p> : <><p>Hier typ je zelf. Je blokken veranderen niet mee.</p>{typed !== gen.code && <button className="btn" onClick={() => setTyped(gen.code)}>Begin opnieuw vanuit je blokken</button>}</>}</div>
          <PythonEditor key={level} code={level === 3 ? python : gen.code} line={line} editable={level === 3 && !running} onChange={(s) => { setTyped(s); setLine(0); }}
            onLine={(n) => { if (level === 2 && !running) { setLine(n); ws.current?.highlightBlock(gen.lineToBlock.get(n) ?? null); } }} />
        </section>}

        <aside>
          <div className="stage" ref={stage} tabIndex={-1} aria-label="Simulatie">{m.target === "browser" ? <VeldScene veld={veld} /> : <KitScene board={board} />}</div>
          {m.target === "pico" && <Controls board={board} live={{
            on: picoPanel.live, busy: picoPanel.busy, possible: !DEMO && serialSupported() && !!liveProgram(m, config) && !problems.length, status: picoPanel.isOpen ? "" : picoPanel.liveStatus,
            toggle: () => { stop(); void (picoPanel.live ? picoPanel.stop(outputPins(m, config)) : picoPanel.measure({ [`${m.python.module}.py`]: plugin.driver }, liveProgram(m, config), (id, v) => board.setInput(id, v))); },
          }} />}
          {problem && <p className="note error" role="alert">{problem}</p>}
          {before && <p className="note undo">Je ziet nu een voorbeeld. <button className="btn" onClick={() => { Blockly.serialization.workspaces.load(before, ws.current!); setBefore(null); }}>Zet mijn blokken terug</button></p>}
          <div className="tabs" role="tablist">{(["opdrachten", ...(m.parts.length ? ["aansluiten"] : []), "logboek"] as Tab[]).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t[0]!.toUpperCase() + t.slice(1)}</button>)}</div>
          <div className="panel" role="tabpanel">
            {tab === "opdrachten" && <Challenges list={m.challenges.filter((c) => events || !usesEvents(c.example))} onExample={example} />}
            {tab === "aansluiten" && <Wiring m={m} config={config} onChange={(c) => { stop(); setConfig(c); }} />}
            {tab === "logboek" && <><LogView text={log} />{picoPanel.output && <><h3 className="from-pico">Van je Pico</h3><LogView text={picoPanel.output} /></>}</>}
          </div>
        </aside>
      </main>
      {picoPanel.isOpen && <Dialog title="Zet je programma op de Pico" onClose={picoPanel.close}>
        {!serialSupported() ? <p className="note">Deze browser kan niet met de Pico praten. Open deze pagina in Chrome of Edge op een laptop of Chromebook.</p> : <>
          <ol className="steps"><li>Sluit de Pico aan met een USB-kabel.</li>{m.notice && <li>{m.notice}</li>}<li>Klik hieronder en kies in het lijstje de Pico.</li></ol>
          {problems.length > 0 && <p className="note error">{problems[0]}</p>}
          <div className="row">
            <button className="btn primary" disabled={picoPanel.busy || !!problems.length || empty} onClick={() => void picoPanel.install({ ...programFiles(plugin), "main.py": code })}>{picoPanel.connected ? "Zet op de Pico" : "Kies je Pico"}</button>
            {picoPanel.connected && <button className="btn" disabled={picoPanel.busy} onClick={() => void picoPanel.stop(outputPins(m, config))}>Stop de Pico</button>}
          </div>
          {empty && <p>Je programma is nog leeg. Maak eerst iets met blokken.</p>}
          <p role="status">{picoPanel.status}</p>
          {picoPanel.output && <LogView text={picoPanel.output} />}
          <NewPico />
        </>}
      </Dialog>}
    </div>
  );
}

/** Elk model heeft een eigen MicroPython-bestand. Op de verpakking of de printplaat staat welk model je hebt. */
const MODELS = [["Pico", "RPI_PICO", "RPI-RP2"], ["Pico W", "RPI_PICO_W", "RPI-RP2"], ["Pico 2", "RPI_PICO2", "RP2350"], ["Pico 2 W", "RPI_PICO2_W", "RP2350"]] as const;

function NewPico() {
  const [board, setBoard] = useState<string>("RPI_PICO");
  const [, , drive] = MODELS.find((m) => m[1] === board)!;
  return (
    <details><summary>Staat je Pico niet in het lijstje? Zet er eerst MicroPython op</summary>
      <p>Dit hoeft maar één keer, en doe je samen met een begeleider.</p>
      <label className="field">Welke Pico heb je?<select id="pico-model" value={board} onChange={(e) => setBoard(e.target.value)}>{MODELS.map(([name, id]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <ol className="steps">
        <li>Download het nieuwste .uf2-bestand van <a href={`https://micropython.org/download/${board}/`} target="_blank" rel="noreferrer">micropython.org</a>.</li>
        <li>Trek de kabel los. Houd het knopje BOOTSEL ingedrukt en steek de kabel er weer in. Laat dan los.</li>
        <li>Op je computer verschijnt een schijf met de naam {drive}. Sleep het .uf2-bestand erheen.</li>
        <li>De schijf verdwijnt vanzelf. Dat hoort zo. Klik nu opnieuw op Kies je Pico.</li>
      </ol>
      <p>Zie je geen schijf? Probeer een andere kabel. Sommige kabels kunnen alleen opladen.</p>
    </details>
  );
}

function LogView({ text }: { text: string }) {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => { ref.current!.scrollTop = ref.current!.scrollHeight; }, [text]);
  return <pre className="log" ref={ref} tabIndex={0}>{text || "Hier verschijnt wat je programma schrijft."}</pre>;
}

const Icon = ({ d, solid }: { d: string; solid?: boolean }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill={solid ? "currentColor" : "none"}><path d={d} /></svg>;

/** Verbinding met een echte Pico. Blijft open zolang de kit openstaat. */
function usePico(enabled: boolean) {
  const [isOpen, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [live, setLive] = useState(false);
  const [status, setStatus] = useState("");
  const [liveStatus, setLiveStatus] = useState("");
  const [output, setOutput] = useState("");
  const pico = useRef<Pico>(null);
  useEffect(() => () => { void pico.current?.close(); }, [enabled]);

  async function guarded(tell: (text: string) => void, work: () => Promise<void>) {
    setBusy(true);
    try { await work(); } catch (e) {
      const name = (e as Error).name;
      setLive(false);
      if (name === "NotFoundError") tell("Je hebt nog geen Pico gekozen. Was het lijstje leeg? Dan staat er waarschijnlijk nog geen MicroPython op. Bij 'Zet op de Pico' lees je hoe dat moet.");
      else if (name === "SecurityError") tell("Hier mag de browser geen USB gebruiken. Open de site in een eigen tabblad. Lukt het dan nog niet, vraag dan de beheerder van de school.");
      else if (name === "InvalidStateError" || name === "NetworkError") tell("De Pico is al in gebruik door een ander programma of tabblad. Sluit dat en probeer het opnieuw.");
      else tell(e instanceof PicoError ? e.message : explainError(String(e)));
    }
    setBusy(false);
  }
  async function connect(): Promise<Pico> {
    if (!pico.current) {
      const t = await connectSerial(() => { pico.current = null; setConnected(false); setLive(false); setStatus("De Pico is losgeraakt. Kijk naar de USB-kabel."); setLiveStatus("De Pico is losgeraakt. Kijk naar de USB-kabel."); });
      pico.current = new Pico(t);
      setConnected(true);
    }
    return pico.current;
  }
  return {
    isOpen, busy, connected, live, status, liveStatus, output, open: () => setOpen(true), close: () => setOpen(false),
    install: (files: Record<string, string>) => guarded(setStatus, async () => {
      const p = await connect();
      p.onOutput = (s) => { setOutput((o) => (o + s).slice(-4000)); if (/Traceback|Error:/.test(s)) setStatus(explainError(s)); };
      setOutput(""); setLive(false); setLiveStatus("");
      await p.install(files, setStatus);
      setStatus("Klaar. Je programma draait nu op de Pico, ook als je de laptop loskoppelt.");
    }),
    /** Echte sensorwaarden op het scherm. Het programma op de Pico staat intussen stil. */
    measure: (files: Record<string, string>, code: string, onValue: (part: string, value: number) => void) => guarded(setLiveStatus, async () => {
      setLiveStatus("Verbinden met je Pico");
      const p = await connect();
      const read = liveReader(onValue);
      p.onOutput = (s) => { read(s); if (/Traceback|Error:/.test(s)) { setLive(false); setLiveStatus(explainError(s)); } };
      await p.measure(files, code);
      setLive(true); setLiveStatus("Je eigen programma staat even stil. Zet het straks opnieuw op de Pico.");
    }),
    stop: (pins: number[]) => guarded(setStatus, async () => { await pico.current?.stop(pins); setLive(false); setLiveStatus(""); setStatus("De Pico is gestopt."); }),
  };
}
