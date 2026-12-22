import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useRef } from "react";

const setLine = StateEffect.define<number>();
const activeLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(d, tr) {
    for (const e of tr.effects) if (e.is(setLine)) return e.value > 0 && e.value <= tr.state.doc.lines ? Decoration.set([Decoration.line({ class: "cm-hit" }).range(tr.state.doc.line(e.value).from)]) : Decoration.none;
    return d.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

export function PythonEditor({ code, line, editable, onChange, onLine }: { code: string; line: number; editable: boolean; onChange?(s: string): void; onLine?(n: number): void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const mode = useRef(new Compartment());
  const cb = useRef({ onChange, onLine });
  cb.current = { onChange, onLine };
  const access = (on: boolean) => [EditorState.readOnly.of(!on), EditorView.editable.of(on)];

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!, doc: code,
      extensions: [basicSetup, python(), indentUnit.of("    "), activeLine, EditorView.lineWrapping, mode.current.of(access(editable)),
        EditorView.contentAttributes.of({ "aria-label": "Python-code" }),
        EditorView.domEventHandlers({ mousedown(e, w) { const p = w.posAtCoords({ x: e.clientX, y: e.clientY }); if (p !== null) cb.current.onLine?.(w.state.doc.lineAt(p).number); } }),
        EditorView.updateListener.of((u) => { if (u.docChanged && u.transactions.some((t) => t.isUserEvent("input") || t.isUserEvent("delete") || t.isUserEvent("undo") || t.isUserEvent("redo") || t.isUserEvent("move") || t.isUserEvent("indent"))) cb.current.onChange?.(u.state.doc.toString()); })],
    });
    view.current = v;
    return () => v.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const v = view.current!; if (v.state.doc.toString() !== code) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: code } }); }, [code]);
  useEffect(() => { view.current!.dispatch({ effects: mode.current.reconfigure(access(editable)) }); }, [editable]);
  useEffect(() => { view.current!.dispatch({ effects: setLine.of(line) }); }, [line, code]);
  return <div className="python-host" ref={host} />;
}
