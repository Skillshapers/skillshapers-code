import { expect, it } from "vitest";
import { plugins } from "../src/plugins/registry";
import { runSim } from "../src/runtime/sim";
import { explainError } from "../src/runtime/errors";
import { SimBoard } from "../src/runtime/board";
import { defaultConfig } from "../src/plugins/config";
import { Blockly } from "../src/blocks/core";
import { generate } from "../src/blocks/generator";
import { buildToolbox, migrate, registerPluginBlocks } from "../src/blocks/core";
import { registerPluginGenerators } from "../src/blocks/generator";
import { programFiles } from "../src/plugins/files";
import { Veld } from "../src/ui/Veld";
import { allOn, codeFor, FAKE_PICO, microPython } from "./helpers";

const kas = plugins.find((p) => p.manifest.id === "slimme-kas")!;

it("maakt Python die een leerling kan lezen", () => {
  const { code, lineToBlock } = codeFor(kas, kas.manifest.challenges[2]!.example);
  expect(code).toBe(`from time import sleep
from slimme_kas import SlimmeKas

kas = SlimmeKas(sensor=26, pomp=14, licht=15, droog=5000, nat=45000)

while True:
    if kas.bodemvocht() < 40:
        kas.pomp(2)
    sleep(1)
`);
  expect([...lineToBlock.keys()]).toEqual([6, 7, 8, 9]);
});

it("variabelen beginnen op 0 en eigen blokken worden functies", async () => {
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load({
    variables: [{ name: "teller", id: "v" }, { name: "ongebruikt", id: "u" }],
    blocks: { blocks: [
      { type: "procedures_defnoreturn", fields: { NAME: "tel op" }, inputs: { STACK: { block: { type: "math_change", fields: { VAR: { id: "v" } }, inputs: { DELTA: { shadow: { type: "math_number", fields: { NUM: 2 } } } } } } } },
      { type: "start", next: { block: { type: "procedures_callnoreturn", extraState: { name: "tel op" }, next: { block: { type: "text_print", inputs: { TEXT: { block: { type: "variables_get", fields: { VAR: { id: "v" } } } } } } } } } },
      { type: "text_print", inputs: { TEXT: { shadow: { type: "text", fields: { TEXT: "los blok" } } } } },
    ] },
  }, ws);
  const { code } = generate(ws, kas, defaultConfig(kas.manifest));
  expect(code).toBe(`teller = 0

def tel_op():
    global teller
    teller += 2

tel_op()
print(teller)
`);
  let out = "";
  await runSim({ code, files: {}, hosts: {}, onOutput: (s) => (out += s) }).done;
  expect(out).toBe("2\n");
});

it("de kas houdt zichzelf vochtig in de simulator", async () => {
  const board = new SimBoard(kas, defaultConfig(kas.manifest));
  board.setInput("sensor", 20);
  const { code } = codeFor(kas, kas.manifest.challenges[2]!.example);
  const run = runSim({ code, files: { "slimme_kas.py": kas.driver }, hosts: { _bord: board.host }, onOutput() {} });
  await new Promise((r) => setTimeout(r, 400));
  expect(board.value("pomp")).toBe(1);
  board.tick(1);
  expect(board.value("sensor")).toBeCloseTo(29);
  run.stop();
  await run.done;
  expect(board.value("pomp")).toBe(0);
});

it("legt fouten uit in gewone taal, met regelnummer", async () => {
  const err = await runSim({ code: "x = 1\nprnt(x)\n", files: {}, hosts: {}, onOutput() {} }).done.catch((e) => e);
  expect(explainError(err.message, err.line)).toBe("Regel 2: ik ken het woord 'prnt' niet. Kijk of je het goed hebt getypt.");
  expect(explainError('Traceback (most recent call last):\n  File "main.py", line 7, in <module>\nZeroDivisionError: divide by zero')).toMatch(/^Regel 7: delen door 0/);
});

it("'wacht tot' gaat pas verder als het waar is", async () => {
  const { code } = codeFor(kas, [
    { block: "wacht_tot", inputs: { BOOL: { block: "logic_compare", fields: { OP: "LT" }, inputs: { A: { block: "bodemvocht" }, B: 40 } } } },
    { block: "text_print", inputs: { TEXT: "droog" } },
  ]);
  expect(code).toContain("while not kas.bodemvocht() < 40:\n    sleep(0.1)\nprint('droog')\n");
  const board = new SimBoard(kas, defaultConfig(kas.manifest));
  let out = "";
  const run = runSim({ code, files: { "slimme_kas.py": kas.driver }, hosts: { _bord: board.host }, onOutput: (s) => (out += s) });
  await new Promise((r) => setTimeout(r, 400));
  expect(out).toBe("");
  board.setInput("sensor", 20);
  await run.done;
  expect(out).toBe("droog\n");
});

