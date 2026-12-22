import { Order, PythonGenerator, pythonGenerator } from "blockly/python";
import type { KitConfig, Plugin, PluginManifest } from "../plugins/types";
import { allBlocks, Blockly, EVENT_HATS, pluginType } from "./core";

const MARK = /[ \t]*#§([^§]*)§/;

/**
 * Maakt leesbare MicroPython uit blokken. Uitgangspunt: een kind van 11 moet de code kunnen lezen,
 * dus geen hulpfuncties en geen verborgen omwegen.
 */
class KidPython extends PythonGenerator {
  imports = new Set<string>();
  setup = "";
  constructor() {
    super("SkillshapersPython");
    Object.assign(this.forBlock, pythonGenerator.forBlock);
    this.INDENT = "    ";
    this.addReservedWords("sleep,machine,time,random,klok,zet_klok_op_0,math,bij_toets,bij_signaal,zend_signaal,zend_signaal_en_wacht,floor,ceil,sqrt,sin,cos,tan,radians");
    // Zonder start-blok-inhoud blijft een leeg blokje geldig Python.
    this.PASS = this.INDENT + "pass\n";
  }
  /** Zet achter de eerste regel van elk blok een merkteken, zodat we regel en blok kunnen koppelen. */
  override scrub_(block: import("blockly/core").Block, code: string, thisOnly?: boolean): string {
    const marked = !block.outputConnection && code.includes("\n") ? code.replace("\n", `  #§${block.id.replace(/§/g, "")}§\n`) : code;
    return super.scrub_(block, marked, thisOnly);
  }
}
const g = new KidPython();
const val = (b: import("blockly/core").Block, name: string, order: Order, fallback: string) => g.valueToCode(b, name, order) || fallback;

g.forBlock["start"] = () => "";
g.forBlock["wacht"] = (b) => { g.imports.add("from time import sleep"); return `sleep(${val(b, "SEC", Order.NONE, "0")})\n`; };
g.forBlock["wacht_tot"] = (b) => { g.imports.add("from time import sleep"); return `while not ${val(b, "BOOL", Order.LOGICAL_NOT, "False")}:\n${g.INDENT}sleep(0.1)\n`; };
g.forBlock["herhaal_altijd"] = (b) => `while True:\n${g.statementToCode(b, "DO") || g.PASS}`;
g.forBlock["math_change"] = (b) => `${g.getVariableName(b.getFieldValue("VAR"))} += ${val(b, "DELTA", Order.NONE, "0")}\n`;
g.forBlock["math_random_int"] = (b) => { g.imports.add("from random import randint"); return [`randint(${val(b, "FROM", Order.NONE, "0")}, ${val(b, "TO", Order.NONE, "0")})`, Order.FUNCTION_CALL]; };
g.forBlock["controls_whileUntil"] = (b) => {
  const until = b.getFieldValue("MODE") === "UNTIL";
  const cond = val(b, "BOOL", until ? Order.LOGICAL_NOT : Order.NONE, "False");
  return `while ${until ? "not " : ""}${cond}:\n${g.statementToCode(b, "DO") || g.PASS}`;
};

g.forBlock["klok"] = () => { g.imports.add("from klok import klok"); return ["klok()", Order.FUNCTION_CALL]; };
g.forBlock["zet_klok"] = () => { g.imports.add("from klok import zet_klok_op_0"); return "zet_klok_op_0()\n"; };

/** Een getal dat in een tekstvakje is getypt, is een getal. Zo werkt '= 50' zoals een leerling verwacht, net als in Scratch. */
const loose = (b: import("blockly/core").Block, name: string, order: Order, fallback = "''") => {
  const t = b.getInputTargetBlock(name);
  const typed = t?.type === "text" ? String(t.getFieldValue("TEXT")).trim() : "";
  return /^-?\d+(\.\d+)?$/.test(typed) ? typed : val(b, name, order, fallback);
};
/** Alleen str() eromheen als het nog geen tekst is. */
const asText = (b: import("blockly/core").Block, name: string) => {
  const t = b.getInputTargetBlock(name);
  return !t || ["text", "tekst_samen", "letter_van"].includes(t.type) ? val(b, name, Order.ATOMIC, "''") : `str(${val(b, name, Order.NONE, "''")})`;
};
/** Blokken tellen vanaf 1, Python vanaf 0. */
const index = (b: import("blockly/core").Block) => { const n = val(b, "N", Order.ADDITIVE, "1"); return /^\d+$/.test(n) ? String(Number(n) - 1) : `${n} - 1`; };
const COMPARE: Record<string, string> = { GT: ">", LT: "<", EQ: "==", NEQ: "!=", GTE: ">=", LTE: "<=" };

