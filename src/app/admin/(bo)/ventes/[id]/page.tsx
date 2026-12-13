import { requireOperator } from "@/lib/session";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { cancelOffer, refundOne, sendCampaign, setDelivery, setOfferStatus } from "@/app/actions/admin";
import { dateLong, dateShort, euros, isAllowedSmsTime, dayHour } from "@/lib/format";
import { seatsLeft } from "@/lib/offers";
import { pct, sellTime, STATUS_LABEL, type OfferStat } from "@/lib/stats";

export default async function AdminOffer({ params }: PageProps<"/admin/ventes/[id]">) {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const { id } = await params;
  const { data: o } = await db.from("offer_stats").select("*").eq("id", id).maybeSingle<OfferStat>();
  if (!o) notFound();
  const [left, channels, campaigns, orders, audience, { hospitality, kind }] = await Promise.all([
    seatsLeft(id),
    db.from("channels").select("id, name").order("name").then(must),
    db.from("campaign_stats").select("*").eq("offer_id", id).order("sent_at", { ascending: false }).then(must),
    db.from("orders").select("*, members(first_name, last_name, phone), ticket_holders(full_name)").eq("offer_id", id).in("status", ["paid", "refunded"]).order("paid_at").then(must),
    db.rpc("campaign_recipients", { p_offer: id, p_channels: null }).select("id").then(must) as Promise<{ id: string }[]>,
    db.from("offers").select("hospitality, kind").eq("id", id).single().then(must),
  ]);
  const segments = must(await db.from("segments").select("id, name").order("name"));
  const live = o.status === "published" && new Date(o.ends_at) > new Date();
  // Message type de la plateforme de marque : le fait d'abord, sans prix ni urgence.
  const defaultText = kind === "preview"
    ? `The Side Club : avant-première pour ${o.event_name}, ${dayHour(o.event_starts_at)}. Des places réservées au club, avant tout le monde : {lien} STOP au [STOP_CODE]`
    : `The Side Club : ${hospitality ? "une loge s'est libérée" : "des places se sont libérées"} pour ${o.event_name}, ${dayHour(o.event_starts_at)}. Pour vous d'abord : {lien} STOP au [STOP_CODE]`;

  return (
    <>
      <p className="eyebrow"><Link href="/admin/ventes">Ventes</Link>, {STATUS_LABEL[o.status].toLowerCase()}</p>
      <h1>{o.event_name} – {o.category}</h1>
      <p className="muted">Événement le {dateLong(o.event_starts_at)}. Vente jusqu&apos;au {dateLong(o.ends_at)}, {euros(o.price_cents)} la place.</p>

      <div className="row" style={{ margin: "20px 0 32px" }}>
        {(o.status === "draft" || o.status === "closed") && <StatusButton id={id} status="published" label="Publier la vente" primary />}
        {o.status === "published" && <StatusButton id={id} status="closed" label="Clôturer maintenant" />}
        {o.status === "draft" && <Link className="btn btn-ghost" href={`/ventes/${id}`}>Aperçu membre</Link>}
      </div>

      <div className="kpis">
        <div className="kpi"><strong>{o.seats_sold} / {o.stock_initial}</strong><span>places vendues ({pct(o.seats_sold, o.stock_initial)})</span></div>
        <div className="kpi"><strong>{left}</strong><span>places disponibles</span></div>
        <div className="kpi"><strong>{euros(o.revenue_cents)}</strong><span>chiffre d&apos;affaires</span></div>
        <div className="kpi"><strong>{pct(o.sms_clicks, o.sms_sent)}</strong><span>clic SMS ({o.sms_clicks} membre{o.sms_clicks > 1 ? "s" : ""} sur {o.sms_sent})</span></div>
        <div className="kpi"><strong>{pct(o.buyers_from_sms, o.sms_clicks)}</strong><span>conversion des clics ({o.buyers_from_sms} acheteur{o.buyers_from_sms > 1 ? "s" : ""} sur {o.sms_clicks})</span></div>
        <div className="kpi"><strong>{sellTime(o)}</strong><span>délai de vente</span></div>
      </div>

      <section className="split">
        <div className="card">
          <h3>Envoyer l&apos;alerte SMS</h3>
          <p className="muted small">{audience.length} membre(s) ciblable(s) tous canaux confondus : préférences correspondantes, consentement actif, plafond hebdomadaire non atteint, pas encore alertés pour cette vente.</p>
          {!isAllowedSmsTime() && <p className="notice">Hors plage d&apos;envoi des SMS commerciaux (lundi–samedi, 8 h–20 h, hors jours fériés) : l&apos;envoi sera refusé.</p>}
          {live ? (
            <ActionForm action={sendCampaign} submit="Valider et envoyer">
              <input type="hidden" name="offer_id" value={id} />
              <label className="field"><span>Texte du SMS ({"{lien}"} = lien personnel du membre, environ 45 caractères ; [STOP_CODE] = numéro de désinscription ; au-delà de 160 caractères au total, le SMS est facturé double)</span><textarea name="text" defaultValue={defaultText} required /></label>
              <fieldset className="chips"><legend style={{ fontSize: "1rem", fontFamily: "inherit" }} className="muted">Canaux ciblés (aucun coché = tous)</legend>
                {channels.map((c) => <label className="chip" key={c.id}><input type="checkbox" name="channels" value={c.id} /><span>{c.name}</span></label>)}
              </fieldset>
              {segments.length > 0 && (
                <label className="field"><span>Segment du CRM (facultatif : seuls ses membres sont alertés, en plus des règles habituelles)</span>
                  <select name="segment"><option value="">Aucun</option>{segments.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
                </label>
              )}
            </ActionForm>
          ) : <p className="muted">{o.status === "cancelled" ? "Vente annulée : plus aucun envoi possible." : "Publiez la vente pour envoyer une alerte."}</p>}
        </div>
        <div>
          <h3>Envois</h3>
          {campaigns.length === 0 ? <p className="muted">Aucun envoi.</p> : (
            <div className="table-wrap"><table>
              <thead><tr><th>Envoi</th><th className="num">SMS</th><th className="num">Clics</th><th className="num">Désinscrits 48 h</th></tr></thead>
              <tbody>{campaigns.map((c) => (
                <tr key={c.id}><td>{dateShort(c.sent_at)}</td><td className="num">{c.sent}</td><td className="num">{c.clicks}</td><td className="num">{c.unsubscribed_48h}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      </section>

      <section>
        <div className="row between"><h2>Commandes</h2><a className="btn btn-ghost btn-small" href={`/admin/ventes/${id}/export`}>Exporter (CSV)</a></div>
        {orders.length === 0 ? <p className="muted">Aucune commande.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Payée le</th><th>Acheteur</th><th>Porteurs</th><th className="num">Places</th><th className="num">Montant</th><th>Billets</th><th /></tr></thead>
            <tbody>{orders.map((r) => (
              <tr key={r.id}>
                <td>{dateShort(r.paid_at)}</td>
                <td>{r.members.first_name} {r.members.last_name}<br /><span className="muted small">{r.members.phone}</span></td>
                <td>{r.ticket_holders.map((h: { full_name: string }) => h.full_name).join(", ") || "—"}</td>
                <td className="num">{r.quantity}</td>
                <td className="num">{euros(r.amount_cents)}</td>
                {r.status === "refunded" ? <td colSpan={2} className="muted">Remboursée</td> : <>
                <td>
                  <form action={setDelivery}>
                    <input type="hidden" name="order_id" value={r.id} />
                    <input type="hidden" name="issued" value={r.delivery_status === "issued" ? "0" : "1"} />
                    <button className={`btn btn-small ${r.delivery_status === "issued" ? "btn-ghost" : ""}`}>{r.delivery_status === "issued" ? "Billets émis" : "Marquer émis"}</button>
                  </form>
                </td>
                <td>
                  <details className="confirm">
                    <summary className="linkish">Rembourser</summary>
                    <form action={refundOne}>
                      <input type="hidden" name="order_id" value={r.id} />
                      <button className="btn btn-small btn-ghost">Confirmer le remboursement de {euros(r.amount_cents)}</button>
                    </form>
                  </details>
                </td></>}
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      {o.status !== "cancelled" ? (
        <section style={{ maxWidth: 560 }}>
          <h2>Événement annulé ?</h2>
          <p className="muted">L&apos;annulation ferme la vente, rembourse chaque commande payée sur la carte de l&apos;acheteur et le prévient par SMS et e-mail. Un paiement en cours à ce moment-là est remboursé automatiquement.</p>
          <ActionForm action={cancelOffer} submit="Annuler la vente et rembourser">
            <input type="hidden" name="offer_id" value={id} />
            <label className="check"><input type="checkbox" name="confirm" /><span>Je confirme : {o.orders_paid} commande(s) seront remboursées, pour {euros(o.revenue_cents)}. Cette action ne peut pas être défaite.</span></label>
          </ActionForm>
        </section>
      ) : <section><p className="notice">Vente annulée : les commandes payées ont été remboursées.</p></section>}
    </>
  );
}

function StatusButton({ id, status, label, primary }: { id: string; status: string; label: string; primary?: boolean }) {
  return (
    <form action={setOfferStatus}>
      <input type="hidden" name="offer_id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={`btn ${primary ? "" : "btn-ghost"}`}>{label}</button>
    </form>
  );
}
