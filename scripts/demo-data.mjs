// Données de démo du tableau de bord : 90 jours d'activité fictive (canaux, membres, ventes, SMS, commandes).
// Tout est marqué is_demo : jamais de SMS envoyé à ces membres, et effaçable d'un coup.
//   node --env-file=.env.local scripts/demo-data.mjs          efface la démo précédente puis la recrée (dates recalées sur aujourd'hui)
//   node --env-file=.env.local scripts/demo-data.mjs --purge  efface seulement
// À ne pas lancer pendant le pilote : les chiffres de démo s'ajouteraient aux vrais.
import { randomBytes, randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const DAY = 864e5, MIN = 6e4;
const NOW = Date.now();

// Hasard reproductible : la même démo à chaque lancement, seules les dates glissent avec aujourd'hui.
let seed = 20261213;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
const weighted = (pairs) => { let r = rnd() * pairs.reduce((a, [, w]) => a + w, 0); for (const [v, w] of pairs) if ((r -= w) <= 0) return v; return pairs[0][0]; };
const logn = (median, spread) => median * Math.exp(spread * Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd()));
const token = () => randomBytes(9).toString("base64url");

/** Heure de Paris → instant UTC (gère heure d'été / d'hiver). */
function paris(ts, hour, minute = 0) {
  const d = new Date(ts);
  const ymd = d.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  const guess = new Date(`${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
  const off = new Date(guess.toLocaleString("en-US", { timeZone: "Europe/Paris" })) - new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return guess.getTime() - off;
}
const parisDay = (ts) => new Date(new Date(ts).toLocaleString("en-US", { timeZone: "Europe/Paris" })).getDay();

async function insert(table, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).insert(rows.slice(i, i + 500));
    if (error) throw new Error(`${table} : ${error.message}`);
  }
}
async function ids(table, build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(db.from(table).select("id")).range(from, from + 999);
    if (error) throw new Error(`${table} : ${error.message}`);
    out.push(...data.map((r) => r.id));
    if (data.length < 1000) return out;
  }
}
async function remove(table, col, values) {
  for (let i = 0; i < values.length; i += 200) {
    const { error } = await db.from(table).delete().in(col, values.slice(i, i + 200));
    if (error) throw new Error(`${table} : ${error.message}`);
  }
}

async function purge() {
  const events = await ids("events", (q) => q.eq("is_demo", true));
  const offers = events.length ? await ids("offers", (q) => q.in("event_id", events)) : [];
  const campaigns = offers.length ? await ids("sms_campaigns", (q) => q.in("offer_id", offers)) : [];
  await remove("orders", "offer_id", offers);
  await remove("sms_messages", "campaign_id", campaigns);
  await remove("sms_campaigns", "id", campaigns);
  await remove("offers", "id", offers);
  await remove("events", "id", events);
  for (const t of ["members", "channels"]) {
    const { error } = await db.from(t).delete().eq("is_demo", true);
    if (error) throw new Error(`${t} : ${error.message}`);
  }
  console.log(`Démo effacée : ${events.length} événements, ${offers.length} ventes, ${campaigns.length} envois.`);
}

// ——— Le décor ———
const CHANNELS = [
  { name: "CSE Hélios Énergie", type: "ce", audience: 1200, rate: 0.31, launch: 86, city: "toulouse" },
  { name: "CE Atlantique Logistique", type: "ce", audience: 900, rate: 0.17, launch: 74, city: "bordeaux" },
  { name: "CSE Groupe Ondine", type: "ce", audience: 480, rate: 0.46, launch: 66, city: "toulouse" },
  { name: "Studio Kardo (RH)", type: "entreprise", audience: 140, rate: 0.55, launch: 52, city: "paris" },
  { name: "Clients de l'agence", type: "clients", audience: 2100, rate: 0.09, launch: 88, city: "toulouse" },
];
const SPORTS = [["football", 0.45], ["rugby", 0.42], ["concert", 0.3], ["tennis", 0.2], ["basket", 0.18], ["handball", 0.1], ["formule1", 0.08], ["cyclisme", 0.06], ["golf", 0.05], ["athletisme", 0.05]];
const FIRST = "Camille Léa Manon Chloé Inès Sarah Julie Emma Lucie Anaïs Clara Marion Pauline Laura Élodie Hugo Lucas Thomas Nicolas Julien Maxime Antoine Romain Quentin Mathieu Kevin Alexandre Pierre Louis Baptiste Sophie Nathalie Isabelle Karim Yacine Samir Amina Fatou Mehdi".split(" ");
const LAST = "Martin Bernard Dubois Thomas Robert Richard Petit Durand Leroy Moreau Simon Laurent Lefebvre Michel Garcia David Bertrand Roux Vincent Fournier Morel Girard André Mercier Dupont Lambert Bonnet François Martinez Legrand Garnier Faure Rousseau Blanc Guerin Muller Henry Roussel Nicolas Perrin Morin Mathieu Clement Gauthier Dumont Lopez Fontaine Chevalier Robin".split(" ");

// Ventes : jours avant aujourd'hui, heure de l'événement, envoi du SMS (jours avant l'événement, heure de Paris).
const SALES = [
  { ev: "Toulouse – Clermont (Top 14)", sport: "rugby", city: "toulouse", venue: "Stade Ernest-Wallon", ago: 79, h: 21, cat: "Tribune Sud, catégorie 1", price: 6500, stock: 24, send: [2, 12] },
  { ev: "Toulouse – Marseille (Ligue 1)", sport: "football", city: "toulouse", venue: "Stadium de Toulouse", ago: 73, h: 21, cat: "Latérale basse", price: 5500, stock: 30, send: [1, 19] },
  { ev: "Concert au Zénith de Toulouse", sport: "concert", city: "toulouse", venue: "Zénith Toulouse Métropole", ago: 68, h: 20, cat: "Fosse or", price: 7900, stock: 16, send: [3, 12] },
  { ev: "Bordeaux-Bègles – Toulouse (Top 14)", sport: "rugby", city: "bordeaux", venue: "Stade Chaban-Delmas", ago: 61, h: 21, cat: "Tribune d'honneur", price: 9500, stock: 20, send: [2, 18] },
  { ev: "Open de tennis de Paris, quarts", sport: "tennis", city: "paris", venue: "Accor Arena", ago: 57, h: 14, cat: "Catégorie 1", price: 12900, stock: 12, send: [2, 9] },
  { ev: "Toulouse – Lyon (Ligue 1)", sport: "football", city: "toulouse", venue: "Stadium de Toulouse", ago: 52, h: 17, cat: "Loge partagée", price: 19000, stock: 10, send: [2, 12] },
  { ev: "Fenix Toulouse – Montpellier (handball)", sport: "handball", city: "toulouse", venue: "Palais des sports André-Brouat", ago: 47, h: 20, cat: "Bord de terrain", price: 3500, stock: 26, send: [1, 20] },
  { ev: "Toulouse – Racing 92 (Top 14)", sport: "rugby", city: "toulouse", venue: "Stade Ernest-Wallon", ago: 41, h: 21, cat: "Tribune Nord, catégorie 1", price: 6900, stock: 36, send: [2, 13] },
  { ev: "Toulouse – Racing 92 (Top 14)", sport: "rugby", city: "toulouse", venue: "Stade Ernest-Wallon", ago: 41, h: 21, cat: "Hospitalité Club", price: 24000, stock: 8, send: [2, 13], same: true },
  { ev: "Concert à l'Arkéa Arena", sport: "concert", city: "bordeaux", venue: "Arkéa Arena", ago: 36, h: 20, cat: "Gradins centre", price: 6200, stock: 18, send: [2, 18] },
  { ev: "Bordeaux – Rennes (Ligue 1)", sport: "football", city: "bordeaux", venue: "Matmut Atlantique", ago: 31, h: 21, cat: "Latérale haute", price: 4200, stock: 40, send: [1, 12] },
  { ev: "Toulouse Basket – Orléans (Pro B)", sport: "basket", city: "toulouse", venue: "Palais des sports André-Brouat", ago: 26, h: 20, cat: "Courtside", price: 4800, stock: 14, send: [3, 18] },
  { ev: "Stade Français – Toulouse (Top 14)", sport: "rugby", city: "paris", venue: "Stade Jean-Bouin", ago: 20, h: 21, cat: "Tribune Est", price: 7500, stock: 22, send: [2, 12] },
  { ev: "Toulouse – Nantes (Ligue 1)", sport: "football", city: "toulouse", venue: "Stadium de Toulouse", ago: 14, h: 21, cat: "Tribune Brienne", price: 4900, stock: 32, send: [2, 9] },
  { ev: "Concert au Zénith de Paris", sport: "concert", city: "paris", venue: "Zénith Paris – La Villette", ago: 9, h: 20, cat: "Carré or", price: 9900, stock: 14, send: [2, 12] },
  { ev: "Toulouse – Toulon (Top 14)", sport: "rugby", city: "toulouse", venue: "Stadium de Toulouse", ago: 4, h: 21, cat: "Tribune Sud, catégorie 1", price: 7200, stock: 40, send: [2, 12] },
  { ev: "Toulouse – Toulon (Top 14)", sport: "rugby", city: "toulouse", venue: "Stadium de Toulouse", ago: 4, h: 21, cat: "Loge Stadium", price: 29000, stock: 6, send: [2, 12], same: true },
];

/** Qualité du créneau d'envoi : le midi en semaine et le samedi matin répondent mieux, le lundi soir moins bien. */
function slotFactor(ts) {
  const d = parisDay(ts), h = Number(new Date(ts).toLocaleString("en-US", { timeZone: "Europe/Paris", hour: "numeric", hour12: false }));
  if ((d === 2 || d === 4) && h >= 11 && h < 14) return 1.45;
  if (d === 6 && h < 12) return 1.3;
  if (h >= 11 && h < 14) return 1.2;
  if (d === 1 && h >= 18) return 0.6;
  if (h < 10) return 0.85;
  return 1;
}

async function build() {
  // Canaux et membres
  const channels = CHANNELS.map((c) => ({ ...c, id: randomUUID() }));
  await insert("channels", channels.map((c) => ({ id: c.id, name: c.name, type: c.type, audience_size: c.audience, invite_code: token().slice(0, 8), is_demo: true })));
  const members = [];
  let n = 0;
  for (const c of channels) {
    const count = Math.round(c.audience * c.rate);
    for (let i = 0; i < count; i++) {
      // Une vague à la diffusion du lien, une relance un mois plus tard, puis un fil régulier.
      const wave = weighted([["launch", 0.55], ["relaunch", 0.2], ["steady", 0.25]]);
      let ago = wave === "launch" ? c.launch - Math.min(logn(2, 0.9), 12) : wave === "relaunch" ? c.launch - 33 - Math.min(logn(1.5, 0.8), 8) : 1 + rnd() * (c.launch - 1);
      ago = Math.max(ago, 0.5);
      const created = paris(NOW - ago * DAY, 8 + Math.floor(rnd() * 14), Math.floor(rnd() * 60));
      const sports = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => weighted(SPORTS)))];
      const cities = [...new Set([c.city, ...(rnd() < 0.25 ? ["paris"] : []), ...(rnd() < 0.15 ? ["bordeaux"] : [])])];
      members.push({
        id: randomUUID(), channel_id: c.id, phone: `+33699${String(n++).padStart(6, "0")}`, first_name: pick(FIRST), last_name: pick(LAST),
        sms_consent_at: new Date(created).toISOString(), sms_consent_text: "Démo", partner_consent_at: rnd() < 0.38 ? new Date(created).toISOString() : null, status: "active", sports, cities, created_at: new Date(created).toISOString(), is_demo: true,
        _created: created, _unsub: null, _sms: [],
      });
    }
  }

  // Événements, ventes, envois, clics et achats
  const events = [], offers = [], campaigns = [], messages = [], orders = [];
  let lastEvent;
  for (const s of SALES) {
    const eventAt = paris(NOW - s.ago * DAY, s.h);
    if (!s.same) { lastEvent = { id: randomUUID(), name: s.ev, sport: s.sport, venue: s.venue, city: s.city, starts_at: new Date(eventAt).toISOString(), nominative: true, is_demo: true, created_at: new Date(eventAt - 6 * DAY).toISOString() }; events.push(lastEvent); }
    let sentAt = paris(eventAt - s.send[0] * DAY, s.send[1], 5 + Math.floor(rnd() * 20));
    if (parisDay(sentAt) === 0) sentAt -= DAY; // pas de SMS commercial le dimanche
    const offer = { id: randomUUID(), event_id: lastEvent.id, category: s.cat, hospitality: /loge|hospitalit|salon/i.test(s.cat), price_cents: s.price, stock_initial: s.stock * 2, status: "closed",
      starts_at: new Date(sentAt - 10 * MIN).toISOString(), ends_at: new Date(eventAt - 3 * 3600e3).toISOString(), created_at: new Date(sentAt - 2 * 3600e3).toISOString() };
    offers.push(offer);
    const campaign = { id: randomUUID(), offer_id: offer.id, text: `The Side Club : ${s.ev}, ${s.cat}. Accès membres : {lien} STOP au [STOP_CODE]`, sent_at: new Date(sentAt).toISOString() };
    campaigns.push(campaign);

    const slot = slotFactor(sentAt), priceF = Math.min(1.3, Math.max(0.45, 70 / Math.sqrt(s.price / 100 * 49)));
    const targets = members.filter((m) => m._created < sentAt && (!m._unsub || m._unsub > sentAt) && m.sports.includes(s.sport)
      && m._sms.filter((t) => t > sentAt - 7 * DAY).length < 2);
    const intents = [];
    for (const m of targets) {
      m._sms.push(sentAt);
      const clicked = rnd() < 0.23 * slot * (0.8 + 0.4 * priceF) ? sentAt + logn(50, 1.5) * MIN : null;
      messages.push({ id: randomUUID(), campaign_id: campaign.id, member_id: m.id, phone: m.phone, kind: "campaign", status: "sent",
        body: campaign.text.replace("{lien}", "https://theside.club/s/demo"), click_token: token(), created_at: new Date(sentAt).toISOString(),
        clicked_at: clicked ? new Date(clicked).toISOString() : null });
      if (clicked && rnd() < 0.2 * slot * priceF) intents.push({ m, at: clicked + (2 + rnd() * 12) * MIN, qty: weighted([[1, 0.3], [2, 0.45], [3, 0.1], [4, 0.15]]) });
      if (!m._unsub && rnd() < 0.005) m._unsub = sentAt + rnd() * 40 * 3600e3;
    }
    // Premier arrivé, premier servi : on sert dans l'ordre des paiements jusqu'à épuisement.
    let left = s.stock * 2;
    for (const it of intents.sort((a, b) => a.at - b.at)) {
      if (left <= 0 || it.at > eventAt - 3 * 3600e3) break;
      const qty = Math.min(it.qty, left);
      left -= qty;
      orders.push({ id: randomUUID(), offer_id: offer.id, member_id: it.m.id, channel_id: it.m.channel_id, quantity: qty, amount_cents: qty * s.price, status: "paid",
        created_at: new Date(it.at - 3 * MIN).toISOString(), expires_at: new Date(it.at + 7 * MIN).toISOString(), paid_at: new Date(it.at).toISOString(),
        delivery_status: eventAt < NOW ? "issued" : "to_issue" });
    }
  }
  for (const m of members) if (m._unsub && m._unsub < NOW) { m.status = "unsubscribed"; m.unsubscribed_at = new Date(m._unsub).toISOString(); }

  await insert("members", members.map(({ _created, _unsub, _sms, ...m }) => m));
  await insert("events", events);
  await insert("offers", offers);
  await insert("sms_campaigns", campaigns);
  await insert("sms_messages", messages);
  await insert("orders", orders);
  const revenue = orders.reduce((a, o) => a + o.amount_cents, 0) / 100;
  console.log(`Démo créée : ${channels.length} canaux, ${members.length} membres, ${offers.length} ventes, ${messages.length} SMS, ${orders.length} commandes, ${revenue.toLocaleString("fr-FR")} € de CA.`);
}

await purge();
if (!process.argv.includes("--purge")) await build();
