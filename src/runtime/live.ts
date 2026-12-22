import { setupLines } from "../blocks/generator";
import { activeParts } from "../plugins/config";
import type { KitConfig, PluginManifest } from "../plugins/types";

const MARK = "~meting";

/** Een klein programma dat steeds alle sensoren van de kit afleest. Leeg als de kit niets te meten heeft. */
export function liveProgram(m: PluginManifest, c: KitConfig): string {
  const sensors = activeParts(m, c).filter((p) => p.sim?.live);
  if (!sensors.length) return "";
  return ["from time import sleep", ...setupLines(m, c), "while True:", ...sensors.map((p) => `    print("${MARK}", "${p.id}", ${p.sim!.live})`), "    sleep(0.3)", ""].join("\n");
}

/** Haalt metingen uit de tekst van de Pico. Losse stukjes worden bewaard tot de regel compleet is. */
export function liveReader(onValue: (part: string, value: number) => void): (text: string) => void {
  let rest = "";
  return (text) => {
    const lines = (rest + text).split(/\r?\n/);
    rest = lines.pop()!;
    for (const line of lines) {
      const [, part, value] = /^~meting (\w+) (-?\d+(?:\.\d+)?)$/.exec(line.trim()) ?? [];
      if (part) onValue(part, Number(value));
    }
  };
}
