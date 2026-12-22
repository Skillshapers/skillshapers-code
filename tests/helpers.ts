import * as mp from "@micropython/micropython-webassembly-pyscript/micropython.mjs";
import type { KitConfig, Plugin } from "../src/plugins/types";
import { Blockly, registerPluginBlocks } from "../src/blocks/core";
import { exampleToWorkspace } from "../src/blocks/example";
import { generate, registerPluginGenerators } from "../src/blocks/generator";
import { defaultConfig } from "../src/plugins/config";

export const allOn = (p: Plugin): KitConfig => { const c = defaultConfig(p.manifest); for (const k in c.enabled) c.enabled[k] = true; return c; };

export function codeFor(p: Plugin, example: Plugin["manifest"]["challenges"][number]["example"], config = defaultConfig(p.manifest)) {
  registerPluginBlocks(p.manifest);
  registerPluginGenerators(p.manifest);
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(exampleToWorkspace(p.manifest, example), ws);
  return generate(ws, p, config);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const microPython = (stdout: (s: string) => void = () => {}): Promise<any> => (mp as any).loadMicroPython({ stdout, linebuffer: true });

/** Kleine nep-Pico in echte MicroPython: elke pin-actie komt in `log`, en na `stappen` keer slapen stopt het programma. */
export const FAKE_PICO = `
import sys
log = []
class Klaar(BaseException): pass
class Teller:
    n = 0
def slaap(s):
    Teller.n += 1
    if Teller.n > 40: raise Klaar()
class M: pass
t = M(); t.sleep = slaap; t.sleep_ms = slaap; t.sleep_us = lambda u: None; t.ticks_ms = lambda: Teller.n * 1000; t.ticks_diff = lambda a, b: a - b
sys.modules['time'] = t
class Pin:
    IN = 0; OUT = 1
    def __init__(self, id, mode=-1, pull=-1, value=None):
        self.id = id; self.v = value or 0
    def value(self, v=None):
        if v is None: return self.v
        self.v = v; log.append((self.id, v))
class ADC:
    def __init__(self, pin): pass
    def read_u16(self): return 9000
class PWM:
    def __init__(self, pin): self.id = pin.id
    def freq(self, f=None): pass
    def duty_u16(self, d=None): log.append((self.id, d))
m = M(); m.Pin = Pin; m.ADC = ADC; m.PWM = PWM; m.time_pulse_us = lambda p, n, to: 1160
sys.modules['machine'] = m
`;
