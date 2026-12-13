import { requireOperator } from "@/lib/session";
import Link from "next/link";
import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { createChannel } from "@/app/actions/admin";

const TYPES: Record<string, string> = { ce: "CE", entreprise: "Entreprise", clients: "Clients de l'agence" };

export default async function Channels() {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const channels = must(await db.from("channel_stats").select("*").order("name"));
  return (
    <>
      <h1>Canaux d&apos;invitation</h1>
      <p className="muted">Chaque CE, entreprise ou fichier client reçoit son propre lien : les inscrits et les ventes lui sont rattachés. Le lien d&apos;invitation, la vue relais et le tableau de bord de chaque canal sont sur sa page.</p>
      <div className="table-wrap" style={{ marginBottom: 40 }}><table>
        <thead><tr><th>Canal</th><th>Type</th><th className="num">Inscrits</th><th className="num">Audience</th></tr></thead>
        <tbody>{channels.map((c) => (
          <tr key={c.id}>
            <td><Link href={`/admin/canaux/${c.id}`}>{c.name}</Link></td><td>{TYPES[c.type]}</td>
            <td className="num">{c.members}</td><td className="num">{c.audience_size ?? "—"}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <div className="card" style={{ maxWidth: 520 }}>
        <h3>Nouveau canal</h3>
        <ActionForm action={createChannel} submit="Créer le lien">
          <label className="field"><span>Nom (ex. CE Entreprise Toulouse)</span><input type="text" name="name" required /></label>
          <label className="field"><span>Type</span><select name="type">{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="field"><span>Audience : salariés ou clients qui recevront le lien (pour le taux d&apos;inscription)</span><input type="number" name="audience_size" min={1} /></label>
        </ActionForm>
      </div>
    </>
  );
}
