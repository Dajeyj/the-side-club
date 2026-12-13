import { db, must } from "@/lib/db";
import { requireOperator } from "@/lib/session";
import { ActionForm } from "@/components/ActionForm";
import { changeMyPassword, createOperator, removeOperator } from "@/app/actions/admin";
import { dateShort } from "@/lib/format";

export default async function Operators() {
  const me = await requireOperator();
  const operators = must(await db.from("operators").select("id, email, role, created_at").order("email"));
  return (
    <>
      <h1>Opérateurs</h1>
      <p className="muted">Les personnes de l&apos;agence qui ont accès au back-office.</p>
      <div className="table-wrap" style={{ marginBottom: 48 }}><table>
        <thead><tr><th>E-mail</th><th>Accès</th><th>Créé le</th><th /></tr></thead>
        <tbody>{operators.map((o) => (
          <tr key={o.id}>
            <td>{o.email}{o.id === me.id && <span className="muted"> (vous)</span>}</td>
            <td>{o.role === "agence" ? "Agence partenaire : chiffres seulement" : "Équipe du club : tout"}</td>
            <td>{dateShort(o.created_at)}</td>
            <td style={{ textAlign: "right" }}>
              {o.id !== me.id && operators.length > 1 && (
                <form action={removeOperator}>
                  <input type="hidden" name="operator_id" value={o.id} />
                  <button className="btn btn-ghost btn-small">Retirer l&apos;accès</button>
                </form>
              )}
            </td>
          </tr>
        ))}</tbody>
      </table></div>
      <div className="card" style={{ maxWidth: 480 }}>
        <h3>Ajouter un opérateur</h3>
        <ActionForm action={createOperator} submit="Créer le compte">
          <label className="field"><span>E-mail</span><input type="email" name="email" autoComplete="off" required /></label>
          <label className="field"><span>Accès</span><select name="role"><option value="club">Équipe du club : tout, fiches membres comprises</option><option value="agence">Agence partenaire : statistiques et segments, sans liste nominative</option></select></label>
          <label className="field"><span>Mot de passe initial (10 caractères minimum)</span><input type="password" name="password" autoComplete="new-password" minLength={10} required /></label>
        </ActionForm>
      </div>
      <div className="card" id="mot-de-passe" style={{ maxWidth: 480, marginTop: 48 }}>
        <h3>Changer mon mot de passe</h3>
        <ActionForm action={changeMyPassword} submit="Changer le mot de passe">
          <label className="field"><span>Mot de passe actuel</span><input type="password" name="current" autoComplete="current-password" required /></label>
          <label className="field"><span>Nouveau mot de passe (10 caractères minimum)</span><input type="password" name="password" autoComplete="new-password" minLength={10} required /></label>
          <label className="field"><span>Nouveau mot de passe, une seconde fois</span><input type="password" name="confirm" autoComplete="new-password" minLength={10} required /></label>
        </ActionForm>
      </div>
    </>
  );
}
