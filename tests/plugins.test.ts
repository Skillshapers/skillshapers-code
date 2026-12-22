import { describe, expect, it } from "vitest";
import { pluginErrors, plugins } from "../src/plugins/registry";
import { defaultConfig, mergeConfig, outputPins, wiringProblems } from "../src/plugins/config";
import { SimBoard } from "../src/runtime/board";
import { runSim } from "../src/runtime/sim";
import { allBlocks } from "../src/blocks/core";
import { programFiles } from "../src/plugins/files";
import { Veld } from "../src/ui/Veld";
import { allOn, codeFor, FAKE_PICO, microPython } from "./helpers";

/** Het echte speelveld, met een leerling die op elke vraag 7 antwoordt. */
function speelveld() {
  const veld = new Veld();
  veld.onChange(() => { if (veld.question) setTimeout(() => veld.answer("7"), 5); });
  return veld;
}

// Elke map in plugins/ doorloopt vanzelf al deze controles. Een nieuwe plugin heeft dus geen eigen test nodig.
describe.each(plugins.map((p) => [p.manifest.id, p] as const))("plugin %s", (_, p) => {
  it("voldoet aan het schema en klopt inhoudelijk", () => expect(pluginErrors(p)).toEqual([]));
  it("heeft het vaste onderdeel Waarnemen", () => expect(p.manifest.categories.map((c) => c.name)).toContain("Waarnemen"));
  it("heeft een aansluiting zonder botsingen, ook met alles aan", () => expect(wiringProblems(p.manifest, allOn(p))).toEqual([]));

  it.each(p.manifest.challenges.map((c) => [c.title, c] as const))("opdracht '%s' draait in de simulator", async (_t, c) => {
    const { code } = codeFor(p, c.example);
    const board = new SimBoard(p, defaultConfig(p.manifest));
    const run = runSim({ code, files: programFiles(p), hosts: { _bord: board.host, _veld: speelveld().host as never }, onOutput() {} });
    const timer = setTimeout(() => run.stop(), 500);
    await run.done;
    clearTimeout(timer);
  });

  it.runIf(p.manifest.target === "pico")("opdrachten en alle blokken draaien in echte MicroPython", async () => {
    const example = allBlocks(p.manifest).map((b) => ({ block: b.id, inputs: Object.fromEntries(Object.entries(b.args ?? {}).flatMap(([k, a]) => (a.type === "choice" ? [] : [[k, a.default]]))) }));
    const programs = p.manifest.challenges.map((c) => codeFor(p, c.example, allOn(p)).code);
    for (const e of example) programs.push(codeFor(p, allBlocks(p.manifest).find((b) => b.id === e.block)!.kind === "command" ? [e] : [{ block: "text_print", inputs: { TEXT: e } }], allOn(p)).code);
    for (const code of programs) {
      const m = await microPython();
      m.runPython(FAKE_PICO);
      m.FS.writeFile(`/${p.manifest.python.module}.py`, p.driver);
      m.runPython("import sys\nsys.path.append('/')");
      m.runPython(`try:\n${code.split("\n").map((l) => "    " + l).join("\n")}\nexcept Klaar:\n    pass`);
    }
  });
});

it("de pomp gaat altijd uit, ook als het programma halverwege stopt", async () => {
  const kas = plugins.find((p) => p.manifest.id === "slimme-kas")!;
  const m = await microPython();
  m.runPython(FAKE_PICO + "\nTeller.n = 40\n");
  m.FS.writeFile("/slimme_kas.py", kas.driver);
  m.runPython("import sys\nsys.path.append('/')\nfrom slimme_kas import SlimmeKas\nk = SlimmeKas()\ntry:\n    k.pomp(5)\nexcept Klaar:\n    pass\nlaatste = str(log[-2:])");
  expect(m.globals.get("laatste")).toBe("[(14, 1), (14, 0)]");
});

it("meet 0 tot 100 procent, ook met een sensor die andersom werkt", async () => {
  const kas = plugins.find((p) => p.manifest.id === "slimme-kas")!;
  const m = await microPython();
  m.runPython(FAKE_PICO);
  m.FS.writeFile("/slimme_kas.py", kas.driver);
  m.runPython("import sys\nsys.path.append('/')\nfrom slimme_kas import SlimmeKas\nr = str([SlimmeKas(droog=9000, nat=50000).bodemvocht(), SlimmeKas(droog=50000, nat=9000).bodemvocht(), SlimmeKas(droog=13000, nat=5000).bodemvocht()])");
  expect(m.globals.get("r")).toBe("[0, 100, 50]");
});

it("waarschuwt bij dubbele pinnen en bij servo en licht op één PWM-blok", () => {
  const m = plugins.find((p) => p.manifest.id === "slimme-kas")!.manifest;
  const c = allOn({ manifest: m, driver: "", scene: "" });
  expect(wiringProblems(m, { ...c, pins: { ...c.pins, licht: 14 } })[0]).toContain("GP14");
  expect(wiringProblems(m, { ...c, pins: { ...c.pins, licht: 17 } })[0]).toContain("storen elkaar");
  expect(mergeConfig(m, { pins: { sensor: 3, pomp: 17 } }).pins).toMatchObject({ sensor: 26, pomp: 17 });
});

it("Stop zet alleen uitgangen laag, nooit een sensorpin", () => {
  const pins = (id: string) => { const p = plugins.find((x) => x.manifest.id === id)!; return outputPins(p.manifest, allOn(p)); };
  expect(pins("slimme-kas")).toEqual([14, 15, 16]);
  expect(pins("barge-bot")).toEqual([10, 11, 16, 18]);
});
