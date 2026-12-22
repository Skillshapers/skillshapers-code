import machinePy from "../sim-python/machine.py?raw";

type Host = Record<string, (...args: never[]) => unknown>;
export interface RunOptions {
  code: string;
  /** Python-bestanden die naast main.py staan, zoals { "slimme_kas.py": "..." }. */
  files: Record<string, string>;
  /** Modules die in JavaScript zijn gemaakt, zoals { _bord: board.host }. */
  hosts: Record<string, Host>;
  onOutput(text: string): void;
  onLine?(line: number): void;
  /** Geeft door welke functie bij elke toetsaanslag moet worden aangeroepen. */
  listenKeys?(press: (key: string) => void): void;
}
export interface Running { done: Promise<void>; stop(): void }

/** Skulpt heeft geen typen; we gebruiken er maar een klein stukje van. */
type SkulptApi = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let loading: Promise<SkulptApi> | undefined;

/** Laadt de Python-uitvoerder pas als die nodig is (ongeveer 1 MB). */
export function loadSkulpt(): Promise<SkulptApi> {
  return (loading ??= (async () => {
    const [core, lib] = await Promise.all([import("skulpt/dist/skulpt.min.js?raw"), import("skulpt/dist/skulpt-stdlib.js?raw")]);
    for (const src of [core.default, lib.default]) (0, eval)(src);
    return (globalThis as unknown as { Sk: SkulptApi }).Sk;
  })());
}

const STOPPED = "__gestopt__";
/** Python-module voor toetsen en signalen: bij_toets, bij_signaal, zend_signaal, zend_signaal_en_wacht. */
const EVENTS = "gebeurtenissen";
type Susp = { $filename?: string; $lineno?: number; child?: Susp; resume(): unknown; data?: { type?: string; promise?: Promise<unknown>; result?: unknown; error?: unknown } };

