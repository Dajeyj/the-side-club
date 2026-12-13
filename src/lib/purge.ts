import { db, must } from "@/lib/db";
import { anonymizeMember } from "@/lib/members";

/** F23 : supprime (anonymise) les membres inactifs au-delà de la durée de conservation réglée ; 0 mois = jamais. */
export async function runPurge(limit = 500) {
  const { retention_months } = must(await db.from("settings").select("retention_months").single());
  if (!retention_months) return { months: 0, purged: 0 };
  const ids = (must(await db.rpc("purge_candidates", { p_months: retention_months })) as { id: string }[]).slice(0, limit).map((r) => r.id);
  for (const id of ids) await anonymizeMember(id);
  return { months: retention_months, purged: ids.length };
}

/** Combien seraient supprimés au prochain passage (affiché dans Règles, sans rien supprimer). */
export async function purgePreview(months: number) {
  if (!months) return 0;
  return (must(await db.rpc("purge_candidates", { p_months: months })) as unknown[]).length;
}
