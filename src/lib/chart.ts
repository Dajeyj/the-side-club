// Échelles et graduations des graphiques (côté serveur), en français.
const TZ = "Europe/Paris";

/** Arrondi « propre » au-dessus de v : 1, 2, 2,5, 5 × 10^n. */
export function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

/** 4 graduations de 0 à max (max exclu du libellé 0). */
export const ticks = (max: number, label: (v: number) => string) => [1, 2, 3, 4].map((i) => ({ v: (max * i) / 4, label: label((max * i) / 4) }));

/** 12 500 € → « 12,5 k€ » ; sous 10 000, en entier. */
export const eurosCompact = (cents: number) => {
  const e = cents / 100;
  return e >= 10000 ? `${(e / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k€` : `${Math.round(e).toLocaleString("fr-FR")} €`;
};

export const dayMonth = (t: number) => new Date(t).toLocaleDateString("fr-FR", { timeZone: TZ, day: "numeric", month: "short" });
export const dayMonthHour = (t: number) => new Date(t).toLocaleString("fr-FR", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** n dates régulières entre from et to. */
export const dateTicks = (from: number, to: number, n = 5) =>
  Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1)).map((v) => ({ v, label: dayMonth(v) }));

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Instant présent, hors du rendu des composants (règle de pureté React). */
export const nowMs = () => Date.now();
