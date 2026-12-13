import { notFound } from "next/navigation";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { OFFER_SELECT, seatsLeft, type Offer } from "@/lib/offers";
import { dateLong, euros } from "@/lib/format";
import { OfferLive } from "@/components/OfferLive";
import { OfferVisual } from "@/components/SportArt";

export default async function OfferPage({ params }: PageProps<"/ventes/[id]">) {
  const { id } = await params;
  const member = await requireMember(`/ventes/${id}`);
  const { data: offer } = await db.from("offers").select(OFFER_SELECT).eq("id", id).neq("status", "draft").maybeSingle<Offer>();
  if (!offer) notFound();
  const [left, settings, city, mine] = await Promise.all([
    seatsLeft(id),
    db.from("settings").select("max_seats_per_member").single().then(must),
    db.from("cities").select("label").eq("id", offer.events.city).single().then(must),
    db.from("orders").select("quantity, status, expires_at").eq("offer_id", id).eq("member_id", member.id).in("status", ["paid", "pending"]).then(must),
  ]);
  const alreadyMine = mine.filter((o) => o.status === "paid" || new Date(o.expires_at) > new Date()).reduce((a, o) => a + o.quantity, 0);
  const closed = offer.status === "closed" || offer.status === "cancelled" || new Date(offer.ends_at) < new Date() || new Date(offer.starts_at) > new Date();
  const ev = offer.events;

  return (
    <div className={offer.hospitality ? "split hospitality" : "split"}>
      <div className="offer-art">
        <OfferVisual sport={ev.sport} imageUrl={offer.image_url} draw />
      </div>
      <div>
        <p className="eyebrow">{offer.kind === "preview" ? "Avant-première, réservée au club" : offer.hospitality ? "Hospitalité, réservée aux membres" : "Accès réservé aux membres"}</p>
        <h1>{ev.name}</h1>
        <dl className="meta">
          <dt>Date</dt><dd>{dateLong(ev.starts_at)}</dd>
          <dt>Lieu</dt><dd>{ev.venue}, {city.label}</dd>
          <dt>Catégorie</dt><dd>{offer.category}</dd>
          {ev.nominative && <><dt>Billets</dt><dd>Nominatifs, au nom de chaque porteur</dd></>}
        </dl>
        {offer.description && <p style={{ whiteSpace: "pre-line" }}>{offer.description}</p>}
        <div className="panel">
          <p className="price">{euros(offer.price_cents)} <span className="small muted" style={{ fontFamily: "var(--sans)" }}>la place</span></p>
          {closed
            ? <p className="muted">{offer.status === "cancelled" ? "Cet événement est annulé. Les acheteurs ont été remboursés." : "Cette vente est terminée."}</p>
            : <OfferLive offerId={id} endsAt={offer.ends_at} total={offer.stock_initial} initialLeft={left} maxPerMember={settings.max_seats_per_member} alreadyMine={alreadyMine} nominative={ev.nominative} />}
          <p className="trust">Places officielles, en partenariat avec un revendeur agréé.</p>
        </div>
      </div>
    </div>
  );
}
