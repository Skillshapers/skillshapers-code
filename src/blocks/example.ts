import type { ExampleNode, PluginManifest } from "../plugins/types";
import { allBlocks, EVENT_HATS } from "./core";

/** Gebruikt dit voorbeeld scripts die tegelijk lopen? */
export const usesEvents = (nodes: ExampleNode[]) => nodes.some((n) => EVENT_HATS.includes(n.block));

type State = { type: string; fields?: object; inputs?: Record<string, { block?: State; shadow?: State }>; next?: { block: State }; extraState?: object };

/** Zet de compacte voorbeelden uit plugin.json om naar een Blockly-werkblad. */
export function exampleToWorkspace(m: PluginManifest, nodes: ExampleNode[]) {
  const kitBlocks = new Set(allBlocks(m).map((b) => b.id));
  const variables = new Map<string, { id: string; type: string }>();
  const conv = (n: ExampleNode): State => {
    const s: State = { type: kitBlocks.has(n.block) ? `${m.id}/${n.block}` : n.block };
    if (n.fields) s.fields = Object.fromEntries(Object.entries(n.fields).map(([k, v]) => {
      const type = ({ VAR: "", LIST: "lijst", SIGNAAL: "signaal" } as Record<string, string>)[k];
      if (type === undefined) return [k, v];
      variables.set(String(v), { id: `var_${v}`, type });
      return [k, { id: `var_${v}` }];
    }));
    if (n.inputs) {
      s.inputs = {};
      for (const [k, v] of Object.entries(n.inputs)) {
        if (typeof v === "number") s.inputs[k] = { shadow: { type: "math_number", fields: { NUM: v } } };
        else if (typeof v === "string") s.inputs[k] = { shadow: { type: "text", fields: { TEXT: v } } };
        else { const b = Array.isArray(v) ? chain(v) : conv(v); if (b) s.inputs[k] = { block: b }; }
      }
    }
    return s;
  };
  const chain = (list: ExampleNode[]): State | undefined => list.map(conv).reduceRight<State | undefined>((next, s) => (next ? { ...s, next: { block: next } } : s), undefined);
  // Een 'wanneer'-blok in de lijst begint een nieuw script, rechts naast het vorige.
  const scripts: ExampleNode[][] = [[]];
  for (const n of nodes) if (EVENT_HATS.includes(n.block)) scripts.push([n]); else scripts.at(-1)!.push(n);
  const first = chain(scripts[0]!);
  const start = { type: "start", x: 48, y: 40, deletable: false, ...(first ? { next: { block: first } } : {}) };
  const others = scripts.slice(1).map((s, i) => ({ ...chain(s)!, x: 360, y: 40 + i * 190 }));
  return { blocks: { languageVersion: 0, blocks: [start, ...others] }, variables: [...variables].map(([name, v]) => ({ name, ...v })) };
}
