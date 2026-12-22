import * as Blockly from "blockly/core";
import "blockly/blocks";
import * as nl from "blockly/msg/nl";
import type { KitConfig, PluginBlock, PluginManifest } from "../plugins/types";

/** Tinten van Scratch, maar donkerder: minimaal 4,5:1 contrast tegen witte bloktekst. */
const COLORS = {
  beweging: "#1F6BD6", uiterlijken: "#7A45E0", geluid: "#B23BB2", start: "#946000", besturen: "#B35900", waarnemen: "#1D7396",
  functies: "#2A7F2A", variabelen: "#C2410C", eigen: "#C9304F", pen: "#0B7A66", kit: "#3D4F73",
};
/**
 * Vaste categorienamen. Een plugin die zo'n naam gebruikt, krijgt vanzelf de kleur en plek die kinderen kennen uit Scratch en mBlock.
 * Elke andere naam is van de kit zelf en staat bovenaan.
 */
export const KNOWN: Record<string, { color: string; style: string }> = {
  Beweging: { color: COLORS.beweging, style: "motion_blocks" }, Uiterlijken: { color: COLORS.uiterlijken, style: "looks_blocks" },
  Geluid: { color: COLORS.geluid, style: "sound_blocks" }, Waarnemen: { color: COLORS.waarnemen, style: "sensing_blocks" }, Pen: { color: COLORS.pen, style: "pen_blocks" },
};
const style = (c: string) => ({ colourPrimary: c, colourSecondary: Blockly.utils.colour.blend(c, "#ffffff", 0.25)!, colourTertiary: Blockly.utils.colour.blend(c, "#000000", 0.78)! });

// Teksten volgen de officiële Nederlandse vertaling van Scratch (pakket scratch-l10n). Zie docs/BLOKKEN.md.
const messages = nl as unknown as Record<string, string>;
Blockly.setLocale({
  ...messages,
  CONTROLS_REPEAT_INPUT_DO: "", CONTROLS_WHILEUNTIL_INPUT_DO: "", CONTROLS_REPEAT_TITLE: "herhaal %1",
  CONTROLS_WHILEUNTIL_OPERATOR_WHILE: "herhaal zolang", CONTROLS_WHILEUNTIL_OPERATOR_UNTIL: "herhaal tot", CONTROLS_FLOW_STATEMENTS_OPERATOR_BREAK: "stop deze herhaling",
  MATH_RANDOM_INT_TITLE: "willekeurig getal tussen %1 en %2",
  MATH_MODULO_TITLE: "%1 modulo %2",
  PROCEDURES_DEFNORETURN_TITLE: "definieer", PROCEDURES_DEFRETURN_TITLE: "definieer", PROCEDURES_DEFNORETURN_PROCEDURE: "mijn blok", PROCEDURES_DEFNORETURN_DO: "",
});

const LIST = "lijst";
const SIGNAL = "signaal";
/** Blokken waar een eigen script mee begint, naast 'start'. */
export const EVENT_HATS = ["wanneer_toets", "wanneer_signaal"];
/** Gebeurtenissen laten scripts tegelijk lopen. Dat kan alleen in de browser, en we bieden het alleen aan op het niveau Blokken. */
export const hasEvents = (m: PluginManifest, level: number) => m.target === "browser" && level === 1;
const value = (name: string, check?: string) => ({ type: "input_value", name, ...(check ? { check } : {}) });
const list = { type: "field_variable", name: "LIST", variable: "mijn lijst", variableTypes: [LIST], defaultType: LIST };
const signal = { type: "field_variable", name: "SIGNAAL", variable: "bericht1", variableTypes: [SIGNAL], defaultType: SIGNAL };
const KEY_OPTIONS = [["spatiebalk", "spatie"], ["pijltje omhoog", "omhoog"], ["pijltje omlaag", "omlaag"], ["pijltje rechts", "rechts"], ["pijltje links", "links"], ["willekeurig", "willekeurig"], ...[..."abcdefghijklmnopqrstuvwxyz0123456789"].map((k) => [k, k])];
const variable = { type: "field_variable", name: "VAR", variable: "mijn variabele", variableTypes: [""], defaultType: "" };
const command = (s: string) => ({ previousStatement: null, nextStatement: null, inputsInline: true, style: s });
const reporter = (s: string, output: string | null = null) => ({ output, inputsInline: true, style: s });

