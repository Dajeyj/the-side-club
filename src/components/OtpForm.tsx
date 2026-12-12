"use client";

import { useActionState } from "react";
import { verifyCode, type OtpState } from "@/app/actions/auth";
import { submitWith } from "./submit";

/** Étape 1 (champs fournis par la page en `children`) puis étape 2 : saisie du code reçu par SMS. */
export function OtpForm({ sendCode, children, submitLabel, next }: {
  sendCode: (s: OtpState, f: FormData) => Promise<OtpState>;
  children: React.ReactNode;
  submitLabel: string;
  next?: string;
}) {
  const [sent, send, sending] = useActionState(sendCode, { step: "phone", next });
  const [checked, check, checking] = useActionState(verifyCode, {});

  if (sent.step === "phone") {
    return (
      <form onSubmit={submitWith(send)}>
        {sent.error && <p className="error" role="alert">{sent.error}</p>}
        <input type="hidden" name="next" value={next ?? ""} />
        {children}
        <button className="btn btn-block" disabled={sending}>{sending ? "Envoi…" : submitLabel}</button>
      </form>
    );
  }
  return (
    <form onSubmit={submitWith(check)}>
      <p>Code envoyé par SMS au <strong>{sent.phone}</strong>.</p>
      {sent.devCode && <p className="notice">Mode démo (SMS simulés) : votre code est <strong>{sent.devCode}</strong></p>}
      {checked.error && <p className="error" role="alert">{checked.error}</p>}
      <input type="hidden" name="phone" value={sent.phone} />
      <input type="hidden" name="next" value={sent.next ?? ""} />
      <label className="field">
        <span>Code à 6 chiffres</span>
        <input className="code-input" type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
      </label>
      <button className="btn btn-block" disabled={checking}>{checking ? "Vérification…" : "Valider"}</button>
    </form>
  );
}
