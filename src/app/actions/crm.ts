"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, must } from "@/lib/db";
import { requireClubTeam, requireOperator } from "@/lib/session";
import { parseFilters } from "@/lib/crm";
import { logConsent } from "@/lib/consents";
import { anonymizeMember } from "@/lib/members";

type Res = { error?: string; ok?: string };

/** F18 : enregistre le filtre courant comme segment réutilisable. */
export async function saveSegment(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const name = String(f.get("name") ?? "").trim();
  const filters = parseFilters(Object.fromEntries(new URLSearchParams(String(f.get("query") ?? ""))));
  if (!name) return { error: "Donnez un nom au segment." };
  if (!Object.keys(filters).length) return { error: "Choisissez au moins un filtre avant d'enregistrer." };
  const seg = must(await db.from("segments").insert({ name, filters }).select("id").single());
  redirect(`/admin/membres?segment=${seg.id}`);
}

export async function deleteSegment(f: FormData) {
  await requireOperator();
  must(await db.from("segments").delete().eq("id", String(f.get("id") ?? "")));
  refresh();
}

/** Désinscription des alertes à la demande du membre (par téléphone, e-mail…) ; tracée comme faite par l'équipe. */
export async function unsubscribeMember(f: FormData) {
  await requireClubTeam();
  const id = String(f.get("id") ?? "");
  must(await db.from("members").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("id", id));
  await logConsent(id, "alerts", false, "operateur");
  refresh();
}

/** Suppression du compte à la demande du membre, après confirmation explicite de l'équipe. */
export async function deleteMember(_: Res, f: FormData): Promise<Res> {
  await requireClubTeam();
  if (f.get("confirm") !== "on") return { error: "Cochez la case pour confirmer : la suppression ne peut pas être annulée." };
  await anonymizeMember(String(f.get("id") ?? ""));
  redirect("/admin/membres");
}