// Blokken waarvan Blockly zelf een versie heeft met een tandwieltje of andere tekst: die vervangen we.
for (const t of ["controls_if", "controls_ifelse", "logic_compare", "variables_get", "variables_set", "math_change", "text_print", "text"]) delete Blockly.Blocks[t];
Blockly.defineBlocksWithJsonArray([
  { type: "start", message0: "wanneer op Start wordt geklikt", nextStatement: null, style: "start_blocks", tooltip: "Alles onder dit blok wordt uitgevoerd, van boven naar beneden." },
  // Gebeurtenissen
  { type: "wanneer_toets", message0: "wanneer %1 is ingedrukt", args0: [{ type: "field_dropdown", name: "TOETS", options: KEY_OPTIONS }], nextStatement: null, style: "start_blocks", tooltip: "Werkt zolang je programma draait." },
  { type: "wanneer_signaal", message0: "wanneer ik signaal %1 ontvang", args0: [signal], nextStatement: null, style: "start_blocks", tooltip: "Begint opnieuw als het signaal nog een keer komt." },
  { type: "zend_signaal", message0: "zend signaal %1", args0: [signal], ...command("event_blocks"), tooltip: "Start alle scripts die op dit signaal wachten." },
  { type: "zend_signaal_wacht", message0: "zend signaal %1 en wacht", args0: [signal], ...command("event_blocks"), tooltip: "Gaat pas verder als die scripts klaar zijn." },
  { type: "text", message0: "%1", args0: [{ type: "field_input", name: "TEXT", text: "" }], ...reporter("text_blocks", "String") },
  { type: "text_print", message0: "schrijf %1 in het logboek", args0: [value("TEXT")], ...command("log_blocks") },
  // Besturen
  { type: "wacht", message0: "wacht %1 sec.", args0: [value("SEC", "Number")], ...command("besturen_blocks"), tooltip: "Even niets doen." },
  { type: "wacht_tot", message0: "wacht tot %1", args0: [value("BOOL", "Boolean")], ...command("besturen_blocks"), tooltip: "Gaat pas verder als het waar is." },
  { type: "herhaal_altijd", message0: "herhaal", message1: "%1", args1: [{ type: "input_statement", name: "DO" }], previousStatement: null, style: "besturen_blocks", tooltip: "Blijft herhalen tot je op Stop klikt." },
  { type: "controls_if", message0: "als %1 dan", args0: [value("IF0", "Boolean")], message1: "%1", args1: [{ type: "input_statement", name: "DO0" }], ...command("besturen_blocks"), tooltip: "Doet dit alleen als het waar is." },
  { type: "controls_ifelse", message0: "als %1 dan", args0: [value("IF0", "Boolean")], message1: "%1", args1: [{ type: "input_statement", name: "DO0" }], message2: "anders %1", args2: [{ type: "input_statement", name: "ELSE" }], ...command("besturen_blocks"), tooltip: "Kiest tussen twee dingen." },
  // Waarnemen
  { type: "klok", message0: "klok", ...reporter("sensing_blocks", "Number"), tooltip: "Seconden sinds de start." },
  { type: "zet_klok", message0: "zet klok op 0", ...command("sensing_blocks") },
  // Functies
  { type: "logic_compare", message0: "%1 %2 %3", args0: [value("A"), { type: "field_dropdown", name: "OP", options: [[">", "GT"], ["<", "LT"], ["=", "EQ"], ["≠", "NEQ"], ["≥", "GTE"], ["≤", "LTE"]] }, value("B")], ...reporter("logic_blocks", "Boolean") },
  { type: "tekst_samen", message0: "voeg %1 en %2 samen", args0: [value("A"), value("B")], ...reporter("text_blocks", "String"), tooltip: "Plakt twee teksten aan elkaar. Zet zelf een spatie waar die nodig is." },
  { type: "letter_van", message0: "letter %1 van %2", args0: [value("N", "Number"), value("TEXT")], ...reporter("text_blocks", "String") },
  { type: "lengte_van", message0: "lengte van %1", args0: [value("TEXT")], ...reporter("text_blocks", "Number") },
  { type: "tekst_bevat", message0: "%1 bevat %2?", args0: [value("TEXT"), value("PART")], ...reporter("text_blocks", "Boolean") },
  { type: "afgerond", message0: "afgerond %1", args0: [value("NUM", "Number")], ...reporter("math_blocks", "Number") },
  { type: "functie_van", message0: "%1 van %2", args0: [{ type: "field_dropdown", name: "OP", options: [["absoluut", "abs"], ["beneden", "floor"], ["boven", "ceil"], ["wortel", "sqrt"], ["sin", "sin"], ["cos", "cos"], ["tan", "tan"]] }, value("NUM", "Number")], ...reporter("math_blocks", "Number"), tooltip: "Beneden en boven ronden af op een heel getal." },
  // Variabelen en lijsten
  { type: "variables_get", message0: "%1", args0: [variable], ...reporter("variable_blocks") },
  { type: "variables_set", message0: "maak %1 %2", args0: [variable, value("VALUE")], ...command("variable_blocks") },
  { type: "math_change", message0: "verander %1 met %2", args0: [variable, value("DELTA", "Number")], ...command("variable_blocks") },
  { type: "lijst", message0: "%1", args0: [list], ...reporter("list_blocks") },
  { type: "lijst_voeg_toe", message0: "voeg %1 toe aan %2", args0: [value("ITEM"), list], ...command("list_blocks") },
  { type: "lijst_verwijder", message0: "verwijder %1 van %2", args0: [value("N", "Number"), list], ...command("list_blocks") },
  { type: "lijst_leeg", message0: "verwijder alle van %1", args0: [list], ...command("list_blocks") },
  { type: "lijst_voeg_in", message0: "voeg %1 toe op %2 van %3", args0: [value("ITEM"), value("N", "Number"), list], ...command("list_blocks") },
  { type: "lijst_vervang", message0: "vervang item %1 van %2 door %3", args0: [value("N", "Number"), list, value("ITEM")], ...command("list_blocks") },
  { type: "lijst_item", message0: "item %1 van %2", args0: [value("N", "Number"), list], ...reporter("list_blocks") },
  { type: "lijst_lengte", message0: "lengte van %1", args0: [list], ...reporter("list_blocks", "Number") },
  { type: "lijst_bevat", message0: "%1 bevat %2?", args0: [list, value("ITEM")], ...reporter("list_blocks", "Boolean") },
]);