g.forBlock["logic_compare"] = (b) => [`${loose(b, "A", Order.RELATIONAL)} ${COMPARE[b.getFieldValue("OP")]} ${loose(b, "B", Order.RELATIONAL)}`, Order.RELATIONAL];
g.forBlock["tekst_samen"] = (b) => [`${asText(b, "A")} + ${asText(b, "B")}`, Order.ADDITIVE];
g.forBlock["letter_van"] = (b) => [`${asText(b, "TEXT")}[${index(b)}]`, Order.MEMBER];
g.forBlock["lengte_van"] = (b) => [`len(${asText(b, "TEXT")})`, Order.FUNCTION_CALL];
g.forBlock["tekst_bevat"] = (b) => [`${asText(b, "PART")} in ${asText(b, "TEXT")}`, Order.RELATIONAL];
g.forBlock["afgerond"] = (b) => [`round(${val(b, "NUM", Order.NONE, "0")})`, Order.FUNCTION_CALL];
g.forBlock["functie_van"] = (b) => {
  const op = b.getFieldValue("OP") as string, n = val(b, "NUM", Order.NONE, "0");
  if (op === "abs") return [`abs(${n})`, Order.FUNCTION_CALL];
  const degrees = ["sin", "cos", "tan"].includes(op);
  g.imports.add(`from math import ${op}`);
  if (degrees) g.imports.add("from math import radians");
  return [degrees ? `${op}(radians(${n}))` : `${op}(${n})`, Order.FUNCTION_CALL];
};
g.forBlock["variables_set"] = (b) => `${g.getVariableName(b.getFieldValue("VAR"))} = ${loose(b, "VALUE", Order.NONE, "0")}\n`;

const listName = (b: import("blockly/core").Block) => g.getVariableName(b.getFieldValue("LIST"));
const item = (b: import("blockly/core").Block) => loose(b, "ITEM", Order.NONE);
g.forBlock["lijst"] = (b) => [listName(b), Order.ATOMIC];
g.forBlock["lijst_voeg_toe"] = (b) => `${listName(b)}.append(${item(b)})\n`;
g.forBlock["lijst_verwijder"] = (b) => `${listName(b)}.pop(${index(b)})\n`;
g.forBlock["lijst_leeg"] = (b) => `${listName(b)}.clear()\n`;
g.forBlock["lijst_voeg_in"] = (b) => `${listName(b)}.insert(${index(b)}, ${item(b)})\n`;
g.forBlock["lijst_vervang"] = (b) => `${listName(b)}[${index(b)}] = ${item(b)}\n`;
g.forBlock["lijst_item"] = (b) => [`${listName(b)}[${index(b)}]`, Order.MEMBER];
g.forBlock["lijst_lengte"] = (b) => [`len(${listName(b)})`, Order.FUNCTION_CALL];
g.forBlock["lijst_bevat"] = (b) => [`${loose(b, "ITEM", Order.RELATIONAL)} in ${listName(b)}`, Order.RELATIONAL];

// ---- gebeurtenissen: elk script wordt een functie, die we aanmelden bij een toets of signaal
const signalName = (b: import("blockly/core").Block) => (b.getField("SIGNAAL") as import("blockly/core").FieldVariable).getText();
const quoted = (s: string) => g.quote_(s);
for (const h of EVENT_HATS) g.forBlock[h] = () => "";
for (const [type, fn] of [["zend_signaal", "zend_signaal"], ["zend_signaal_wacht", "zend_signaal_en_wacht"]] as const)
  g.forBlock[type] = (b) => { g.imports.add(`from gebeurtenissen import ${fn}`); return `${fn}(${quoted(signalName(b))})\n`; };

function eventScript(b: import("blockly/core").Block, body: string): { def: string; register: string } {
  const key = b.type === "wanneer_toets";
  const what = key ? (b.getFieldValue("TOETS") as string) : signalName(b);
  const fn = key ? "bij_toets" : "bij_signaal";
  g.imports.add(`from gebeurtenissen import ${fn}`);
  const name = g.nameDB_!.getDistinctName(`wanneer_${key ? "toets" : "signaal"}_${what}`, Blockly.Names.NameType.PROCEDURE);
  const changed = new Set(b.getDescendants(false).filter((x) => ["variables_set", "math_change"].includes(x.type)).map((x) => g.getVariableName(x.getFieldValue("VAR"))));
  const globals = changed.size ? `${g.INDENT}global ${[...changed].join(", ")}\n` : "";
  return { def: `def ${name}():  #§${b.id.replace(/§/g, "")}§\n${globals}${body ? g.prefixLines(body, g.INDENT) : g.PASS}`.trimEnd(), register: `${fn}(${quoted(what)}, ${name})` };
}

