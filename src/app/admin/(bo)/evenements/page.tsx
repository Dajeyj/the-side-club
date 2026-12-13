import Link from "next/link";
import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { createEvent } from "@/app/actions/admin";
import { dateShort } from "@/lib/format";

export default async function Events() {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const [events, sports, cities] = await Promise.all([
    db.from("events").select("*, sports(label), cities(label), offers(count)").order("starts_at", { ascending: false }).then(must),
    db.from("sports").select("*").order("label").then(must),
    db.from("cities").select("*").order("label").then(must),
  ]);
  return (
    <>
      <h1>Événements</h1>
      <div className="card" style={{ maxWidth: 560, marginBottom: 56 }}>
        <h3>Nouvel événement</h3>
        <ActionForm action={createEvent} submit="Créer l'événement">
          <label className="field"><span>Nom (ex. Stade Toulousain – Racing 92)</span><input type="text" name="name" required /></label>
          <label className="field"><span>Sport</span><select name="sport">{sports.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          <label className="field"><span>Lieu</span><input type="text" name="venue" required /></label>
          <label className="field"><span>Ville</span><select name="city">{cities.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <label className="field"><span>Date et heure (heure de Paris)</span><input type="datetime-local" name="starts_at" required /></label>
          <label className="check"><input type="checkbox" name="nominative" defaultChecked /><span>Billets nominatifs (nom de chaque porteur demandé à l&apos;achat)</span></label>
        </ActionForm>
      </div>
      <h2>Tous les événements</h2>
      <div className="table-wrap"><table>
        <thead><tr><th>Événement</th><th>Date</th><th>Sport</th><th>Lieu</th><th>Billets</th><th className="num">Ventes</th></tr></thead>
        <tbody>{events.map((e) => (
          <tr key={e.id}><td><Link href={`/admin/evenements/${e.id}`}>{e.name}</Link></td><td>{dateShort(e.starts_at)}</td><td>{e.sports.label}</td><td>{e.venue}, {e.cities.label}</td><td>{e.nominative ? "Nominatifs" : "Libres"}</td><td className="num">{e.offers[0]?.count ?? 0}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
