import { useEffect, useRef } from "react";
import type { KitConfig, Plugin } from "../plugins/types";
import { Blockly, buildToolbox, migrate, registerPluginBlocks, registerVariables, theme } from "../blocks/core";
import { exampleToWorkspace } from "../blocks/example";
import { registerPluginGenerators } from "../blocks/generator";

/** Categorie met een gekleurde stip, zoals kinderen kennen uit Scratch en mBlock. */
class DotCategory extends Blockly.ToolboxCategory {
  override addColourBorder_(colour: string) { this.rowDiv_?.style.setProperty("--dot", colour); }
}
Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, Blockly.ToolboxCategory.registrationName, DotCategory, true);

interface Props {
  plugin: Plugin;
  config: KitConfig;
  /** Ook 'wanneer toets' en signalen aanbieden. */
  events: boolean;
  initial?: object;
  onReady(ws: import("blockly/core").WorkspaceSvg): void;
  onChange(): void;
  onSelect(id: string | null): void;
}

/** Eén Blockly-werkblad. Wordt opnieuw gemaakt als de leerling een andere kit kiest (key op plugin-id). */
export function BlockEditor({ plugin, config, events, initial, onReady, onChange, onSelect }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ws = useRef<import("blockly/core").WorkspaceSvg>(null);
  const cb = useRef({ onChange, onSelect });
  cb.current = { onChange, onSelect };

  useEffect(() => {
    registerPluginBlocks(plugin.manifest);
    registerPluginGenerators(plugin.manifest);
    const w = Blockly.inject(host.current!, {
      toolbox: buildToolbox(plugin.manifest, config, events), renderer: "zelos", theme, sounds: false, trashcan: false, maxInstances: { start: 1 },
      grid: { spacing: 32, length: 2, colour: "#DDD3C4", snap: false },
      zoom: { controls: false, wheel: true, pinch: true, startScale: window.innerWidth < 1500 ? 0.75 : 0.85, minScale: 0.4, maxScale: 1.6 },
      move: { scrollbars: true, drag: true, wheel: false },
    });
    ws.current = w;
    registerVariables(w);
    const empty = exampleToWorkspace(plugin.manifest, []);
    try { Blockly.serialization.workspaces.load(migrate(plugin.manifest, initial) ?? empty, w); } catch { Blockly.serialization.workspaces.load(empty, w); }
    if (!w.getBlocksByType("start").length) Blockly.serialization.workspaces.load(empty, w);
    w.addChangeListener(Blockly.Events.disableOrphans);
    w.addChangeListener((e) => {
      if (e.type === Blockly.Events.SELECTED) cb.current.onSelect((e as { newElementId?: string }).newElementId ?? null);
      else if (!e.isUiEvent) cb.current.onChange();
    });
    w.clearUndo();
    let hidden = !host.current!.clientWidth;
    const ro = new ResizeObserver(() => {
      Blockly.svgResize(w);
      const now = !host.current?.clientWidth;
      if (hidden && !now) w.scroll(w.getMetricsManager().getToolboxMetrics().width, 0); // net zichtbaar geworden: terug naar het begin
      hidden = now;
    });
    ro.observe(host.current!);
    onReady(w);
    return () => { ro.disconnect(); w.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { ws.current?.updateToolbox(buildToolbox(plugin.manifest, config, events)); }, [plugin, config, events]);
  return <div className="blockly-host" ref={host} />;
}
