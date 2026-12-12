import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { getMember } from "@/lib/session";

export default async function Home() {
  const member = await getMember();
  return (
    <div className="shell">
      <Topbar links={member ? [["/ventes", "Ventes en cours"], ["/compte", "Mon compte"]] : [["/connexion", "Se connecter"]]} />
      <main>
        <div className="hero">
          <p className="eyebrow">Club privé · sur invitation</p>
          <h1>Les meilleures places, au dernier moment.</h1>
          <p>
            Matchs, tournois, grands prix : quand des places premium se libèrent dans les jours qui précèdent l&apos;événement,
            les membres sont prévenus par SMS. Quelques heures pour en profiter, avant tout le monde.
          </p>
          <div className="row">
            {member
              ? <Link className="btn" href="/ventes">Voir les ventes en cours</Link>
              : <Link className="btn" href="/connexion">Je suis membre</Link>}
          </div>
          {!member && <p className="small muted" style={{ marginTop: 20 }}>Pas encore membre ? L&apos;adhésion se fait par le lien d&apos;invitation de votre CE ou de l&apos;agence.</p>}
        </div>
        <div className="grid" style={{ marginTop: 40 }}>
          <div className="card"><h3>1. Vos envies</h3><p className="muted">Choisissez vos sports, vos événements et vos villes. Vous ne recevez que ce qui vous intéresse.</p></div>
          <div className="card"><h3>2. Une alerte</h3><p className="muted">Un SMS 24 à 72 h avant l&apos;événement, quand des places se libèrent. Jamais plus de quelques-uns par semaine.</p></div>
          <div className="card"><h3>3. Quelques minutes</h3><p className="muted">Premier arrivé, premier servi : vous choisissez vos places, payez par carte, c&apos;est réglé.</p></div>
        </div>
      </main>
    </div>
  );
}
