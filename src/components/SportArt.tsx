// Terrains vus du dessus, tracés au trait. pathLength={1} permet l'animation de tracé (classe .draw).
const P = { pathLength: 1 } as const;

const FIELDS: Record<string, React.ReactNode> = {
  football: <>
    <rect x="20" y="20" width="360" height="220" {...P} />
    <line x1="200" y1="20" x2="200" y2="240" {...P} />
    <circle cx="200" cy="130" r="30" {...P} />
    <rect x="20" y="70" width="54" height="120" {...P} />
    <rect x="326" y="70" width="54" height="120" {...P} />
    <rect x="20" y="102" width="18" height="56" {...P} />
    <rect x="362" y="102" width="18" height="56" {...P} />
    <path d="M74 112 A30 30 0 0 1 74 148" {...P} />
    <path d="M326 112 A30 30 0 0 0 326 148" {...P} />
    <rect x="12" y="118" width="8" height="24" {...P} />
    <rect x="380" y="118" width="8" height="24" {...P} />
  </>,
  rugby: <>
    <rect x="20" y="30" width="360" height="200" {...P} />
    <line x1="44" y1="30" x2="44" y2="230" {...P} />
    <line x1="356" y1="30" x2="356" y2="230" {...P} />
    <line x1="200" y1="30" x2="200" y2="230" {...P} />
    <line x1="113" y1="30" x2="113" y2="230" {...P} />
    <line x1="287" y1="30" x2="287" y2="230" {...P} />
    <line className="dash" x1="169" y1="30" x2="169" y2="230" />
    <line className="dash" x1="231" y1="30" x2="231" y2="230" />
    <line className="dash" x1="44" y1="45" x2="356" y2="45" />
    <line className="dash" x1="44" y1="215" x2="356" y2="215" />
    <path d="M44 120 L36 120 M44 140 L36 140 M38 120 L38 140" {...P} />
    <path d="M356 120 L364 120 M356 140 L364 140 M362 120 L362 140" {...P} />
  </>,
  tennis: <>
    <rect x="40" y="60" width="320" height="150" {...P} />
    <line x1="40" y1="79" x2="360" y2="79" {...P} />
    <line x1="40" y1="191" x2="360" y2="191" {...P} />
    <line x1="114" y1="79" x2="114" y2="191" {...P} />
    <line x1="286" y1="79" x2="286" y2="191" {...P} />
    <line x1="114" y1="135" x2="286" y2="135" {...P} />
    <line x1="200" y1="48" x2="200" y2="222" strokeWidth="2.2" {...P} />
    <line x1="40" y1="135" x2="47" y2="135" {...P} />
    <line x1="353" y1="135" x2="360" y2="135" {...P} />
  </>,
  basket: <>
    <rect x="20" y="30" width="360" height="200" {...P} />
    <line x1="200" y1="30" x2="200" y2="230" {...P} />
    <circle cx="200" cy="130" r="24" {...P} />
    <rect x="20" y="100" width="76" height="60" {...P} />
    <rect x="304" y="100" width="76" height="60" {...P} />
    <path d="M96 106 A24 24 0 0 1 96 154" {...P} />
    <path d="M304 106 A24 24 0 0 0 304 154" {...P} />
    <path d="M20 42 L50 42 A110 110 0 0 1 50 218 L20 218" {...P} />
    <path d="M380 42 L350 42 A110 110 0 0 0 350 218 L380 218" {...P} />
    <circle cx="34" cy="130" r="4" {...P} />
    <circle cx="366" cy="130" r="4" {...P} />
  </>,
  handball: <>
    <rect x="20" y="40" width="360" height="180" {...P} />
    <line x1="200" y1="40" x2="200" y2="220" {...P} />
    <path d="M20 72 Q80 72 80 130 Q80 188 20 188" {...P} />
    <path d="M380 72 Q320 72 320 130 Q320 188 380 188" {...P} />
    <path className="dash" d="M20 52 Q110 52 110 130 Q110 208 20 208" />
    <path className="dash" d="M380 52 Q290 52 290 130 Q290 208 380 208" />
    <rect x="12" y="118" width="8" height="24" {...P} />
    <rect x="380" y="118" width="8" height="24" {...P} />
  </>,
  formule1: <>
    <path d="M70 196 L250 204 C300 208 334 184 322 152 C312 126 280 132 262 112 C244 92 268 62 302 60 C342 58 358 40 330 30 L120 38 C80 40 58 70 80 96 C96 118 60 130 50 160 C44 182 52 195 70 196 Z" {...P} />
    <path d="M76 186 L246 193 C290 196 316 178 308 155 C300 136 270 140 250 120 C228 98 250 52 298 48 C318 47 326 44 316 42 L122 50 C92 52 76 72 92 92 C112 118 76 134 64 162 C60 176 64 185 76 186 Z" className="dash" />
    <line x1="160" y1="190" x2="160" y2="210" strokeWidth="2.2" {...P} />
  </>,
  cyclisme: <>
    <path d="M20 220 L60 210 L90 198 L120 168 L150 174 L190 118 L215 130 L250 70 L280 92 L320 58 L344 140 L380 208" {...P} />
    <line x1="20" y1="232" x2="380" y2="232" {...P} />
    <path className="dash" d="M60 210 L60 232 M150 174 L150 232 M250 70 L250 232 M320 58 L320 232" />
    <path d="M320 58 L320 32 L340 38 L320 44" {...P} />
  </>,
  golf: <>
    <path d="M90 150 C80 100 150 70 210 80 C280 90 330 110 320 160 C310 205 230 215 170 205 C120 198 96 185 90 150 Z" {...P} />
    <path className="dash" d="M120 150 C114 116 162 98 208 104 C258 110 292 126 286 158 C280 186 226 192 182 186 C146 182 124 174 120 150 Z" />
    <circle cx="230" cy="142" r="3" {...P} />
    <path d="M230 142 L230 94 L258 102 L230 110" {...P} />
  </>,
  athletisme: <>
    <rect x="40" y="50" width="320" height="160" rx="80" {...P} />
    <rect x="54" y="64" width="292" height="132" rx="66" {...P} />
    <rect x="68" y="78" width="264" height="104" rx="52" {...P} />
    <rect x="82" y="92" width="236" height="76" rx="38" {...P} />
    <line x1="230" y1="182" x2="230" y2="210" strokeWidth="2.2" {...P} />
  </>,
  concert: <>
    <rect x="150" y="28" width="100" height="24" {...P} />
    <path d="M140 60 A60 60 0 0 0 260 60" {...P} />
    <path d="M110 60 A90 90 0 0 0 290 60" {...P} />
    <path d="M80 60 A120 120 0 0 0 320 60" {...P} />
    <path d="M50 60 A150 150 0 0 0 350 60" {...P} />
    <path d="M20 60 A180 180 0 0 0 380 60" {...P} />
  </>,
};

export const SPORT_LABELS: Record<string, string> = {
  rugby: "Rugby", football: "Football", tennis: "Tennis", formule1: "Formule 1", basket: "Basket",
  handball: "Handball", cyclisme: "Cyclisme", golf: "Golf", athletisme: "Athlétisme", concert: "Concerts",
};

export function SportArt({ sport, draw = false }: { sport: string; draw?: boolean }) {
  return (
    <svg viewBox="0 0 400 260" fill="none" stroke="currentColor" strokeWidth="1.1" role="img" aria-label={`Terrain : ${SPORT_LABELS[sport] ?? sport}`}>
      <g className={draw ? "draw" : undefined}>{FIELDS[sport] ?? FIELDS.football}</g>
    </svg>
  );
}

/** Photo de la vente si l'opérateur en a fourni une, sinon le terrain du sport. */
export function OfferVisual({ sport, imageUrl, draw = false }: { sport: string; imageUrl?: string | null; draw?: boolean }) {
  return imageUrl
    ? <div className="art-photo" style={{ backgroundImage: `url(${imageUrl})` }} role="img" aria-label="Visuel de la vente" />
    : <div className="art"><SportArt sport={sport} draw={draw} /></div>;
}
