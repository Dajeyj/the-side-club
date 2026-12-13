import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { purgePreview } from "@/lib/purge";
import { ActionForm } from "@/components/ActionForm";
import { addPartner, removePartner, saveSettings } from "@/app/actions/admin";

export default async function Settings() {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const [s, partners] = await Promise.all([
    db.from("settings").select("*").single().then(must),
    db.from("partners").select("id, name, url").order("name").then(must),
  ]);
  const candidates = await purgePreview(s.retention_months);
  return (
    <div style={{ maxWidth: 520 }}>
      <h1>Règles du club</h1>
      <p className="muted">Appliquées immédiatement à toutes les ventes et à tous les envois.</p>
      <ActionForm action={saveSettings} submit="Enregistrer">
        <label className="field"><span>Places maximum par membre et par vente</span><input type="number" name="max_seats_per_member" min={1} max={60} defaultValue={s.max_seats_per_member} required /></label>
        <label className="field"><span>Durée de réservation pendant le paiement (minutes)</span><input type="number" name="hold_minutes" min={1} max={60} defaultValue={s.hold_minutes} required /></label>
        <label className="field"><span>SMS d&apos;alerte maximum par membre sur 7 jours</span><input type="number" name="weekly_sms_cap" min={1} max={60} defaultValue={s.weekly_sms_cap} required /></label>
        <label className="field"><span>Relance automatique : heures avant la fin d&apos;une vente pas écoulée (0 pour désactiver)</span><input type="number" name="reminder_hours" min={0} max={72} defaultValue={s.reminder_hours} required /></label>
        <p className="muted">La relance part une seule fois par vente, aux membres déjà alertés qui n&apos;ont pas acheté, dans la limite du plafond hebdomadaire et des horaires d&apos;envoi.</p>
        <label className="field"><span>Suppression des membres inactifs après (mois, 0 pour jamais)</span><input type="number" name="retention_months" min={0} max={60} defaultValue={s.retention_months} required /></label>
        <p className="muted">Inactif : ni clic sur une alerte, ni achat, ni connexion, ni changement de consentement sur la période. Le compte est alors supprimé comme à la demande du membre (identité effacée, commandes conservées sans nom), une fois par jour. Jamais un membre qui a des billets pour un événement à venir. {candidates ? `${candidates} membre${candidates > 1 ? "s" : ""} serai${candidates > 1 ? "ent" : "t"} supprimé${candidates > 1 ? "s" : ""} au prochain passage.` : "Aucun membre concerné aujourd'hui."}</p>
      </ActionForm>

      <h2 style={{ marginTop: 64 }}>Partenaires officiels</h2>
      <p className="muted">Ils figurent sur la page publique <a href="/partenaires" target="_blank">/partenaires</a>, que les membres consultent avant d&apos;accepter leurs offres.</p>
      {partners.length > 0 && <ul className="partner-admin">{partners.map((p) => (
        <li key={p.id}><span>{p.name}</span><form action={removePartner}><input type="hidden" name="id" value={p.id} /><button className="linkish">Retirer</button></form></li>
      ))}</ul>}
      <ActionForm action={addPartner} submit="Ajouter le partenaire">
        <label className="field"><span>Nom</span><input type="text" name="name" required /></label>
        <label className="field"><span>Ce qu&apos;il propose (une phrase)</span><input type="text" name="description" /></label>
        <label className="field"><span>Site (URL https)</span><input type="url" name="url" /></label>
      </ActionForm>
    </div>
  );
}
