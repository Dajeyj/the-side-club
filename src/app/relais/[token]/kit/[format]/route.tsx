import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { Banner, kitFonts, Poster, qrDataUri } from "@/lib/kit";

const SCALE = 2;
const FORMATS = {
  affiche: { width: 794 * SCALE, height: 1123 * SCALE, file: "affiche-a4" },
  banniere: { width: 1200, height: 360, file: "banniere-intranet" },
} as const;

export async function GET(_req: Request, { params }: RouteContext<"/relais/[token]/kit/[format]">) {
  const { token, format } = await params;
  const spec = FORMATS[format as keyof typeof FORMATS];
  if (!spec) return new Response("Introuvable", { status: 404 });
  const { data: c } = await db.from("channels").select("name, invite_code").eq("relay_token", token).maybeSingle();
  if (!c) return new Response("Introuvable", { status: 404 });

  const invite = `${process.env.APP_URL ?? "http://localhost:3000"}/rejoindre/${c.invite_code}`;
  const element = format === "affiche"
    ? <Poster company={c.name} invite={invite} qr={await qrDataUri(invite)} s={SCALE} />
    : <Banner company={c.name} />;
  const slug = c.name.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return new ImageResponse(element, {
    width: spec.width, height: spec.height, fonts: await kitFonts(),
    headers: { "Content-Disposition": `attachment; filename="the-side-club-${spec.file}-${slug}.png"`, "Cache-Control": "private, no-store" },
  });
}