export function registerPluginGenerators(m: PluginManifest) {
  g.addReservedWords([m.python.variable, m.python.className, m.python.module].join());
  for (const b of allBlocks(m)) {
    g.forBlock[pluginType(m, b)] = (blk) => {
      usesKit = true;
      const code = b.python.replace(/\{(\w+)\}/g, (_, name: string) => {
        const a = b.args![name]!;
        return a.type === "choice" ? blk.getFieldValue(name) : val(blk, name, Order.NONE, a.type === "text" ? "''" : "0");
      });
      return b.kind === "command" ? `${code}\n` : [code, Order.FUNCTION_CALL];
    };
  }
}
let usesKit = false;

/** Bijvoorbeeld: kas = SlimmeKas(sensor=26, pomp=14, licht=15) */
export function setupLines(m: PluginManifest, c: KitConfig): string[] {
  const args = (m.python.args ?? [])
    .filter((a) => !a.needs || c.enabled[a.needs])
    .map((a) => `${a.name}=${a.value.replace(/\{pin:(\w+)\}/g, (_, id: string) => String(c.pins[id])).replace(/\{setting:(\w+)\}/g, (_, id: string) => String(c.settings[id]))}`);
  return [`from ${m.python.module} import ${m.python.className}`, `${m.python.variable} = ${m.python.className}(${args.join(", ")})`];
}

/** Maakt van twee keer 'from math import ...' één regel. */
function mergeImports(lines: string[]): string {
  const names = new Map<string, string[]>();
  for (const line of lines) {
    const [, from, what] = /^from (\w+) import (.+)$/.exec(line) ?? [];
    if (from) names.set(from, [...(names.get(from) ?? []), what!]); else names.set(line, []);
  }
  return [...names].map(([from, what]) => (what.length ? `from ${from} import ${[...new Set(what)].join(", ")}` : from)).join("\n");
}

export interface Generated { code: string; lineToBlock: Map<number, string>; blockToLine: Map<string, number> }

export function generate(ws: import("blockly/core").Workspace, plugin: Plugin, config: KitConfig): Generated {
  g.imports.clear();
  usesKit = false;
  g.init(ws);
  const tops = ws.getTopBlocks(true);
  let main = "";
  const events: { def: string; register: string }[] = [];
  for (const b of tops) {
    const code = g.blockToCode(b);
    if (b.type === "start") main += code as string;
    else if (EVENT_HATS.includes(b.type)) events.push(eventScript(b, code as string));
  }
  // definitions_ bevat door Blockly zelf toegevoegde imports en de eigen blokken van de leerling.
  const defs = Object.entries((g as unknown as { definitions_: Record<string, string> }).definitions_);
  const own = defs.filter(([k, v]) => k !== "variables" && !/^(import|from)\s/.test(v)).map(([, v]) => v.trimEnd());
  const blocklyImports = defs.map(([, v]) => v).filter((v) => /^(import|from)\s/.test(v) && !/^from numbers/.test(v));
  const [imp, make] = setupLines(plugin.manifest, config);
  const vars = Blockly.Variables.allUsedVarModels(ws).filter((v) => v.getType() !== "signaal").map((v) => `${g.getVariableName(v.getId())} = ${v.getType() === "lijst" ? "[]" : "0"}`);
  const sections = [mergeImports([...g.imports, ...blocklyImports, ...(usesKit ? [imp!] : [])]), [...(usesKit ? [make!] : []), ...vars].join("\n"), ...own, ...events.map((e) => e.def), events.map((e) => e.register).join("\n"), main.trimEnd()].filter(Boolean);
  const lineToBlock = new Map<number, string>();
  const blockToLine = new Map<string, number>();
  const code = sections.join("\n\n").split("\n").map((line, i) => {
    const id = MARK.exec(line)?.[1];
    if (id) { lineToBlock.set(i + 1, id); blockToLine.set(id, i + 1); }
    return line.replace(MARK, "").trimEnd();
  }).join("\n");
  g.nameDB_?.reset();
  return { code: code ? code + "\n" : "", lineToBlock, blockToLine };
}
