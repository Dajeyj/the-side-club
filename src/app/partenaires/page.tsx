import type { Metadata } from "next";
import { Topbar } from "@/components/Topbar";
import { db, must } from "@/lib/db";

export const metadata: Metadata = { title: "Partenaires officiels – The Side Club" };
// La liste se gère dans le back-office : elle doit refléter la base à chaque visite, pas l'état au moment du build.
export const dynamic = "force-dynamic";

/** F16 : la liste des partenaires dont un membre peut accepter de recevoir les offres. */
export default async function Partners() {
  const partners = must(await db.from("partners").select("name, description, url").order("name"));
  return (
    <div className="shell">
      <Topbar />
      <main style={{ maxWidth: 720 }}>
        <h1>Nos partenaires officiels</h1>
        <p className="lead">Si vous l&apos;avez accepté, ces partenaires peuvent vous faire parvenir leurs offres par l&apos;intermédiaire du club. Vos coordonnées ne leur sont jamais transmises, et vous pouvez retirer ce consentement à tout moment depuis votre compte.</p>
        {partners.length ? (
          <ul className="partner-list">{partners.map((p) => (
            <li key={p.name}><h3>{p.url ? <a href={p.url} rel="noopener noreferrer" target="_blank">{p.name}</a> : p.name}</h3>{p.description && <p className="muted">{p.description}</p>}</li>
          ))}</ul>
        ) : <p className="empty">La liste de nos partenaires officiels sera publiée ici avant toute offre envoyée en leur nom.</p>}
      </main>
    </div>
  );
}
