/** Praat met MicroPython op de Pico via de 'raw REPL'. Los van Web Serial, zodat we dit zonder hardware kunnen testen. */
export interface Transport { write(text: string): Promise<void>; onData(fn: (text: string) => void): void; close(): Promise<void> }

export class PicoError extends Error {}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Pico {
  private buf = "";
  private raw = false;
  private wake?: () => void;
  /** Wat het programma op de Pico print. */
  onOutput: (text: string) => void = () => {};

  constructor(private t: Transport) {
    t.onData((s) => {
      if (this.raw) { this.buf += s; this.wake?.(); } else this.onOutput(s);
    });
  }
  private async until(end: string, ms = 4000): Promise<string> {
    const limit = Date.now() + ms;
    for (;;) {
      const i = this.buf.indexOf(end);
      if (i >= 0) { const out = this.buf.slice(0, i); this.buf = this.buf.slice(i + end.length); return out; }
      const left = limit - Date.now();
      if (left <= 0) throw new PicoError("De Pico antwoordt niet. Trek de USB-kabel los, steek hem er weer in en probeer het opnieuw. Nieuwe Pico? Zet er eerst MicroPython op.");
      await new Promise<void>((r) => { const h = setTimeout(r, left); this.wake = () => { clearTimeout(h); r(); }; });
    }
  }
  /** Onderbreekt het lopende programma en opent de raw REPL. */
  private async enter() {
    this.raw = true;
    await this.t.write("\r\x03\x03");
    await pause(150);
    this.buf = "";
    await this.t.write("\r\x01");
    await this.until("raw REPL; CTRL-B to exit\r\n>");
  }
  private async exec(code: string): Promise<string> {
    // Kleine stukjes: de USB-buffer van de Pico is klein.
    for (let i = 0; i < code.length; i += 200) { await this.t.write(code.slice(i, i + 200)); await pause(5); }
    await this.t.write("\x04");
    await this.until("OK");
    const out = await this.until("\x04", 8000);
    const err = await this.until("\x04", 8000);
    await this.until(">");
    if (err) throw new PicoError(err);
    return out;
  }
  private async writeFile(path: string, content: string) {
    await this.exec(`f = open(${JSON.stringify(path)}, "w")`);
    const chars = [...content];
    for (let i = 0; i < chars.length; i += 300) await this.exec(`f.write(${JSON.stringify(chars.slice(i, i + 300).join(""))})`);
    await this.exec("f.close()");
  }
  private async leave(restart: boolean) {
    await this.t.write("\x02");
    await pause(100);
    this.buf = "";
    this.raw = false;
    if (restart) await this.t.write("\x04");
  }
  /** Zet het stuurbestand en main.py op de Pico en start opnieuw. Daarna werkt de kit ook zonder laptop. */
  async install(files: Record<string, string>, progress: (text: string) => void = () => {}) {
    try {
      await this.enter();
      for (const [name, content] of Object.entries(files)) { progress(`${name} wordt opgeslagen`); await this.writeFile(name, content); }
    } catch (e) { this.raw = false; throw e; }
    await this.leave(true);
  }
  /** Laat de Pico blijven meten. Regels komen binnen via onOutput; main.py blijft staan zoals hij was. */
  async measure(files: Record<string, string>, code: string) {
    try {
      await this.enter();
      for (const [name, content] of Object.entries(files)) await this.writeFile(name, content);
      // Een eerder geladen stuurbestand vergeten, anders draait de oude versie.
      await this.exec(`import sys\nfor m in ${JSON.stringify(Object.keys(files).map((f) => f.replace(/\.py$/, "")))}:\n    sys.modules.pop(m, None)\n`);
      await this.t.write(code + "\x04");
      await this.until("OK");
    } catch (e) { this.raw = false; throw e; }
    const rest = this.buf;
    this.buf = "";
    this.raw = false;
    if (rest) this.onOutput(rest);
  }
  /**
   * Stopt het programma en maakt alle uitgangen laag, zodat een pomp nooit blijft lopen.
   * Bewust laag en niet 'loslaten' (Pin.IN): de RP2350 van de Pico 2 kan een losgelaten pin halfhoog vasthouden (erratum E9).
   */
  async stop(pins: number[]) {
    try {
      await this.enter();
      await this.exec(`from machine import Pin\nfor p in ${JSON.stringify(pins)}:\n    Pin(p, Pin.OUT, value=0)\n`);
    } catch (e) { this.raw = false; throw e; }
    await this.leave(false);
  }
  close() { return this.t.close(); }
}
