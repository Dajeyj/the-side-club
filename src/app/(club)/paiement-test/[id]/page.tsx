import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { ORDER_SELECT, stripe } from "@/lib/orders";
import { euros } from "@/lib/format";
import { mockPay } from "@/app/actions/club";

export default async function MockPayment({ params }: PageProps<"/paiement-test/[id]">) {
  const { id } = await params;
  if (stripe) notFound();
  const member = await requireMember();
  const { data: o } = await db.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle();
  if (!o || o.member_id !== member.id) notFound();
  if (o.status !== "pending") redirect(`/commandes/${id}`);
  return (
    <div className="narrow">
      <p className="notice">Paiement simulé : aucune clé Stripe n&apos;est configurée. Aucune carte n&apos;est débitée.</p>
      <h1>Paiement</h1>
      <p>{o.quantity} place(s) {o.offers.category} – {o.offers.events.name}</p>
      <p className="price">{euros(o.amount_cents)}</p>
      <form action={mockPay}>
        <input type="hidden" name="order_id" value={id} />
        <button className="btn btn-block">Simuler un paiement réussi</button>
      </form>
    </div>
  );
}