export function runSim(o: RunOptions): Running {
  let stopped = false;
  const sleepers = new Set<() => void>();
  let ended: () => void = () => {};
  const end = new Promise<void>((r) => { ended = r; });
  const stop = () => { stopped = true; [...sleepers].forEach((f) => f()); ended(); };
  const sleep = (ms: number) => new Promise<void>((resolve, reject) => {
    if (stopped) return reject(new Error(STOPPED));
    const wake = () => { clearTimeout(t); sleepers.delete(wake); reject(new Error(STOPPED)); };
    const t = setTimeout(() => { sleepers.delete(wake); resolve(); }, Math.max(0, ms));
    sleepers.add(wake);
  });
  const begin = performance.now();
  const hosts: Record<string, Host> = {
    time: { sleep: (s: number) => sleep(s * 1000), sleep_ms: (ms: number) => sleep(ms), sleep_us: () => undefined, ticks_ms: () => Math.round(performance.now() - begin), ticks_diff: (a: number, b: number) => a - b, time: () => Math.floor(Date.now() / 1000) } as Host,
    ...o.hosts,
  };

  const done = (async () => {
    const Sk = await loadSkulpt();
    if (stopped) return;

    /** Eén lopend script. Het hoofdprogramma is er ook een. */
    type Script = { cancelled: boolean };
    const watch = (script: Script) => {
      let last = 0;
      return { "*": (susp: Susp | undefined) => {
        if (stopped || script.cancelled) throw new Error(STOPPED);
        for (let s = susp; s; s = s.child) if (s.$filename === "main.py" && s.$lineno && s.$lineno !== last) { last = s.$lineno; o.onLine?.(last); }
        // Na het wachten opnieuw kijken: een signaal kan dit script intussen opnieuw zijn begonnen.
        const data = susp?.data;
        if (susp && data?.type === "Sk.promise") return data.promise!.then(
          (v) => { if (script.cancelled) throw new Error(STOPPED); data.result = v; return susp.resume(); },
          (e) => { data.error = e; return susp.resume(); });
      } };
    };

    // Gebeurtenissen, zoals in Scratch: een toets start een script alleen als het niet al loopt, een signaal begint het opnieuw.
    type Handler = { fn: unknown; now?: { script: Script; finished: Promise<void>; cancel(): void } };
    const onKey = new Map<string, Handler[]>(), onSignal = new Map<string, Handler[]>();
    let fault: unknown;
    const launch = (h: Handler): Promise<void> => {
      h.now?.cancel();
      const script: Script = { cancelled: false };
      let release: () => void = () => {};
      const finished = new Promise<void>((r) => { release = r; });
      const now = { script, finished, cancel: () => { script.cancelled = true; release(); } };
      h.now = now;
      // Via setTimeout, zodat een script dat zichzelf een signaal stuurt de pagina niet vastzet.
      setTimeout(() => {
        if (stopped || script.cancelled) return release();
        (Sk.misceval.asyncToPromise(() => Sk.misceval.callsimOrSuspendArray(h.fn, []), watch(script)) as Promise<unknown>)
          .then(() => { if (!script.cancelled) o.onLine?.(0); })
          .catch((e) => { if (!stopped && !script.cancelled) { fault ??= e; stop(); } })
          .finally(() => { if (h.now === now) h.now = undefined; release(); });
      }, 0);
      return finished;
    };
    const send = (name: string) => Promise.all((onSignal.get(name) ?? []).map(launch));
    o.listenKeys?.((key) => { for (const k of [key, "willekeurig"]) for (const h of onKey.get(k) ?? []) if (!h.now) void launch(h); });
    const add = (map: Map<string, Handler[]>) => (name: unknown, fn: unknown) => { const n = Sk.ffi.remapToJs(name) as string; map.set(n, [...(map.get(n) ?? []), { fn }]); return Sk.builtin.none.none$; };
    const events: Record<string, (...a: unknown[]) => unknown> = {
      bij_toets: add(onKey), bij_signaal: add(onSignal),
      zend_signaal: (n) => { void send(Sk.ffi.remapToJs(n)); return Sk.builtin.none.none$; },
      zend_signaal_en_wacht: (n) => Sk.misceval.promiseToSuspension(send(Sk.ffi.remapToJs(n)).then(() => Sk.builtin.none.none$)),
    };

    Sk.__module = (name: string) => {
      const mod: Record<string, unknown> = { __name__: new Sk.builtin.str(name) };
      if (name === EVENTS) { for (const [k, fn] of Object.entries(events)) mod[k] = new Sk.builtin.func(fn); return mod; }
      for (const [k, fn] of Object.entries(hosts[name]!))
        mod[k] = new Sk.builtin.func((...args: unknown[]) => {
          const r = (fn as (...a: unknown[]) => unknown)(...args.map((a) => Sk.ffi.remapToJs(a)));
          return r instanceof Promise ? Sk.misceval.promiseToSuspension(r.then((v) => Sk.ffi.remapToPy(v))) : Sk.ffi.remapToPy(r);
        });
      return mod;
    };
    const files: Record<string, string> = { "machine.py": machinePy, ...o.files };
    Sk.configure({
      output: o.onOutput,
      read(path: string) {
        const file = path.split("/").pop()!;
        const [, name, ext] = /^(\w+)\.(js|py)$/.exec(file) ?? [];
        if (name && (hosts[name] || name === EVENTS)) { if (ext === "js") return `var $builtinmodule = function () { return Sk.__module("${name}"); };`; throw new Error("niet gevonden"); }
        if (files[file] !== undefined) return files[file];
        const std = Sk.builtinFiles?.files[path];
        if (std === undefined) throw new Error("niet gevonden");
        return std;
      },
      __future__: Sk.python3, yieldLimit: 50, killableWhile: true, killableFor: true,
    });
    try {
      await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("main", false, o.code, true), watch({ cancelled: false }));
      // Luistert er nog een script naar een toets of signaal, dan loopt het programma door tot Stop.
      if (onKey.size || onSignal.size) { o.onLine?.(0); await end; }
      if (fault) throw fault;
    } catch (caught) {
      const e = fault ?? caught;
      if (!fault && (stopped || String(e).includes(STOPPED))) return;
      const tb = (e as { traceback?: { lineno: number; filename: string }[] }).traceback ?? [];
      throw Object.assign(new Error(String(e)), { line: tb.find((t) => t.filename === "main.py")?.lineno });
    }
  })();
  return { done, stop };
}
