import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { saveSettings } from "@/app/actions/admin";

export default async function Settings() {
  const s = must(await db.from("settings").select("*").single());
  return (
    <div style={{ maxWidth: 520 }}>
      <h1>Règles du club</h1>
      <p className="muted">Appliquées immédiatement à toutes les ventes et à tous les envois.</p>
      <ActionForm action={saveSettings} submit="Enregistrer">
        <label className="field"><span>Places maximum par membre et par vente</span><input type="number" name="max_seats_per_member" min={1} max={60} defaultValue={s.max_seats_per_member} required /></label>
        <label className="field"><span>Durée de réservation pendant le paiement (minutes)</span><input type="number" name="hold_minutes" min={1} max={60} defaultValue={s.hold_minutes} required /></label>
        <label className="field"><span>SMS d&apos;alerte maximum par membre sur 7 jours</span><input type="number" name="weekly_sms_cap" min={1} max={60} defaultValue={s.weekly_sms_cap} required /></label>
      </ActionForm>
    </div>
  );
}
