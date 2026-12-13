import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { dateShort } from "@/lib/format";
import { SMS_MOCK } from "@/lib/notify";

const KIND: Record<string, string> = { otp: "Code", campaign: "Alerte", confirmation: "Confirmation" };
const STATUS: Record<string, string> = { mock: "Simulé", queued: "En cours", sent: "Envoyé", failed: "Échec" };

export default async function SmsLog() {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const sms = must(await db.from("sms_messages").select("id, phone, kind, body, status, created_at, clicked_at").order("created_at", { ascending: false }).limit(200));
  return (
    <>
      <h1>Journal des SMS</h1>
      {SMS_MOCK && <p className="notice">Aucun fournisseur SMS n&apos;est branché : les SMS ci-dessous sont simulés, rien n&apos;est réellement envoyé.</p>}
      <div className="table-wrap"><table>
        <thead><tr><th>Date</th><th>Type</th><th>Destinataire</th><th>Message</th><th>Envoi</th><th>Clic</th></tr></thead>
        <tbody>{sms.map((s) => (
          <tr key={s.id}><td>{dateShort(s.created_at)}</td><td>{KIND[s.kind]}</td><td>{s.phone}</td>
            {/* Les codes de connexion restent masqués, même en démo. */}
            <td>{s.kind === "otp" ? "Code de connexion (masqué)" : s.body}</td><td className={s.status === "failed" ? "error" : ""}>{STATUS[s.status] ?? s.status}</td><td>{s.clicked_at ? dateShort(s.clicked_at) : ""}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