export const theme = Blockly.Theme.defineTheme("skillshapers", {
  name: "skillshapers",
  base: Blockly.Themes.Zelos,
  blockStyles: {
    start_blocks: { ...style(COLORS.start), hat: "cap" }, event_blocks: style(COLORS.start), besturen_blocks: style(COLORS.besturen), loop_blocks: style(COLORS.besturen), logic_blocks: style(COLORS.functies),
    math_blocks: style(COLORS.functies), text_blocks: style(COLORS.functies), variable_blocks: style(COLORS.variabelen), list_blocks: style(COLORS.variabelen), procedure_blocks: style(COLORS.eigen), kit_blocks: style(COLORS.kit),
    log_blocks: style(COLORS.uiterlijken), ...Object.fromEntries(Object.values(KNOWN).map((k) => [k.style, style(k.color)])),
  },
  fontStyle: { family: "'Plus Jakarta Sans Variable', Arial, sans-serif", weight: "700", size: 12 },
  componentStyles: { workspaceBackgroundColour: "#FCFAF6", toolboxBackgroundColour: "#FFFDF9", flyoutBackgroundColour: "#F3EDE4", flyoutOpacity: 1, scrollbarColour: "#8A8378", scrollbarOpacity: 0.5 },
});

const pluginType = (m: PluginManifest, b: PluginBlock) => `${m.id}/${b.id}`;
export const allBlocks = (m: PluginManifest) => m.categories.flatMap((c) => c.blocks);

