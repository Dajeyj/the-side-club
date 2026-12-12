import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { OFFER_SELECT, seatsLeft, type Offer } from "@/lib/offers";
import { dateLong, euros } from "@/lib/format";

export default async function Sales() {
  const member = await requireMember("/ventes");
  const now = new Date().toISOString();
  const offers: Offer[] = must(await db.from("offers").select(OFFER_SELECT).eq("status", "published")
    .lte("starts_at", now).gt("ends_at", now).order("ends_at"));
  const left = await Promise.all(offers.map((o) => seatsLeft(o.id)));

  return (
    <>
      <p className="eyebrow">Bonjour {member.first_name}</p>
      <h1>Ventes en cours</h1>
      {offers.length === 0 ? (
        <p className="muted">Aucune vente ouverte pour le moment. Vous serez prévenu par SMS dès qu&apos;une place se libère.</p>
      ) : (
        <div className="grid">
          {offers.map((o, i) => (
            <Link key={o.id} href={`/ventes/${o.id}`} className="card card-link">
              <div className={`visual ${o.image_url ? "" : "visual-empty"}`} style={o.image_url ? { backgroundImage: `url(${o.image_url})` } : undefined}>
                {!o.image_url && <span>{o.category}</span>}
              </div>
              <div className="body">
                <h3>{o.events.name}</h3>
                <p className="muted small">{dateLong(o.events.starts_at)} · {o.events.venue}</p>
                <div className="row between">
                  <strong>{euros(o.price_cents)}</strong>
                  <span className={`tag ${left[i] > 0 ? "tag-live" : ""}`}>{left[i] > 0 ? `${left[i]} place(s) · ${o.category}` : "Complet"}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
