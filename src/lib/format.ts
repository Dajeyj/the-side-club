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

/** Paris : SMS commerciaux tolérés lun–sam 8h–20h (hors jours fériés, non vérifiés ici). */
export function isAllowedSmsTime(now = new Date()): boolean {
  const p = new Date(now.toLocaleString("en-US", { timeZone: TZ }));
  return p.getDay() !== 0 && p.getHours() >= 8 && p.getHours() < 20;
}
