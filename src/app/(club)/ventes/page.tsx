import { SaleLink } from "@/components/SaleLink";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { OFFER_SELECT, seatsLeft, type Offer } from "@/lib/offers";
import { dateLong, euros } from "@/lib/format";
import { OfferVisual } from "@/components/SportArt";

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
        <p className="lead">Aucune vente ouverte pour le moment. Vous recevrez un SMS dès qu&apos;une place correspondant à vos envies se libère.</p>
      ) : (
        <ul className="sales" style={{ marginTop: 40 }}>
          {offers.map((o, i) => (
            <li key={o.id} className={o.hospitality ? "sale hospitality" : "sale"} style={{ "--i": i } as React.CSSProperties}>
              <SaleLink href={`/ventes/${o.id}`}>
                <OfferVisual sport={o.events.sport} imageUrl={o.image_url} draw />
                <div>
                  <h3>{o.events.name}</h3>
                  <p className="when">{dateLong(o.events.starts_at)}</p>
                  <p className="when">{o.events.venue}, {o.category}</p>
                  {o.kind === "preview" && <span className="preview-label">Avant-première</span>}
                  {o.hospitality && <span className="hospitality-label">Hospitalité</span>}
                </div>
                <div className="sale-price">
                  <strong>{euros(o.price_cents)}</strong>
                  <span className={`tag ${left[i] > 0 ? "tag-live" : ""}`}>{left[i] > 0 ? `${left[i]} place${left[i] > 1 ? "s" : ""} restante${left[i] > 1 ? "s" : ""}` : "Complet"}</span>
                </div>
              </SaleLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
