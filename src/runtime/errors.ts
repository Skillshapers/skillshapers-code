/** Vertaalt Python-fouten (simulator en Pico) naar een zin waar een leerling iets mee kan. */
export function explainError(message: string, line?: number): string {
  const nr = line ?? Number(/(?:line )(\d+)(?!.*line \d)/s.exec(message)?.[1] ?? 0);
  const where = nr ? `Regel ${nr}: ` : "";
  const text = message.trim().split("\n").pop() ?? message;
  const name = /name '(\w+)'/.exec(text)?.[1];
  const rules: [RegExp, string][] = [
    [/NameError/, name ? `ik ken het woord '${name}' niet. Kijk of je het goed hebt getypt.` : "ik ken een woord in deze regel niet. Kijk of je het goed hebt getypt."],
    [/ZeroDivisionError/, "delen door 0 kan niet. Verander het getal waar je door deelt."],
    [/IndentationError|unindent|indent/i, "de regel begint niet op de goede plek. Gebruik 4 spaties om in te springen."],
    [/SyntaxError|bad input|bad token|EOF|EOL/, "hier klopt de schrijfwijze niet. Mis je een haakje, dubbele punt of aanhalingsteken?"],
    [/AttributeError/, "dit onderdeel kan dat niet. Kijk of de naam achter de punt klopt."],
    [/TypeError/, "hier passen twee dingen niet bij elkaar, bijvoorbeeld tekst en een getal."],
    [/RuntimeError: (.+)/, /RuntimeError: ([^\n]+?)(?: on line \d+)?$/.exec(text)?.[1] ?? "er ging iets mis."],
    [/ImportError|ModuleNotFound/, "ik kan dit bestand niet vinden. Kijk of de naam na 'import' klopt."],
  ];
  const hit = rules.find(([r]) => r.test(message));
  const zin = hit ? hit[1] : `er ging iets mis (${text}).`;
  return where + (where ? zin : zin[0]!.toUpperCase() + zin.slice(1));
}
