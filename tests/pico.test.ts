import { expect, it } from "vitest";
import { plugins } from "../src/plugins/registry";
import { Pico, type Transport } from "../src/runtime/pico";
import { FAKE_PICO } from "./helpers";

/** Een 'Pico' zonder hardware: de echte MicroPython-REPL, met hetzelfde raw-REPL-protocol als over USB. */
async function fakeSerial() {
  let listener: (s: string) => void = () => {};
  const mp = await (await import("@micropython/micropython-webassembly-pyscript/micropython.mjs") as any).loadMicroPython({ stdout: (d: Uint8Array) => listener(new TextDecoder().decode(d)), linebuffer: false }); // eslint-disable-line
  mp.runPython(FAKE_PICO);
  mp.replInit();
  const enc = new TextEncoder();
  const transport: Transport = { async write(t) { for (const c of enc.encode(t)) mp.replProcessChar(c); }, onData(f) { listener = f; }, async close() {} };
  return { mp, transport };
}

it("zet bestanden foutloos op de Pico, ook met aanhalingstekens en bijzondere tekens", async () => {
  const { mp, transport } = await fakeSerial();
  const kas = plugins.find((p) => p.manifest.id === "slimme-kas")!;
  const main = `print("é ' \\" \\\\ \\n één")\n# ${"x".repeat(700)}\n`;
  await new Pico(transport).install({ "slimme_kas.py": kas.driver, "main.py": main });
  expect(mp.FS.readFile("/slimme_kas.py", { encoding: "utf8" })).toBe(kas.driver);
  expect(mp.FS.readFile("/main.py", { encoding: "utf8" })).toBe(main);
});

it("stop werkt en laat de verbinding bruikbaar achter", async () => {
  const { mp, transport } = await fakeSerial();
  const pico = new Pico(transport);
  await pico.stop([14, 15]);
  await pico.stop([14, 15]);
  expect(mp.globals.get("p")).toBe(15);
});

it("geeft een duidelijke melding als er niets antwoordt", async () => {
  const doof: Transport = { async write() {}, onData() {}, async close() {} };
  await expect(new Pico(doof).stop([14])).rejects.toThrow("MicroPython");
});

