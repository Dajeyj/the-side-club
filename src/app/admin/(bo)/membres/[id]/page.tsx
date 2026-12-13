import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClubTeam } from "@/lib/session";
import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { SPORT_LABELS } from "@/components/SportArt";
import { deleteMember, unsubscribeMember } from "@/app/actions/crm";
import { dateLong, dateShort, euros } from "@/lib/format";

const KIND: Record<string, string> = { alerts: "Alertes du club", partners: "Offres des partenaires" };
const SOURCE: Record<string, string> = { inscription: "à l'inscription", membre: "par le membre", operateur: "par l'équipe" };

/** F18 : la fiche d'un membre (équipe du club uniquement) : préférences, consentements datés, alertes et achats. */
export default async function MemberCard({ params }: PageProps<"/admin/membres/[id]">) {
  await requireClubTeam();
  const { id } = await params;
  const { data: m } = await db.from("members").select("*, channels(name)").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!m) notFound();
  type O = { id: string; status: string; quantity: number; amount_cents: number; paid_at: string | null; offers: { id: string; category: string; events: { name: string } } };
  type S = { created_at: string; clicked_at: string | null; sms_campaigns: { offers: { id: string; events: { name: string } } } | null };
  const [consents, orders, alerts, interests, cities] = await Promise.all([
    db.from("consents").select("kind, granted, source, created_at").eq("member_id", id).order("created_at", { ascending: false }).then(must),
    db.from("orders").select("id, status, quantity, amount_cents, paid_at, offers(id, category, events(name))").eq("member_id", id).in("status", ["paid", "refunded"]).order("paid_at", { ascending: false }).then(must) as unknown as Promise<O[]>,
    db.from("sms_messages").select("created_at, clicked_at, sms_campaigns(offers(id, events(name)))").eq("member_id", id).eq("kind", "campaign").order("created_at", { ascending: false }).limit(50).then(must) as unknown as Promise<S[]>,
    db.from("event_interests").select("created_at, events(name, starts_at)").eq("member_id", id).then(must) as unknown as Promise<{ created_at: string; events: { name: string; starts_at: string } }[]>,
    db.from("cities").select("id, label").then(must),
  ]);
  const city = new Map(cities.map((c) => [c.id, c.label]));
  const paid = orders.filter((o) => o.status === "paid");

  return (
    <>
      <p className="eyebrow"><Link href="/admin/membres">Membres</Link></p>
      <h1>{m.first_name} {m.last_name}</h1>
      <p className="muted">{m.channels?.name ?? "Sans canal"}. Inscrit le {dateLong(m.created_at)}. {m.status === "active" ? "Reçoit les alertes." : "Désinscrit des alertes."}</p>

      <div className="dash-pair">
        <section>
          <h2>Coordonnées et préférences</h2>
          <dl className="meta">
            <dt>Mobile</dt><dd>{m.phone}</dd>
            <dt>E-mail</dt><dd>{m.email ?? "—"}</dd>
            <dt>Sports</dt><dd>{m.sports.map((s: string) => SPORT_LABELS[s] ?? s).join(", ") || "—"}</dd>
            <dt>Villes</dt><dd>{m.cities.map((c: string) => city.get(c) ?? c).join(", ") || "—"}</dd>
            <dt>Suit</dt><dd>{interests.map((i) => i.events.name).join(", ") || "—"}</dd>
          </dl>
        </section>
        <section>
          <h2>Consentements</h2>
          {consents.length ? <ul className="bars">{consents.map((c, i) => (
            <li key={i}><div className="bars-label"><span>{KIND[c.kind]} : {c.granted ? "accepté" : "retiré"}</span><span className="muted small">{dateShort(c.created_at)}, {SOURCE[c.source]}</span></div></li>
          ))}</ul> : m.sms_consent_at
            ? <p>Alertes du club acceptées le {dateShort(m.sms_consent_at)}, à l&apos;inscription{m.partner_consent_at ? `. Offres des partenaires acceptées le ${dateShort(m.partner_consent_at)}.` : "."}</p>
            : <p className="empty">Aucune preuve de consentement enregistrée.</p>}
        </section>
      </div>

      <div className="dash-pair">
        <section>
          <h2>Achats</h2>
          <p className="muted small">{paid.length} commande{paid.length > 1 ? "s" : ""}, {euros(paid.reduce((a, o) => a + o.amount_cents, 0))}</p>
          {orders.length ? <ul className="bars">{orders.map((o) => (
            <li key={o.id}><div className="bars-label"><Link href={`/admin/ventes/${o.offers.id}`}>{o.offers.events.name}</Link><span className="muted small">{o.quantity} × {o.offers.category}, {euros(o.amount_cents)}{o.status === "refunded" ? ", remboursée" : ""}{o.paid_at ? `, ${dateShort(o.paid_at)}` : ""}</span></div></li>
          ))}</ul> : <p className="empty">Aucun achat.</p>}
        </section>
        <section>
          <h2>Alertes reçues</h2>
          {alerts.length ? <ul className="bars">{alerts.map((a, i) => (
            <li key={i}><div className="bars-label"><span>{a.sms_campaigns?.offers.events.name ?? "Alerte"}</span><span className="muted small">{dateShort(a.created_at)}{a.clicked_at ? `, ouverte le ${dateShort(a.clicked_at)}` : ", non ouverte"}</span></div></li>
          ))}</ul> : <p className="empty">Aucune alerte reçue.</p>}
        </section>
      </div>

      <section>
        <h2>À sa demande</h2>
        <div className="row" style={{ alignItems: "flex-start" }}>
          {m.status === "active" && <form action={unsubscribeMember}><input type="hidden" name="id" value={m.id} /><button className="btn btn-ghost">Désinscrire des alertes</button></form>}
        </div>
        <details className="danger-zone">
          <summary>Supprimer le compte</summary>
          <p className="muted">Identité, coordonnées et préférences sont effacées ; les commandes restent, sans nom, pour la comptabilité.</p>
          <ActionForm action={deleteMember} submit="Supprimer définitivement">
            <input type="hidden" name="id" value={m.id} />
            <label className="check"><input type="checkbox" name="confirm" /><span>Le membre l&apos;a demandé ; je comprends que c&apos;est définitif.</span></label>
          </ActionForm>
        </details>
      </section>
    </>
  );
}
