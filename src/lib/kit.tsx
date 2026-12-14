import QRCode from "qrcode";

/** Kit CE : l'affiche A4 et la bannière intranet, d'après le canevas « The Side Club – kit CE ». Rendu par next/og (satori). */

const INK = "#29281F", PAPER = "#F3F2E9", STONE = "#E7E5D6", GREY = "#5F5C4E", PITCH = "#34503F", NIGHT = "#1E1D17", RULE = "#CFCBB8", PITCH_LIGHT = "#DBE2D3";

const FONT_CSS = "https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@0,400;1,300&family=Hanken+Grotesk:wght@400;500";
type Font = { name: string; data: ArrayBuffer; weight: 300 | 400 | 500; style: "normal" | "italic" };
let fonts: Promise<Font[]> | null = null;

/** Sans user-agent, Google Fonts renvoie des TTF, le seul format (avec OTF/WOFF) que satori lit. */
export function kitFonts(): Promise<Font[]> {
  fonts ??= (async () => {
    const css = await (await fetch(FONT_CSS)).text();
    const faces = [...css.matchAll(/font-family: '([^']+)';\s*font-style: (\w+);\s*font-weight: (\d+);[^}]*?url\(([^)]+)\)/g)];
    return Promise.all(faces.map(async ([, name, style, weight, url]) => ({
      name, style: style as Font["style"], weight: Number(weight) as Font["weight"],
      data: await (await fetch(url)).arrayBuffer(),
    })));
  })().catch((e) => { fonts = null; throw e; });
  return fonts;
}

