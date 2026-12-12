import { notFound } from "next/navigation";
import { Topbar } from "@/components/Topbar";
import { OtpForm } from "@/components/OtpForm";
import { joinSendCode } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { SportArt } from "@/components/SportArt";

export default async function Join({ params }: PageProps<"/rejoindre/[code]">) {
  const { code } = await params;
  const { data: channel } = await db.from("channels").select("name, type").eq("invite_code", code).maybeSingle();
  if (!channel) notFound();
  return (
    <div className="shell">
      <Topbar />
      <main className="auth">
        <div>
        <p className="eyebrow">{channel.type === "clients" ? "Invitation de The Side Club" : `Invitation de ${channel.name}`}</p>
        <h1>Rejoindre le club</h1>
        <p className="muted">Gratuit, sans engagement. Vous recevrez les ventes de dernière minute qui correspondent à vos envies.</p>
        <OtpForm sendCode={joinSendCode} submitLabel="Recevoir mon code">
          <input type="hidden" name="invite" value={code} />
          <div className="row" style={{ alignItems: "stretch" }}>
            <label className="field" style={{ flex: 1 }}><span>Prénom</span><input type="text" name="first_name" autoComplete="given-name" required /></label>
            <label className="field" style={{ flex: 1 }}><span>Nom</span><input type="text" name="last_name" autoComplete="family-name" required /></label>
          </div>
          <label className="field"><span>Mobile</span><input type="tel" name="phone" autoComplete="tel" placeholder="06 12 34 56 78" required /></label>
          <label className="field"><span>E-mail (pour vos confirmations de commande)</span><input type="email" name="email" autoComplete="email" /></label>
          <label className="check">
            <input type="checkbox" name="consent" />
            <span>J&apos;accepte de recevoir par SMS les ventes réservées aux membres de The Side Club. Désinscription à tout moment (STOP).</span>
          </label>
        </OtpForm>
        </div>
        <div className="art"><SportArt sport="football" /></div>
      </main>
    </div>
  );
}
