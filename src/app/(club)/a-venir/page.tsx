import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { toggleInterest } from "@/app/actions/club";
import { SportArt, SPORT_LABELS } from "@/components/SportArt";
import { dateLong } from "@/lib/format";

/** F20 : les grands rendez-vous à venir ; le membre signale ceux qui l'intéressent avant toute mise en vente. */
export default async function Upcoming() {
  const member = await requireMember("/a-venir");
  const now = new Date().toISOString();
  type Ev = { id: string; name: string; sport: string; venue: string; starts_at: string; offers: { id: string; status: string; ends_at: string }[] };
  const [events, mine] = await Promise.all([
    db.from("events").select("id, name, sport, venue, starts_at, offers(id, status, ends_at)").eq("is_demo", false).gt("starts_at", now).order("starts_at").limit(60).then(must) as Promise<Ev[]>,
    db.from("event_interests").select("event_id").eq("member_id", member.id).then(must),
  ]);
  const followed = new Set(mine.map((m) => m.event_id));

  return (
    <>
      <h1>À venir</h1>
      <p className="lead">Signalez les rendez-vous qui vous tentent : si des places se libèrent, vous serez parmi les premiers prévenus.</p>
      {events.length === 0 ? <p className="empty">Aucun rendez-vous annoncé pour l&apos;instant.</p> : (
        <ul className="sales" style={{ marginTop: 40 }}>
          {events.map((e, i) => {
            const live = e.offers.find((o) => o.status === "published" && o.ends_at > now);
            const on = followed.has(e.id);
            return (
              <li key={e.id} className="sale" style={{ "--i": i } as React.CSSProperties}>
                <div className="sale-row">
                  <div className="art"><SportArt sport={e.sport} draw /></div>
                  <div>
                    <h3>{e.name}</h3>
                    <p className="when">{dateLong(e.starts_at)}</p>
                    <p className="when">{e.venue}, {SPORT_LABELS[e.sport] ?? e.sport}</p>
                  </div>
                  <div className="sale-price">
                    {live ? <Link className="btn" href={`/ventes/${live.id}`}>Voir la vente</Link> : (
                      <form action={toggleInterest}>
                        <input type="hidden" name="event_id" value={e.id} />
                        <input type="hidden" name="on" value={on ? "0" : "1"} />
                        <button className={on ? "btn btn-ghost" : "btn"} aria-pressed={on}>{on ? "Vous serez prévenu" : "Me prévenir"}</button>
                      </form>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
