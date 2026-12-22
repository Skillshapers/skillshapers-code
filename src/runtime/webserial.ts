import type { Transport } from "./pico";

const RASPBERRY_PI = 0x2e8a;
export const serialSupported = () => typeof navigator !== "undefined" && "serial" in navigator;

/** Vraagt de leerling welke Pico het is en opent de verbinding. */
export async function connectSerial(onLost: () => void): Promise<Transport> {
  const port = await navigator.serial.requestPort({ filters: [{ usbVendorId: RASPBERRY_PI }] });
  await port.open({ baudRate: 115200 });
  let listener: (s: string) => void = () => {};
  let closing = false;
  const reader = port.readable!.getReader();
  const decoder = new TextDecoder();
  const loop = (async () => {
    try {
      for (;;) { const { value, done } = await reader.read(); if (done) break; listener(decoder.decode(value, { stream: true })); }
    } catch { /* kabel losgetrokken */ } finally { reader.releaseLock(); if (!closing) onLost(); }
  })();
  const enc = new TextEncoder();
  return {
    async write(text) { const w = port.writable!.getWriter(); try { await w.write(enc.encode(text)); } finally { w.releaseLock(); } },
    onData(fn) { listener = fn; },
    async close() { closing = true; await reader.cancel().catch(() => {}); await loop; await port.close().catch(() => {}); },
  };
}