export async function qrDataUri(text: string) {
  const svg = await QRCode.toString(text, { type: "svg", margin: 0, color: { dark: INK, light: STONE } });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const serif = "Newsreader", sans = "Hanken Grotesk";

function Door({ color, width }: { color: string; width: number }) {
  return (
    <svg width={width} height={(width * 84) / 124} viewBox="0 0 124 84">
      <g fill="none" stroke={color} strokeWidth="2.5">
        <path d="M62 2 H2 V82 H92" /><path d="M112 82 H122 V2 H62" /><line x1="62" y1="2" x2="62" y2="82" />
        <circle cx="62" cy="42" r="14" /><path d="M92 82 A20 20 0 0 1 112 62" strokeDasharray="4 4" /><line x1="112" y1="82" x2="112" y2="62" />
      </g>
    </svg>
  );
}

function Pitch({ line, dash, door, ground, width, height }: { line: string; dash: string; door: string; ground: string; width: number; height: number }) {
  return (
    <svg width={width} height={height} viewBox="0 0 400 230">
      <g fill="none" stroke={line} strokeWidth="1.2">
        <rect x="10" y="15" width="380" height="200" />
        {[36, 364, 200, 108, 292].map((x) => <line key={x} x1={x} y1="15" x2={x} y2="215" />)}
        <path d="M36 105 L28 105 M36 125 L28 125 M30 105 L30 125" /><path d="M364 105 L372 105 M364 125 L372 125 M370 105 L370 125" />
      </g>
      <g fill="none" stroke={dash} strokeWidth="0.9" strokeDasharray="4 5">
        <line x1="170" y1="15" x2="170" y2="215" /><line x1="230" y1="15" x2="230" y2="215" />
        <line x1="36" y1="30" x2="364" y2="30" /><line x1="36" y1="200" x2="364" y2="200" />
      </g>
      <rect x="310" y="213" width="22" height="4" fill={ground} />
      <g fill="none" stroke={door} strokeWidth="1.6">
        <path d="M310 215 A22 22 0 0 1 332 193" strokeDasharray="3 3" /><line x1="332" y1="215" x2="332" y2="193" />
      </g>
    </svg>
  );
}

/** Affiche A4 : 794 × 1123 unités, rendue à l'échelle `s` (2 = environ 190 dpi, assez pour l'impression bureau). */
export function Poster({ company, invite, qr, s }: { company: string; invite: string; qr: string; s: number }) {
  const u = (n: number) => n * s;
  const line = (lead: string, rest: string) => (
    <div style={{ display: "flex", fontSize: u(16), lineHeight: 1.4 }}>
      <span style={{ color: PITCH, fontWeight: 500, flexShrink: 0 }}>{`${lead}\u00a0·\u00a0`}</span><span style={{ flex: 1, minWidth: 0 }}>{rest}</span>
    </div>
  );
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: `${u(64)}px ${u(72)}px ${u(56)}px`, background: PAPER, color: INK, fontFamily: sans }}>
      <div style={{ display: "flex", alignItems: "center", gap: u(16) }}>
        <Door color={INK} width={u(54)} />
        <span style={{ fontFamily: serif, fontSize: u(26) }}>The Side Club</span>
        <span style={{ marginLeft: "auto", fontSize: u(14), color: GREY }}>{`Réservé aux salariés de ${company}`}</span>
      </div>
      <div style={{ display: "flex", marginTop: u(40), background: STONE, padding: `${u(28)}px ${u(32)}px` }}>
        <Pitch line={INK} dash={INK} door={PITCH} ground={STONE} width={u(586)} height={u(280)} />
      </div>
      <div style={{ marginTop: u(44), fontFamily: serif, fontStyle: "italic", fontWeight: 300, fontSize: u(96), lineHeight: 1, letterSpacing: "-0.02em" }}>Vous êtes invité.</div>
      <div style={{ marginTop: u(24), fontFamily: serif, fontSize: u(24), lineHeight: 1.4, maxWidth: u(640) }}>
        {`${company} vous ouvre les portes de The Side Club : quand une belle place se libère avant un grand match, nos membres le savent les premiers.`}
      </div>
      <div style={{ marginTop: "auto", display: "flex", gap: u(40), alignItems: "flex-end", borderTop: `${u(1)}px solid ${INK}`, paddingTop: u(28) }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: u(14) }}>
          {line("Des places officielles", "tribunes, loges et salons, billets à votre nom")}
          {line("Une alerte par SMS", "seulement pour les sports et les villes que vous choisissez")}
          {line("Une adhésion gratuite", "offerte par votre entreprise")}
          <div style={{ display: "flex", flexDirection: "column", marginTop: u(10), fontSize: u(18), fontWeight: 500 }}>
            <span>Rejoindre le club :</span><span>{invite.replace(/^https?:\/\//, "")}</span>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendu satori, pas une page */}
        <img src={qr} width={u(150)} height={u(150)} alt="" />
      </div>
      <div style={{ marginTop: u(16), fontSize: u(13), color: GREY }}>Places officielles, en partenariat avec un revendeur agréé · theside.club</div>
    </div>
  );
}

/** Bannière intranet : 1200 × 360. */
export function Banner({ company }: { company: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", gap: 56, alignItems: "center", padding: "44px 56px", background: NIGHT, color: PAPER, fontFamily: sans }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Door color={PAPER} width={36} />
          <span style={{ fontFamily: serif, fontSize: 20 }}>The Side Club</span>
        </div>
        <div style={{ marginTop: 20, fontFamily: serif, fontStyle: "italic", fontWeight: 300, fontSize: 64, lineHeight: 1, letterSpacing: "-0.02em" }}>Vous êtes invité.</div>
        <div style={{ marginTop: 12, fontSize: 19, lineHeight: 1.45, color: RULE, maxWidth: 560 }}>
          {`Les meilleures places des grands matchs, au dernier moment. Adhésion gratuite, réservée aux salariés de ${company}.`}
        </div>
        <div style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", height: 48, padding: "0 28px", background: PAPER, color: NIGHT, borderRadius: 2, fontSize: 17, fontWeight: 500 }}>Rejoindre le club</div>
          <span style={{ fontSize: 13, color: RULE }}>Places officielles, en partenariat avec un revendeur agréé</span>
        </div>
      </div>
      <Pitch line={PAPER} dash={RULE} door={PITCH_LIGHT} ground={NIGHT} width={440} height={253} />
    </div>
  );
}
