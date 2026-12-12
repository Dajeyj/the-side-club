import Link from "next/link";
import { notFound } from "next/navigation";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { ORDER_SELECT } from "@/lib/orders";
import { dateLong, euros } from "@/lib/format";

const STATUS: Record<string, string> = {
  paid: "Commande confirmée", pending: "Paiement en cours de confirmation", expired: "Réservation expirée",
  cancelled: "Commande annulée – vous êtes remboursé", refunded: "Commande remboursée",
};

export default async function OrderPage({ params }: PageProps<"/commandes/[id]">) {
  const { id } = await params;
  const member = await requireMember(`/commandes/${id}`);
  const { data: o } = await db.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle();
  if (!o || o.member_id !== member.id) notFound();
  const holders = must(await db.from("ticket_holders").select("full_name").eq("order_id", id));
  const ev = o.offers.events;
  return (
    <div className="narrow">
      <p className={`eyebrow ${o.status === "paid" ? "ok" : ""}`}>{STATUS[o.status] ?? o.status}</p>
      <h1>{ev.name}</h1>
      <dl className="meta">
        <dt>Date</dt><dd>{dateLong(ev.starts_at)}</dd>
        <dt>Lieu</dt><dd>{ev.venue}</dd>
        <dt>Places</dt><dd>{o.quantity} × {o.offers.category}</dd>
        <dt>Montant</dt><dd>{euros(o.amount_cents)}</dd>
        {holders.length > 0 && <><dt>Porteurs</dt><dd>{holders.map((h) => h.full_name).join(", ")}</dd></>}
        {o.status === "paid" && <><dt>Billets</dt><dd>{o.delivery_status === "issued" ? "Envoyés par l'agence" : "Envoyés par l'agence avant l'événement"}</dd></>}
      </dl>
      {o.status === "paid" && <p className="muted">Une confirmation vous a été envoyée par SMS{member.email ? " et par e-mail" : ""}.</p>}
      {o.status === "pending" && <p className="muted">Rechargez la page dans quelques secondes.</p>}
      <Link className="btn btn-ghost" href="/compte">Mes commandes</Link>
    </div>
  );
}
