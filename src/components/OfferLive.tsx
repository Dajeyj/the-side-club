"use client";

import { useActionState, useEffect, useState } from "react";
import { buy } from "@/app/actions/club";
import { submitWith } from "./submit";

function remaining(ms: number) {
  if (ms <= 0) return "Terminée";
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h >= 24) return `${Math.floor(h / 24)} j ${h % 24} h`;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min ${String(s % 60).padStart(2, "0")}`;
}

/** F6 : stock restant en direct (rafraîchi toutes les 5 s), compte à rebours, formulaire d'achat. */
export function OfferLive({ offerId, endsAt, total, initialLeft, maxPerMember, alreadyMine, nominative }: {
  offerId: string; endsAt: string; total: number; initialLeft: number; maxPerMember: number; alreadyMine: number; nominative: boolean;
}) {
  const [left, setLeft] = useState(initialLeft);
  const [now, setNow] = useState(() => Date.now());
  const [qty, setQty] = useState(1);
  const [state, action, pending] = useActionState(buy, {});
  const msLeft = new Date(endsAt).getTime() - now;

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      const r = await fetch(`/api/stock/${offerId}`, { cache: "no-store" });
      if (r.ok) setLeft((await r.json()).left);
    }, 5000);
    return () => { clearInterval(tick); clearInterval(poll); };
  }, [offerId]);

  const max = Math.min(maxPerMember - alreadyMine, left);
  const open = msLeft > 0 && left > 0;
  const mine = open && max > 0 ? Math.min(qty, max) : 0;

  return (
    <>
      <div className="live" aria-live="polite">
        <div><span>Places restantes</span><strong>{left} sur {total}</strong></div>
        <div><span>Fin de la vente</span><strong>{remaining(msLeft)}</strong></div>
      </div>
      {total <= 80 && <SeatRow total={total} left={left} mine={mine} />}
      {open && max <= 0 ? (
        <p className="muted">Vous avez déjà {alreadyMine} place{alreadyMine > 1 ? "s" : ""} pour cette vente, le maximum par membre.</p>
      ) : open ? (
        <form onSubmit={submitWith(action)}>
          {state.error && <p className="error" role="alert">{state.error}</p>}
          <input type="hidden" name="offer_id" value={offerId} />
          <label className="field">
            <span>Nombre de places (maximum {maxPerMember} par membre{alreadyMine ? `, ${alreadyMine} déjà à vous` : ""})</span>
            <select name="quantity" value={Math.min(qty, max)} onChange={(e) => setQty(Number(e.target.value))}>
              {Array.from({ length: max }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          {nominative && Array.from({ length: Math.min(qty, max) }, (_, i) => (
            <label className="field" key={i}>
              <span>Porteur du billet {i + 1} (prénom et nom)</span>
              <input type="text" name="holder" required minLength={3} autoComplete={i === 0 ? "name" : "off"} />
            </label>
          ))}
          <button className="btn btn-block" disabled={pending}>{pending ? "Réservation…" : "Réserver et payer"}</button>
          <p className="small muted" style={{ marginTop: 12 }}>Vos places sont bloquées pendant le paiement. Billets envoyés par l&apos;agence après la commande.</p>
        </form>
      ) : (
        <p className="muted">{left <= 0 ? "Toutes les places ont trouvé preneur." : "Cette vente est terminée."}</p>
      )}
    </>
  );
}

/** Le stock comme une rangée de sièges : pris, les vôtres (la quantité choisie), libres. Les chiffres restent dans le texte ci-dessus. */
function SeatRow({ total, left, mine }: { total: number; left: number; mine: number }) {
  const taken = total - left;
  return (
    <>
      <div className="seats" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`seat ${i < taken ? "taken" : i < taken + mine ? "mine" : ""}`} />
        ))}
      </div>
      <div className="seats-legend" aria-hidden="true">
        <span><i className="l-taken" />Déjà réservées</span>
        {mine > 0 && <span><i className="l-mine" />Votre sélection</span>}
        <span><i />Disponibles</span>
      </div>
    </>
  );
}
