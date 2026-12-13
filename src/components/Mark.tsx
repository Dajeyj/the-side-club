/**
 * Le symbole du club : un terrain vu du dessus dont la ligne de touche s'interrompt pour laisser une porte.
 * Une seule teinte (currentColor) ; version de principe en attendant le dessin du graphiste.
 */
export function Mark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox="-4 -4 128 88" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="square"
      role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d="M60 0 H0 V80 H90" />
      <path d="M110 80 H120 V0 H60" />
      <line x1="60" y1="0" x2="60" y2="80" />
      <circle cx="60" cy="40" r="14" />
      <path d="M90 80 A20 20 0 0 1 110 60" strokeDasharray="5 6" strokeLinecap="butt" />
      <line x1="110" y1="80" x2="110" y2="60" />
    </svg>
  );
}
