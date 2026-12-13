import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { HeroArt } from "@/components/HeroArt";
import { getMember } from "@/lib/session";

const FAQ: [string, string][] = [
  ["Qui peut rejoindre le club ?", "Les salariés des entreprises et CE partenaires, et les personnes que l'agence invite. L'adhésion se fait par le lien d'invitation que vous a transmis votre CE ou l'agence. Elle est gratuite."],
  ["Combien de SMS vais-je recevoir ?", "Seulement les ventes qui correspondent aux sports, villes et événements que vous avez choisis, et jamais plus de quelques-uns par semaine. Répondez STOP à tout moment pour ne plus en recevoir."],
  ["Pourquoi ces places sont-elles disponibles si tard ?", "Ce sont des places premium de l'agence qui se libèrent dans les jours qui précèdent l'événement. Le club les propose en priorité à ses membres."],
  ["Comment reçois-je mes billets ?", "Après le paiement, vous recevez une confirmation par SMS et par e-mail. L'agence émet ensuite les billets à votre nom et à celui des personnes qui vous accompagnent, avant l'événement."],
  ["Puis-je annuler ?", "Les billets d'un événement daté ne sont ni repris ni échangés. Si l'événement est annulé, vous êtes intégralement remboursé."],
];

export default async function Home() {
  const member = await getMember();
  return (
    <div className="shell">
      <Topbar links={member ? [["/ventes", "Ventes en cours"], ["/compte", "Mon compte"]] : [["/connexion", "Se connecter"]]} />
      <main>
        <div className="hero">
          <div>
            <h1>Les meilleures places, au dernier moment.</h1>
            <p className="lead">
              Quand des places premium se libèrent dans les jours qui précèdent un match, un tournoi ou un grand prix,
              les membres du club sont prévenus les premiers, par SMS.
            </p>
            {member
              ? <Link className="btn" href="/ventes">Voir les ventes en cours</Link>
              : <Link className="btn" href="/connexion">Se connecter</Link>}
            {!member && <p className="small muted" style={{ marginTop: 20 }}>L&apos;adhésion se fait sur invitation de votre CE ou de l&apos;agence.</p>}
          </div>
          <HeroArt />
        </div>

        <section>
          <h2>Comment ça marche</h2>
          <ol className="steps">
            <li><h3>Vous choisissez vos envies</h3><p>Vos sports, vos villes, les événements que vous suivez. Le club ne vous écrit que pour ceux-là.</p></li>
            <li><h3>Une place se libère</h3><p>Vous recevez un SMS 24 à 72 heures avant l&apos;événement, avec un lien vers la vente.</p></li>
            <li><h3>Vous réservez en quelques minutes</h3><p>Premier arrivé, premier servi. Vous payez par carte et l&apos;agence vous envoie les billets.</p></li>
          </ol>
        </section>

        <section>
          <h2>Questions fréquentes</h2>
          <div className="faq">
            {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <span>The Side Club, le club privé des places de dernière minute. Places officielles, en partenariat avec un revendeur agréé.</span>
        <a href="mailto:bonjour@theside.club">bonjour@theside.club</a>
      </footer>
    </div>
  );
}
