import { Topbar } from "@/components/Topbar";
import { OtpForm } from "@/components/OtpForm";
import { loginSendCode } from "@/app/actions/auth";
import { SportArt } from "@/components/SportArt";

export default async function Login({ searchParams }: PageProps<"/connexion">) {
  const { next } = await searchParams;
  return (
    <div className="shell">
      <Topbar />
      <main className="auth">
        <div>
        <h1>Connexion</h1>
        <p className="muted">Recevez un code par SMS sur le mobile de votre adhésion.</p>
        <OtpForm sendCode={loginSendCode} submitLabel="Recevoir mon code" next={typeof next === "string" ? next : undefined}>
          <label className="field">
            <span>Numéro de mobile</span>
            <input type="tel" name="phone" autoComplete="tel" placeholder="06 12 34 56 78" required />
          </label>
        </OtpForm>
        </div>
        <div className="art"><SportArt sport="tennis" /></div>
      </main>
    </div>
  );
}
