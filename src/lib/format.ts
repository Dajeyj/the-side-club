const TZ = "Europe/Paris";

export const euros = (cents: number) =>
  (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 });

export const dateLong = (d: string | Date) =>
  new Date(d).toLocaleString("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export const dateShort = (d: string | Date) =>
  new Date(d).toLocaleString("fr-FR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Valeur d'un <input type="datetime-local"> saisie à l'heure de Paris → Date UTC. */
export function parisLocalToDate(v: string): Date {
  const guess = new Date(v + ":00Z");
  const offset = new Date(guess.toLocaleString("en-US", { timeZone: TZ })).getTime()
    - new Date(guess.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  return new Date(guess.getTime() - offset);
}

/** 06 12 34 56 78 / +33 6… / 0033 6… → +33612345678 ; null si ce n'est pas un mobile valide. */
export function normalizePhone(raw: string): string | null {
  let p = raw.replace(/[\s.\-()]/g, "");
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (/^0[67]\d{8}$/.test(p)) p = "+33" + p.slice(1);
  return /^\+\d{8,15}$/.test(p) ? p : null;
}

/** Jours fériés nationaux français de l'année, au format AAAA-MM-JJ (Pâques par l'algorithme de Meeus). */
export function frenchHolidays(year: number): Set<string> {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const easter = Date.UTC(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  const shift = (days: number) => new Date(easter + days * 864e5).toISOString().slice(0, 10);
  const fixed = ["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"].map((md) => `${year}-${md}`);
  return new Set([...fixed, shift(1), shift(39), shift(50)]); // lundi de Pâques, Ascension, lundi de Pentecôte
}

/** Paris : SMS commerciaux du lundi au samedi, 8h–20h, hors jours fériés (Brevo les refuse aussi). */
export function isAllowedSmsTime(now = new Date()): boolean {
  const p = new Date(now.toLocaleString("en-US", { timeZone: TZ }));
  const ymd = `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, "0")}-${String(p.getDate()).padStart(2, "0")}`;
  return p.getDay() !== 0 && p.getHours() >= 8 && p.getHours() < 20 && !frenchHolidays(p.getFullYear()).has(ymd);
}

// Alphabet SMS standard (GSM 03.38) : hors de ces caractères, le SMS passe en Unicode, limité à 70 caractères, donc facturé 2 à 3 fois.
const GSM = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà" + "^{}\\[~]|€"; // 2e partie : table étendue (compte double)
const SWAP: Record<string, string> = { "–": "-", "—": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", " ": " ", " ": " ", "œ": "oe", "Œ": "OE" };

/** Remplace les caractères hors alphabet SMS (ê, ç, –, ’…) par leur équivalent le plus proche. */
export function toGsm(text: string): string {
  return [...text].map((c) => {
    if (GSM.includes(c)) return c;
    if (SWAP[c]) return SWAP[c];
    const base = c.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return [...base].every((b) => GSM.includes(b)) ? base : "?";
  }).join("");
}

/** Instant situé n jours avant maintenant, en ISO (bornes des périodes du tableau de bord). */
export const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();

/** « samedi 21 h », « samedi 21 h 05 » : le ton des SMS du club (heure de Paris). */
export function dayHour(d: string | Date) {
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", hour: "numeric", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(d));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const min = get("minute");
  return `${get("weekday")} ${Number(get("hour"))} h${min !== "00" ? ` ${min}` : ""}`;
}

/** « 18 h », « 18 h 30 » (heure de Paris). */
export const hourOnly = (d: string | Date) => dayHour(d).replace(/^\S+ /, "");
