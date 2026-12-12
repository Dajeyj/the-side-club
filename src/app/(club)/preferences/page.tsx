import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { savePreferences } from "@/app/actions/club";
import { dateShort } from "@/lib/format";

function Chips({ legend, name, items, selected }: { legend: string; name: string; items: { id: string; label: string }[]; selected: string[] }) {
  return (
    <fieldset className="chips">
      <legend>{legend}</legend>
      {items.map((i) => (
        <label className="chip" key={i.id}>
          <input type="checkbox" name={name} value={i.id} defaultChecked={selected.includes(i.id)} />
          <span>{i.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export default async function Preferences({ searchParams }: PageProps<"/preferences">) {
  const member = await requireMember("/preferences");
  const { bienvenue } = await searchParams;
  const [sports, cities, events] = await Promise.all([
    db.from("sports").select("id, label").order("label").then(must),
    db.from("cities").select("id, label").order("label").then(must),
    db.from("events").select("id, name, starts_at").gt("starts_at", new Date().toISOString()).order("starts_at").limit(30).then(must),
  ]);
  return (
    <div style={{ maxWidth: 720 }}>
      {bienvenue && <p className="eyebrow">Bienvenue au club, {member.first_name}.</p>}
      <h1>Vos envies</h1>
      <p className="muted">Vous recevez une alerte quand une vente correspond à au moins un de vos choix. Le nombre de SMS par semaine est plafonné.</p>
      <form action={savePreferences} style={{ marginTop: 32 }}>
        <Chips legend="Sports et spectacles" name="sports" items={sports} selected={member.sports} />
        <Chips legend="Villes" name="cities" items={cities} selected={member.cities} />
        {events.length > 0 && (
          <Chips legend="Événements à venir" name="events" selected={member.event_ids}
            items={events.map((e) => ({ id: e.id, label: `${e.name} · ${dateShort(e.starts_at)}` }))} />
        )}
        <button className="btn">Enregistrer</button>
      </form>
    </div>
  );
}
