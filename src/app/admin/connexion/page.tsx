import { Topbar } from "@/components/Topbar";
import { ActionForm } from "@/components/ActionForm";
import { operatorLogin } from "@/app/actions/auth";

export default function AdminLogin() {
  return (
    <div className="shell">
      <Topbar />
      <main className="narrow">
        <p className="eyebrow">Espace de l&apos;agence</p>
        <h1>Connexion opérateur</h1>
        <ActionForm action={operatorLogin} submit="Se connecter">
          <label className="field"><span>E-mail</span><input type="email" name="email" autoComplete="username" required /></label>
          <label className="field"><span>Mot de passe</span><input type="password" name="password" autoComplete="current-password" required /></label>
        </ActionForm>
      </main>
    </div>
  );
}
