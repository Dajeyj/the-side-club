// Pictogrammes des rendez-vous, au même trait que les terrains : vus de dessus ou de face, jamais remplis,
// jamais un logo officiel (plateforme de marque). Grille 32 × 32.
const ICONS: Record<string, React.ReactNode> = {
  cup: <>
    <path d="M10 6 H22 V11 A6 6 0 0 1 10 11 Z" />
    <path d="M10 8 H7 A3 3 0 0 0 10.5 13.5 M22 8 H25 A3 3 0 0 1 21.5 13.5" />
    <path d="M16 17 V22 M12 22 H20 V26 H12 Z" />
  </>,
  tallCup: <>
    <path d="M11.5 5 H20.5 L19.5 13 A3.5 3.5 0 0 1 12.5 13 Z" />
    <path d="M11.8 7 C8 7 8 12 12.3 12 M20.2 7 C24 7 24 12 19.7 12" />
    <path d="M16 16.5 V22 M13 22 H19 L20 26 H12 Z" />
  </>,
  bowl: <>
    <path d="M5 12 H27 A11 8 0 0 1 5 12 Z" />
    <path d="M9 15.5 H23" strokeDasharray="1.5 2" />
    <path d="M13.5 20 L12.5 26 H19.5 L18.5 20" />
  </>,
  rugbyBall: <>
    <ellipse cx="16" cy="16" rx="11" ry="6.5" transform="rotate(-30 16 16)" />
    <path d="M11.5 18.5 L20.5 13.5" />
    <path d="M13.5 16 L14.5 17.8 M15.5 14.9 L16.5 16.7 M17.5 13.8 L18.5 15.6" />
  </>,
  posts: <>
    <path d="M10 4 V27 M22 4 V27 M10 17 H22" />
    <path d="M5 27 H27" />
  </>,
  centre: <>
    <rect x="4" y="8" width="24" height="16" />
    <path d="M16 8 V24" />
    <circle cx="16" cy="16" r="4" />
  </>,
  court: <>
    <rect x="7" y="4" width="18" height="24" />
    <path d="M9.5 4 V28 M22.5 4 V28 M7 16 H25 M9.5 10 H22.5 M9.5 22 H22.5 M16 10 V22" />
  </>,
  indoor: <>
    <path d="M4 13 Q16 2 28 13" />
    <rect x="7" y="16" width="18" height="11" />
    <path d="M7 21.5 H25 M16 16 V27" />
  </>,
  monaco: <path d="M6 22 C6 14 10 8 14 8 C17 8 17 12 20 12 C24 12 26 10 26 14 C26 18 22 18 20 22 C18 26 6 28 6 22 Z" />,
  monza: <path d="M5 16 C5 8 10 7 16 7 C22 7 27 8 27 16 C27 24 22 25 16 25 L13 25 L11.5 23 L9.5 25 C6.5 25 5 21 5 16 Z" />,
  silverstone: <path d="M7 11 L14 6 L22 8 L26 14 L23 19 L25 25 L16 26 L10 22 L6 17 Z" />,
  basketball: <>
    <circle cx="16" cy="16" r="10" />
    <path d="M6 16 H26 M16 6 V26 M9 9 C13 13 13 19 9 23 M23 9 C19 13 19 19 23 23" />
  </>,
  bracket: <path d="M5 7 H10 V12 H14 M5 17 H10 V12 M27 7 H22 V12 H18 M27 17 H22 V12 M14 12 H18 M16 12 V22 M12 26 H20 M16 22 V26" />,
  hoop: <>
    <rect x="9" y="4" width="14" height="9" />
    <ellipse cx="16" cy="15" rx="5" ry="1.5" />
    <path d="M11 15 L13 25 M21 15 L19 25 M13 25 H19 M16 16.5 V25" />
  </>,
  goal: <>
    <path d="M5 26 V9 H27 V26" />
    <path d="M5 14.5 H27 M5 20 H27 M11 9 V26 M16 9 V26 M21 9 V26" strokeDasharray="1.5 2" />
    <path d="M3 26 H29" />
  </>,
  arch: <>
    <path d="M5 27 V13 Q16 3 27 13 V27" />
    <path d="M5 15 H27" />
    <path d="M13 27 L16 19 L19 27" strokeDasharray="1.5 2" />
  </>,
  cobbles: <>
    <rect x="4" y="7" width="7" height="5" rx="1.5" /><rect x="12.5" y="7" width="7" height="5" rx="1.5" /><rect x="21" y="7" width="7" height="5" rx="1.5" />
    <rect x="8" y="13.5" width="7" height="5" rx="1.5" /><rect x="16.5" y="13.5" width="7" height="5" rx="1.5" />
    <rect x="4" y="20" width="7" height="5" rx="1.5" /><rect x="12.5" y="20" width="7" height="5" rx="1.5" /><rect x="21" y="20" width="7" height="5" rx="1.5" />
  </>,
  peaks: <>
    <path d="M3 26 L11 13 L15 19 L21 8 L29 26 Z" />
    <path d="M18.5 12.5 L21 14.5 L23.2 12" />
  </>,
  flag: <>
    <ellipse cx="16" cy="25" rx="11" ry="3" />
    <path d="M16 25 V5 L24 8.5 L16 12" />
  </>,
  lake: <>
    <path d="M18 18 V5 L25 8 L18 11" />
    <path d="M4 22 Q8 20 12 22 T20 22 T28 22 M8 26.5 Q12 24.5 16 26.5 T24 26.5" />
  </>,
  track: <>
    <rect x="4" y="9" width="24" height="14" rx="7" />
    <rect x="8.5" y="12.5" width="15" height="7" rx="3.5" />
    <path d="M16 9 V12.5" />
  </>,
  diamond: <path d="M10 6 H22 L27 12 L16 27 L5 12 Z M5 12 H27 M12 6 L10 12 L16 27 L22 12 L20 6" />,
  road: <>
    <path d="M5 27 C10 20 22 21 22 13 C22 9 19 6 15 5" />
    <path d="M10 27 C15 22 27 22 27 13 C27 8 23 5 19 4" strokeDasharray="1.5 2" />
  </>,
  stadium: <>
    <ellipse cx="16" cy="16" rx="12.5" ry="8.5" />
    <ellipse cx="16" cy="16" rx="7" ry="4" />
    <path d="M16 7.5 V12 M16 20 V24.5" />
  </>,
  arena: <>
    <path d="M3 25 L10 10 H22 L29 25 Z" />
    <path d="M7 22 L12.5 12.5 M25 22 L19.5 12.5 M10 10 V8 H22 V10" />
  </>,
  stage: <>
    <path d="M6 22 V8 H26 V22 M4 22 H28 M6 22 V26 M26 22 V26" />
    <path d="M11 8 L9 14 M21 8 L23 14 M16 8 V12" strokeDasharray="1.5 2" />
  </>,
};

export function EventIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="event-icon">
      {ICONS[name] ?? ICONS.cup}
    </svg>
  );
}
