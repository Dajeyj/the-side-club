import Link from "next/link";
import { notFound } from "next/navigation";
import { Topbar } from "@/components/Topbar";
import { OtpForm } from "@/components/OtpForm";
import { joinSendCode } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { SportArt } from "@/components/SportArt";
import { Mark } from "@/components/Mark";

export default async function Join({ params }: PageProps<"/rejoindre/[code]">) {
  const { code } = await params;
  const { data: channel } = await db.from("channels").select("name, type").eq("invite_code", code).maybeSingle();
  if (!channel) notFound();
  return (
    <div className="shell">
      <Topbar />
      <main className="auth">
        <div>
        <Mark className="invite-mark" />
        <h1 className="invited">Vous êtes invité.</h1>
        <p className="lead">{channel.type === "clients"
          ? "Vous étiez déjà des nôtres. Voici la suite : quand une belle place se libère dans les jours qui précèdent un grand match, nos membres le savent les premiers."
          : `${channel.name} vous ouvre les portes de The Side Club. Quand une belle place se libère dans les jours qui précèdent un grand match, nos membres le savent les premiers.`}</p>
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
          <label className="check">
            <input type="checkbox" name="partners" />
            <span>J&apos;accepte de recevoir aussi, par SMS ou e-mail, les offres des <Link href="/partenaires" target="_blank">partenaires officiels</Link> de The Side Club. Retrait à tout moment depuis mon compte. (Facultatif)</span>
          </label>
        </OtpForm>
        </div>
        <div className="art"><SportArt sport="football" /></div>
      </main>
    </div>
  );
}
