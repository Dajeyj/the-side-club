import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Topbar } from "@/components/Topbar";
import { SportArt } from "@/components/SportArt";
import { db } from "@/lib/db";
import { pct } from "@/lib/stats";
import { daysAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Vue relais – The Side Club", robots: { index: false, follow: false } };

/** F14 : le CE ou les RH voient combien de salariés ont rejoint le club, jamais qui (conformité RGPD de la spec). */
export default async function Relay({ params }: PageProps<"/relais/[token]">) {
  const { token } = await params;
  const { data: c } = await db.from("channels").select("id, name, invite_code, audience_size").eq("relay_token", token).maybeSingle();
  if (!c) notFound();
  const count = async (since?: string) => {
    let q = db.from("members").select("id", { count: "exact", head: true }).eq("channel_id", c.id).eq("status", "active");
    if (since) q = q.gte("created_at", since);
    return (await q).count ?? 0;
  };
  const [active, recent] = await Promise.all([count(), count(daysAgo(30))]);
  const invite = `${process.env.APP_URL ?? "http://localhost:3000"}/rejoindre/${c.invite_code}`;

  return (
    <div className="shell">
      <Topbar />
      <main className="auth">
        <div>
          <p className="eyebrow">Vue relais</p>
          <h1>{c.name}</h1>
          <p className="muted">Le nombre de vos salariés inscrits au club, mis à jour en direct. Leurs noms et coordonnées restent confidentiels.</p>
          <div className="kpis" style={{ marginTop: 32 }}>
            <div className="kpi"><strong>{active}</strong><span>membres inscrits</span></div>
            <div className="kpi"><strong>{recent}</strong><span>sur les 30 derniers jours</span></div>
            {c.audience_size ? <div className="kpi"><strong>{pct(active, c.audience_size)}</strong><span>de vos {c.audience_size} salariés</span></div> : null}
          </div>
          <h3>Votre lien d&apos;invitation</h3>
          <p className="muted">À rediffuser dans votre newsletter ou sur votre intranet.</p>
          <p><code style={{ wordBreak: "break-all" }}>{invite}</code></p>
          <h3 style={{ marginTop: 40 }}>Le kit de communication</h3>
          <p className="muted">À votre nom, avec votre lien d&apos;invitation.</p>
          <ul className="kit">
            <li>
              <a href={`/relais/${token}/kit/affiche`} download>Télécharger l&apos;affiche A4</a>
              <span className="muted">Pour vos panneaux et salles de pause, avec un QR code vers votre invitation.</span>
            </li>
            <li>
              <a href={`/relais/${token}/kit/banniere`} download>Télécharger la bannière intranet</a>
              <span className="muted">1200 × 360 px, à relier à votre lien d&apos;invitation sur votre site.</span>
            </li>
          </ul>
          <h3 style={{ marginTop: 40 }}>Le mot à envoyer à vos salariés</h3>
          <p className="muted">Prêt à copier dans un e-mail ou sur votre intranet.</p>
          <div className="mail-sample">
            <p><strong>Objet :</strong> Un accès réservé aux grands matchs</p>
            <p>Nous avons le plaisir de vous ouvrir The Side Club, un club privé qui prévient ses membres par SMS quand des places premium se libèrent, quelques jours avant un match. L&apos;adhésion est gratuite et réservée aux salariés de {c.name} : {invite}</p>
          </div>
        </div>
        <div className="art"><SportArt sport="rugby" /></div>
      </main>
    </div>
  );
}
