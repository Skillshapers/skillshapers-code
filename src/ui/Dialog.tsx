import { useEffect, useRef, useState, type ReactNode } from "react";
import { Blockly } from "../blocks/core";

export function Dialog({ title, onClose, children, wide }: { title: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} className={wide ? "wide" : ""} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }} aria-label={title}>
      <div className="dialog-body">
        <header><h2>{title}</h2><button className="btn ghost" onClick={() => ref.current!.close()}>Sluiten</button></header>
        {children}
      </div>
    </dialog>
  );
}

type Question = { message: string; value: string; done(v: string | null): void };
let ask: (q: Question) => void = () => {};
Blockly.dialog.setPrompt((message, value, done) => ask({ message, value, done }));
Blockly.dialog.setAlert((message, done) => { console.info(message); done?.(); });
Blockly.dialog.setConfirm((_m, done) => done(true)); // Verwijderen kan altijd met 'Ongedaan maken' terug.

/** Vervangt de kale browservraag van Blockly, bijvoorbeeld bij een nieuwe variabele. */
export function PromptHost() {
  const [q, setQ] = useState<Question | null>(null);
  ask = setQ;
  if (!q) return null;
  const finish = (v: string | null) => { setQ(null); q.done(v); };
  return (
    <Dialog title={q.message.includes("naam") ? "Hoe heet je variabele?" : q.message} onClose={() => finish(null)}>
      <form onSubmit={(e) => { e.preventDefault(); finish(String(new FormData(e.currentTarget).get("v")).trim() || null); }}>
        <label className="field">Naam<input id="var-name" name="v" defaultValue={q.value} autoFocus autoComplete="off" maxLength={30} /></label>
        <button className="btn primary">Naam opslaan</button>
      </form>
    </Dialog>
  );
}