/** Bewaarde projecten blijven werken als een blok in een nieuwe versie van de plugin anders heet. */
export function migrate<T extends object | undefined>(m: PluginManifest, workspace: T): T {
  if (!workspace || !m.renamed) return workspace;
  return JSON.parse(JSON.stringify(workspace), (k, v) => (k === "type" && typeof v === "string" && v.startsWith(`${m.id}/`) ? `${m.id}/${m.renamed![v.slice(m.id.length + 1)] ?? v.slice(m.id.length + 1)}` : v)) as T;
}

/** Maakt van de blokbeschrijving in plugin.json een echt Blockly-blok. */
export function registerPluginBlocks(m: PluginManifest) {
  for (const [b, look] of m.categories.flatMap((c) => c.blocks.map((b) => [b, KNOWN[c.name]?.style ?? "kit_blocks"] as const))) {
    let n = 0;
    const args0: object[] = [];
    const message0 = b.text.replace(/%/g, "%%").replace(/\{(\w+)\}/g, (_, name: string) => {
      const a = b.args![name]!;
      args0.push(a.type === "choice" ? { type: "field_dropdown", name, options: a.options } : { type: "input_value", name, ...(a.type === "number" ? { check: "Number" } : {}) });
      return `%${++n}`;
    });
    Blockly.Blocks[pluginType(m, b)] = {
      init(this: Blockly.Block) {
        this.jsonInit({ message0, args0, inputsInline: true, style: look, tooltip: b.help ?? "", ...(b.kind === "command" ? { previousStatement: null, nextStatement: null } : { output: b.kind === "boolean" ? "Boolean" : null }) });
      },
    };
  }
}

const num = (NUM: number) => ({ shadow: { type: "math_number", fields: { NUM } } });
const txt = (TEXT: string) => ({ shadow: { type: "text", fields: { TEXT } } });
const block = (type: string, inputs?: object, fields?: object) => ({ kind: "block", type, ...(inputs ? { inputs } : {}), ...(fields ? { fields } : {}) });

function shadows(b: PluginBlock) {
  const out: Record<string, object> = {};
  for (const [k, a] of Object.entries(b.args ?? {})) if (a.type !== "choice") out[k] = a.type === "number" ? num(a.default) : txt(a.default);
  return out;
}

/** Zelfde categorieën, volgorde en namen als Scratch. Wat van de kit is, staat bovenaan. */
export function buildToolbox(m: PluginManifest, c: KitConfig, events = false) {
  const available = (b: PluginBlock) => (b.needs ?? []).every((n) => c.enabled[n]);
  const own = (name: string) => m.categories.filter((g) => g.name === name).flatMap((g) => g.blocks.filter(available).map((b) => block(pluginType(m, b), shadows(b))));
  const cat = (name: string, colour: string, contents: object[]) => (contents.length ? [{ kind: "category", name, colour, contents }] : []);
  const compare = (OP: string, v: object, w: object) => block("logic_compare", { A: v, B: w }, { OP });
  const math = (OP: string) => block("math_arithmetic", { A: num(1), B: num(1) }, { OP });
  return {
    kind: "categoryToolbox",
    contents: [
      ...m.categories.filter((g) => !KNOWN[g.name]).flatMap((g) => cat(g.name, COLORS.kit, own(g.name))),
      ...cat("Beweging", COLORS.beweging, own("Beweging")),
      ...cat("Uiterlijken", COLORS.uiterlijken, [...own("Uiterlijken"), block("text_print", { TEXT: txt("Hallo!") })]),
      ...cat("Geluid", COLORS.geluid, own("Geluid")),
      ...(events ? [{ kind: "category", name: "Gebeurtenissen", colour: COLORS.start, custom: "SK_GEBEURTENISSEN" }] : cat("Gebeurtenissen", COLORS.start, [block("start")])),
      ...cat("Besturen", COLORS.besturen, [block("wacht", { SEC: num(1) }), block("controls_repeat_ext", { TIMES: num(10) }), block("herhaal_altijd"), block("controls_if"), block("controls_ifelse"), block("wacht_tot"), block("controls_whileUntil", undefined, { MODE: "UNTIL" }), block("controls_flow_statements")]),
      ...cat("Waarnemen", COLORS.waarnemen, [...own("Waarnemen"), block("klok"), block("zet_klok")]),
      ...cat("Functies", COLORS.functies, [
        math("ADD"), math("MINUS"), math("MULTIPLY"), math("DIVIDE"), block("math_random_int", { FROM: num(1), TO: num(10) }),
        compare("GT", num(0), num(50)), compare("LT", num(0), num(50)), compare("EQ", txt(""), txt("50")),
        block("logic_operation", undefined, { OP: "AND" }), block("logic_operation", undefined, { OP: "OR" }), block("logic_negate"),
        block("tekst_samen", { A: txt("appel "), B: txt("banaan") }), block("letter_van", { N: num(1), TEXT: txt("appel") }), block("lengte_van", { TEXT: txt("appel") }), block("tekst_bevat", { TEXT: txt("appel"), PART: txt("a") }),
        block("math_modulo", { DIVIDEND: num(64), DIVISOR: num(10) }), block("afgerond", { NUM: num(3.1) }), block("functie_van", { NUM: num(9) }, { OP: "sqrt" }),
        block("logic_boolean"), block("text"),
      ]),
      { kind: "category", name: "Variabelen", colour: COLORS.variabelen, custom: "SK_VARIABELEN" },
      { kind: "category", name: "Mijn blokken", colour: COLORS.eigen, custom: "PROCEDURE" },
      ...cat("Pen", COLORS.pen, own("Pen")),
    ],
  };
}

