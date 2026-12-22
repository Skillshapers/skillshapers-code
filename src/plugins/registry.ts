import Ajv from "ajv";
import schema from "../../schema/plugin.schema.json";
import type { Plugin, PluginManifest } from "./types";

const manifests = import.meta.glob<PluginManifest>("../../plugins/*/plugin.json", { eager: true, import: "default" });
const drivers = import.meta.glob<string>("../../plugins/*/*.py", { eager: true, query: "?raw", import: "default" });
const scenes = import.meta.glob<string>("../../plugins/*/scene.svg", { eager: true, query: "?raw", import: "default" });

/** Volgorde in de kitkiezer. Kits die hier niet staan, komen er automatisch achter. */
const ORDER = ["speelveld", "slimme-kas", "barge-bot", "pico"];
const rank = (id: string) => (ORDER.indexOf(id) + 1 || 99);

export const plugins: Plugin[] = Object.entries(manifests)
  .map(([path, manifest]) => {
    const dir = path.replace(/plugin\.json$/, "");
    return { manifest, driver: drivers[`${dir}${manifest.python.module}.py`] ?? "", scene: scenes[`${dir}scene.svg`] ?? "" };
  })
  .sort((a, b) => rank(a.manifest.id) - rank(b.manifest.id));

const validate = new Ajv({ allErrors: true }).compile(schema);

/** Alle fouten in een plugin, leeg = goed. Gebruikt door de tests en door 'Eigen plugin testen'. */
export function pluginErrors(p: Plugin): string[] {
  if (!validate(p.manifest)) return (validate.errors ?? []).map((e) => `plugin.json ${e.instancePath || "/"}: ${e.message} ${JSON.stringify(e.params)}`);
  const m = p.manifest;
  const errors: string[] = [];
  const partIds = new Set(m.parts.map((x) => x.id));
  const pinIds = m.parts.flatMap((x) => x.pins.map((y) => y.id));
  const blocks = m.categories.flatMap((c) => c.blocks);
  const known = new Set([...pinIds.map((i) => `pin:${i}`), ...(m.settings ?? []).map((s) => `setting:${s.id}`)]);
  if (new Set(pinIds).size !== pinIds.length) errors.push("Elke pin heeft een uniek id nodig.");
  if (new Set(blocks.map((b) => b.id)).size !== blocks.length) errors.push("Elk blok heeft een uniek id nodig.");
  const expectedPins: Record<string, number> = { ultrasonic: 2, "onboard-led": 0, "internal-temp": 0 };
  for (const part of m.parts) {
    const n = expectedPins[part.kind] ?? 1;
    if (part.pins.length !== n) errors.push(`Onderdeel ${part.id}: soort ${part.kind} heeft ${n} pin(nen) nodig.`);
    for (const pin of part.pins) {
      if (pin.allowed && !pin.allowed.includes(pin.default)) errors.push(`Pin ${pin.id}: standaard GP${pin.default} staat niet in allowed.`);
      if (part.kind === "analog-in" && [pin.default, ...(pin.allowed ?? [])].some((g) => g < 26 || g > 28)) errors.push(`Pin ${pin.id}: analoog meten kan op de Pico alleen op GP26, GP27 en GP28.`);
    }
  }
  for (const b of blocks) {
    const inText = [...b.text.matchAll(/\{(\w+)\}/g)].map((x) => x[1]!);
    const inPy = [...b.python.matchAll(/\{(\w+)\}/g)].map((x) => x[1]!);
    const args = Object.keys(b.args ?? {});
    for (const a of args) if (!inText.includes(a) || !inPy.includes(a)) errors.push(`Blok ${b.id}: {${a}} moet in text én python staan.`);
    for (const a of [...inText, ...inPy]) if (!args.includes(a)) errors.push(`Blok ${b.id}: {${a}} staat niet in args.`);
    for (const n of b.needs ?? []) if (!partIds.has(n)) errors.push(`Blok ${b.id}: onderdeel ${n} bestaat niet.`);
  }
  for (const a of m.python.args ?? []) {
    for (const [, ref] of a.value.matchAll(/\{([\w:]+)\}/g)) if (!known.has(ref!)) errors.push(`python.args ${a.name}: {${ref}} bestaat niet.`);
    if (a.needs && !partIds.has(a.needs)) errors.push(`python.args ${a.name}: onderdeel ${a.needs} bestaat niet.`);
  }
  for (const e of m.effects ?? []) for (const id of [e.when, e.change]) if (id && !partIds.has(id)) errors.push(`effects: onderdeel ${id} bestaat niet.`);
  for (const [from, to] of Object.entries(m.renamed ?? {})) if (!blocks.some((b) => b.id === to) || blocks.some((b) => b.id === from)) errors.push(`renamed: ${from} naar ${to} klopt niet.`);
  if (!p.driver.includes(`class ${m.python.className}`)) errors.push(`${m.python.module}.py ontbreekt of heeft geen class ${m.python.className}.`);
  return errors;
}
