import { redirect } from "next/navigation";
import { getMember } from "@/lib/session";
import { memberData } from "@/lib/members";

/** F17 : le membre télécharge toutes ses données, en un fichier lisible. */
export async function GET() {
  const m = await getMember();
  if (!m) redirect("/connexion?next=/compte");
  return new Response(JSON.stringify(await memberData(m.id), null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="the-side-club-mes-donnees.json"', "cache-control": "no-store" },
  });
}
