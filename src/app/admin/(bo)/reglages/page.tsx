import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { saveSettings } from "@/app/actions/admin";

export default async function Settings() {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const s = must(await db.from("settings").select("*").single());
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
      </ActionForm>
    </div>
  );
}