const veldPlugin = plugins.find((p) => p.manifest.id === "speelveld")!;
type Item = { type: string; fields?: object; inputs?: Record<string, { shadow?: object; block?: object }> };
type Cat = { name: string; contents?: Item[] };

it("elk blok uit de gereedschapskist levert werkende Python, met de standaardwaarden", async () => {
  for (const p of plugins) {
    registerPluginBlocks(p.manifest); registerPluginGenerators(p.manifest);
    const cats = buildToolbox(p.manifest, allOn(p)).contents as Cat[];
    for (const item of cats.flatMap((c) => c.contents ?? []).filter((x) => x.type !== "start" && x.type !== "controls_flow_statements")) {
      const probe = new Blockly.Workspace();
      const isValue = !!probe.newBlock(item.type).outputConnection;
      const ws = new Blockly.Workspace();
      const { type, fields, inputs } = item;
      const state = isValue ? { type: "text_print", inputs: { TEXT: { block: { type, fields, inputs } } } } : { type, fields, inputs };
      Blockly.serialization.workspaces.load({ blocks: { blocks: [{ type: "start", next: { block: state } }] } }, ws);
      const { code } = generate(ws, p, allOn(p));
      expect(code, type).not.toBe("");
      const veld = new Veld();
      veld.onChange(() => { if (veld.question) setTimeout(() => veld.answer("Zeemeeuw"), 1); });
      const board = new SimBoard(p, allOn(p));
      const run = runSim({ code, files: programFiles(p), hosts: { _bord: board.host, _veld: veld.host as never }, onOutput() {} });
      const t = setTimeout(() => { run.stop(); veld.halt(); }, 60);
      await run.done.catch((e) => { throw new Error(`${type}: ${e.message}\n${code}`); });
      clearTimeout(t);
    }
  }
}, 60000);

it("lijsten, tekst en klok geven in de simulator en in MicroPython hetzelfde", async () => {
  const L = { LIST: "maten" };
  const { code } = codeFor(kas, [
    { block: "zet_klok" },
    { block: "lijst_voeg_toe", fields: L, inputs: { ITEM: "aap" } }, { block: "lijst_voeg_toe", fields: L, inputs: { ITEM: "50" } },
    { block: "lijst_voeg_in", fields: L, inputs: { ITEM: "noot", N: 1 } }, { block: "lijst_vervang", fields: L, inputs: { N: 2, ITEM: "mies" } },
    { block: "text_print", inputs: { TEXT: { block: "lijst", fields: L } } },
    { block: "text_print", inputs: { TEXT: { block: "logic_compare", fields: { OP: "EQ" }, inputs: { A: { block: "lijst_item", fields: L, inputs: { N: 3 } }, B: "50" } } } },
    { block: "text_print", inputs: { TEXT: { block: "lijst_bevat", fields: L, inputs: { ITEM: "mies" } } } },
    { block: "lijst_verwijder", fields: L, inputs: { N: 1 } }, { block: "text_print", inputs: { TEXT: { block: "lijst_lengte", fields: L } } },
    { block: "text_print", inputs: { TEXT: { block: "tekst_samen", inputs: { A: "vocht: ", B: { block: "lijst_lengte", fields: L } } } } },
    { block: "text_print", inputs: { TEXT: { block: "letter_van", inputs: { N: 2, TEXT: "appel" } } } },
    { block: "text_print", inputs: { TEXT: { block: "tekst_bevat", inputs: { TEXT: "appel", PART: "pp" } } } },
    { block: "text_print", inputs: { TEXT: { block: "afgerond", inputs: { NUM: { block: "functie_van", fields: { OP: "sin" }, inputs: { NUM: 90 } } } } } },
    { block: "text_print", inputs: { TEXT: { block: "logic_compare", fields: { OP: "LT" }, inputs: { A: { block: "klok" }, B: 5 } } } },
  ]);
  expect(code).toContain("maten = []");
  expect(code).toContain("maten.insert(0, 'noot')");
  expect(code).toContain("print(maten[2] == 50)");
  const wanted = "['noot', 'mies', 50]\nTrue\nTrue\n2\nvocht: 2\np\nTrue\n1\nTrue\n";
  let out = "";
  await runSim({ code, files: programFiles(kas), hosts: { _bord: new SimBoard(kas, defaultConfig(kas.manifest)).host }, onOutput: (s) => (out += s) }).done;
  expect(out).toBe(wanted);
  let real = "";
  const m = await microPython((s) => (real += s + "\n"));
  m.runPython(FAKE_PICO);
  for (const [name, text] of Object.entries(programFiles(kas))) m.FS.writeFile(`/${name}`, text);
  m.runPython("import sys\nsys.path.append('/')");
  m.runPython(code);
  expect(real.trim()).toBe(wanted.trim());
});