/** Categorieën die meegroeien: variabelen en lijsten samen, en signalen, net als in Scratch. */
export function registerVariables(ws: import("blockly/core").WorkspaceSvg) {
  ws.registerButtonCallback("SK_VAR", () => Blockly.Variables.createVariableButtonHandler(ws, undefined, ""));
  ws.registerButtonCallback("SK_LIST", () => Blockly.Variables.createVariableButtonHandler(ws, undefined, LIST));
  ws.registerButtonCallback("SK_SIGNAAL", () => Blockly.Variables.createVariableButtonHandler(ws, undefined, SIGNAL));
  ws.registerToolboxCategoryCallback("SK_GEBEURTENISSEN", () => {
    const s = ws.getVariableMap().getVariablesOfType(SIGNAL).at(-1);
    const field = s && { SIGNAAL: { id: s.getId(), name: s.getName(), type: s.getType() } };
    return [
      block("start"), block("wanneer_toets"), block("wanneer_signaal", undefined, field), block("zend_signaal", undefined, field), block("zend_signaal_wacht", undefined, field),
      { kind: "button", text: "Maak een signaal", callbackkey: "SK_SIGNAAL" },
    ] as unknown as import("blockly/core").utils.toolbox.FlyoutDefinition;
  });
  ws.registerToolboxCategoryCallback("SK_VARIABELEN", () => {
    const models = (type: string) => ws.getVariableMap().getVariablesOfType(type);
    const field = (key: string, v: { getId(): string; getName(): string; getType(): string }) => ({ [key]: { id: v.getId(), name: v.getName(), type: v.getType() } });
    const vars = models(""), lists = models(LIST);
    const v = vars.at(-1), l = lists.at(-1);
    const onList = (type: string, inputs?: object) => block(type, inputs, field("LIST", l!));
    return [
      { kind: "button", text: "Maak een variabele", callbackkey: "SK_VAR" },
      ...vars.map((x) => block("variables_get", undefined, field("VAR", x))),
      ...(v ? [block("variables_set", { VALUE: txt("0") }, field("VAR", v)), block("math_change", { DELTA: num(1) }, field("VAR", v))] : []),
      { kind: "button", text: "Maak een lijst", callbackkey: "SK_LIST" },
      ...lists.map((x) => block("lijst", undefined, field("LIST", x))),
      ...(l ? [onList("lijst_voeg_toe", { ITEM: txt("ding") }), onList("lijst_verwijder", { N: num(1) }), onList("lijst_leeg"), onList("lijst_voeg_in", { ITEM: txt("ding"), N: num(1) }), onList("lijst_vervang", { N: num(1), ITEM: txt("ding") }), onList("lijst_item", { N: num(1) }), onList("lijst_lengte"), onList("lijst_bevat", { ITEM: txt("ding") })] : []),
    ] as unknown as import("blockly/core").utils.toolbox.FlyoutDefinition;
  });
}

export { Blockly, pluginType };
