"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitWith } from "./submit";

type Res = { error?: string; ok?: string };

/** Formulaire branché sur une action serveur qui renvoie { error } ou { ok }. */
export function ActionForm({ action, submit, children, className }: {
  action: (s: Res, f: FormData) => Promise<Res>; submit: string; children: React.ReactNode; className?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form ref={form} onSubmit={submitWith(run)} className={className}>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.ok && <p className="ok" role="status">{state.ok}</p>}
      {children}
      <button className="btn" disabled={pending}>{pending ? "…" : submit}</button>
    </form>
  );
}
