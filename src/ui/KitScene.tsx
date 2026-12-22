import { useEffect, useMemo, useRef } from "react";
import type { SimBoard } from "../runtime/board";

/** Haalt scripts en event-attributen uit een plugin-SVG. Plugins zijn data, geen programma's. */
export function cleanSvg(source: string): string {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  if (doc.documentElement.nodeName !== "svg") return "";
  doc.querySelectorAll("script, foreignObject, iframe, style, a, use, image, animate, set").forEach((n) => n.remove());
  doc.querySelectorAll("*").forEach((n) => [...n.attributes].forEach((a) => { if (/^on/i.test(a.name) || /(javascript:|url\(\s*['"]?https?:)/i.test(a.value) || /href$/i.test(a.name)) n.removeAttribute(a.name); }));
  return new XMLSerializer().serializeToString(doc.documentElement);
}

/** Tekent scene.svg en laat onderdelen meebewegen met de gesimuleerde Pico (data-show, data-opacity, ...). */
export function KitScene({ board }: { board: SimBoard }) {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => cleanSvg(board.plugin.scene), [board.plugin.scene]);
  useEffect(() => {
    const root = ref.current!;
    root.innerHTML = html;
    root.querySelectorAll<SVGElement>("[data-part]").forEach((n) => { if (!board.parts.some((p) => p.id === n.dataset.part)) n.remove(); });
    const all = (attr: string) => [...root.querySelectorAll<SVGElement>(`[data-${attr}]`)];
    const show = all("show"), opacity = all("opacity"), rotate = all("rotate"), shift = all("shift"), text = all("text");
    let frame = 0;
    const draw = () => {
      frame = 0;
      for (const n of show) n.style.display = board.value(n.dataset.show!) > 0 ? "" : "none";
      for (const n of opacity) n.setAttribute("opacity", String(board.fraction(n.dataset.opacity!)));
      for (const n of rotate) n.setAttribute("transform", `rotate(${board.value(n.dataset.rotate!) - 90} ${n.dataset.center ?? "0,0"})`);
      for (const n of shift) { const a = Number(n.dataset.shiftFrom), b = Number(n.dataset.shiftTo); n.setAttribute("transform", `translate(${a + (b - a) * board.fraction(n.dataset.shift!)} 0)`); }
      for (const n of text) { const p = board.parts.find((x) => x.id === n.dataset.text); n.textContent = `${Math.round(board.value(n.dataset.text!))} ${p?.sim?.unit ?? ""}`.trim(); }
    };
    draw();
    const off = board.onChange(() => { frame ||= requestAnimationFrame(draw); });
    return () => { off(); cancelAnimationFrame(frame); };
  }, [board, html]);
  return <div ref={ref} />;
}
