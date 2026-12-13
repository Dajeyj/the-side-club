import { db, must } from "@/lib/db";

// Textes exacts présentés au membre ; ils sont recopiés dans chaque preuve de consentement.
export const CONSENT_TEXT = "J'accepte de recevoir par SMS les ventes réservées aux membres de The Side Club. Désinscription à tout moment (STOP).";
export const PARTNER_CONSENT_TEXT = "J'accepte de recevoir aussi, par SMS ou e-mail, les offres des partenaires officiels de The Side Club. Retrait à tout moment depuis mon compte.";

/** Enregistre un changement de consentement (accord ou retrait) avec sa date et le texte concerné. */
export async function logConsent(memberId: string, kind: "alerts" | "partners", granted: boolean, source: "membre" | "operateur" = "membre") {
  must(await db.from("consents").insert({ member_id: memberId, kind, granted, text: kind === "alerts" ? CONSENT_TEXT : PARTNER_CONSENT_TEXT, source }));
}