it("richting en omkeren werken zoals in Scratch", async () => {
  const veld = new Veld();
  veld.host.reset(); expect(veld.host.richting()).toBe(90);
  veld.host.richt(0); expect(veld.host.richting()).toBe(0);
  veld.host.richt(-90); expect(veld.host.richting()).toBe(-90);
  veld.host.richt(45); veld.host.ga_naar(999, 0); veld.host.keer_om();
  expect(Math.round(veld.host.richting())).toBe(-45);
  veld.host.richt(0); veld.host.ga_naar(0, 999); veld.host.keer_om();
  expect(Math.abs(Math.round(veld.host.richting()))).toBe(180);
});

it("projecten met oude bloknamen blijven openen", () => {
  registerPluginBlocks(veldPlugin.manifest);
  const old = { blocks: { blocks: [{ type: "start", next: { block: { type: "speelveld/vaar", inputs: { stappen: { shadow: { type: "math_number", fields: { NUM: 40 } } } }, next: { block: { type: "speelveld/spoor", fields: { stand: "True" } } } } } }] } };
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(migrate(veldPlugin.manifest, old), ws);
  registerPluginGenerators(veldPlugin.manifest);
  expect(generate(ws, veldPlugin, defaultConfig(veldPlugin.manifest)).code).toContain("schip.neem_stappen(40)\nschip.pen(True)");
});

const K = { TOETS: "spatie" }, SIG = { SIGNAAL: "alarm" };
const say = (t: string) => ({ block: "text_print", inputs: { TEXT: t } });
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

it("toetsen en signalen worden leesbare functies", () => {
  const { code } = codeFor(veldPlugin, [{ block: "wanneer_toets", fields: K }, { block: "math_change", fields: { VAR: "punten" }, inputs: { DELTA: 1 } }, { block: "zend_signaal", fields: SIG }, { block: "wanneer_signaal", fields: SIG }, say("alarm")]);
  expect(code).toBe(`from gebeurtenissen import zend_signaal, bij_toets, bij_signaal

punten = 0

def wanneer_toets_spatie():
    global punten
    punten += 1
    zend_signaal('alarm')

def wanneer_signaal_alarm():
    print('alarm')

bij_toets('spatie', wanneer_toets_spatie)
bij_signaal('alarm', wanneer_signaal_alarm)
`);
});

function play(code: string) {
  let press: (k: string) => void = () => {};
  const r = { out: "", press: (k: string) => press(k), run: undefined as unknown as ReturnType<typeof runSim> };
  r.run = runSim({ code, files: {}, hosts: { _veld: new Veld().host as never }, onOutput: (s) => (r.out += s), listenKeys: (p) => { press = p; } });
  return r;
}

it("scripts lopen tegelijk, een toets start niet dubbel en een signaal begint opnieuw", async () => {
  const { code } = codeFor(veldPlugin, [
    { block: "herhaal_altijd", inputs: { DO: [{ block: "wacht", inputs: { SEC: 0.01 } }] } },
    { block: "wanneer_toets", fields: K }, say("a"), { block: "wacht", inputs: { SEC: 0.2 } }, say("b"),
    { block: "wanneer_toets", fields: { TOETS: "x" } }, { block: "zend_signaal", fields: SIG },
    { block: "wanneer_signaal", fields: SIG }, say("s"), { block: "wacht", inputs: { SEC: 0.2 } }, say("t"),
  ]);
  const p = play(code);
  await pause(150);
  p.press("spatie"); await pause(40); p.press("spatie"); await pause(350);
  expect(p.out).toBe("a\nb\n");
  p.press("x"); await pause(60); p.press("x"); await pause(400);
  expect(p.out).toBe("a\nb\ns\ns\nt\n");
  p.run.stop(); await p.run.done;
  p.press("spatie"); await pause(50);
  expect(p.out).toBe("a\nb\ns\ns\nt\n");
});

it("'zend signaal en wacht' wacht, en een signaal aan jezelf zet de pagina niet vast", async () => {
  const p = play(codeFor(veldPlugin, [{ block: "zend_signaal_wacht", fields: SIG }, say("klaar"), { block: "wanneer_signaal", fields: SIG }, { block: "wacht", inputs: { SEC: 0.05 } }, say("eerst")]).code);
  await pause(300);
  expect(p.out).toBe("eerst\nklaar\n");
  p.run.stop(); await p.run.done;
  const q = play(codeFor(veldPlugin, [{ block: "zend_signaal", fields: SIG }, { block: "wanneer_signaal", fields: SIG }, { block: "zend_signaal", fields: SIG }]).code);
  await pause(200);
  q.run.stop(); await q.run.done;
});

it("een fout in een toetsscript stopt het programma met uitleg", async () => {
  const p = play("from gebeurtenissen import bij_toets\ndef f():\n    x = 1 / 0\nbij_toets('willekeurig', f)\n");
  const failed = p.run.done.catch((e) => e);
  await pause(100); p.press("q");
  const e = await failed;
  expect(explainError(e.message, e.line)).toMatch(/^Regel 3: delen door 0/);
});
