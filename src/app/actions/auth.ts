"use server";

import { redirect } from "next/navigation";
import { db, must } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { requestOtp, verifyOtp } from "@/lib/otp";
import { clearSigned, readSigned, setSigned } from "@/lib/session";
import { verifyPassword } from "@/lib/password";

export type OtpState = { step: "phone" | "code"; phone?: string; error?: string; devCode?: string; next?: string };

import { CONSENT_TEXT, PARTNER_CONSENT_TEXT } from "@/lib/consents";

/** Étape 1 de la connexion : envoi du code à un membre existant. */
export async function loginSendCode(_: OtpState, f: FormData): Promise<OtpState> {
  const next = String(f.get("next") || "/ventes");
  const phone = normalizePhone(String(f.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "Numéro de mobile invalide.", next };
  const { data: m } = await db.from("members").select("id").eq("phone", phone).maybeSingle();
  if (!m) return { step: "phone", error: "Ce numéro n'est pas membre. Le club est accessible sur invitation.", next };
  const r = await requestOtp(phone);
  return r.error ? { step: "phone", error: r.error, next } : { step: "code", phone, devCode: r.devCode, next };
}

/** Étape 1 de l'inscription : contrôle du lien d'invitation et du consentement, puis envoi du code. */
export async function joinSendCode(_: OtpState, f: FormData): Promise<OtpState> {
  const invite = String(f.get("invite") ?? "");
  const firstName = String(f.get("first_name") ?? "").trim();
  const lastName = String(f.get("last_name") ?? "").trim();
  const email = String(f.get("email") ?? "").trim();
  const phone = normalizePhone(String(f.get("phone") ?? ""));
  const { data: channel } = await db.from("channels").select("id").eq("invite_code", invite).maybeSingle();
  if (!channel) return { step: "phone", error: "Lien d'invitation invalide." };
  if (!firstName || !lastName) return { step: "phone", error: "Prénom et nom sont requis." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { step: "phone", error: "E-mail invalide." };
  if (!phone) return { step: "phone", error: "Numéro de mobile invalide (06 ou 07, ou format international)." };
  if (f.get("consent") !== "on") return { step: "phone", error: "Le consentement aux alertes SMS est nécessaire : c'est le cœur du club." };

  // Les données d'inscription attendent la validation du code dans un cookie signé (30 min).
  await setSigned("signup", { channel_id: channel.id, phone, first_name: firstName, last_name: lastName, email: email || null, partners: f.get("partners") === "on" }, 1800);
  const r = await requestOtp(phone);
  return r.error ? { step: "phone", error: r.error } : { step: "code", phone, devCode: r.devCode, next: "/preferences?bienvenue=1" };
}

/** Étape 2 commune : vérifie le code, crée le membre si c'est une inscription, ouvre la session. */
export async function verifyCode(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  const phone = normalizePhone(String(f.get("phone") ?? ""));
  if (!phone || !(await verifyOtp(phone, String(f.get("code") ?? "")))) return { error: "Code incorrect ou expiré." };

  let { data: member } = await db.from("members").select("id").eq("phone", phone).maybeSingle();
  if (!member) {
    const s = await readSigned<{ channel_id: string; phone: string; first_name: string; last_name: string; email: string | null; partners?: boolean }>("signup");
    if (!s || s.phone !== phone) return { error: "Inscription expirée, recommencez." };
    const now = new Date().toISOString();
    member = must(await db.from("members").insert({
      channel_id: s.channel_id, phone, first_name: s.first_name, last_name: s.last_name, email: s.email,
      sms_consent_at: now, sms_consent_text: CONSENT_TEXT, partner_consent_at: s.partners ? now : null,
    }).select("id").single());
    // F16 : preuve horodatée de chaque consentement, avec le texte exact accepté.
    must(await db.from("consents").insert([
      { member_id: member!.id, kind: "alerts", granted: true, text: CONSENT_TEXT, source: "inscription" },
      ...(s.partners ? [{ member_id: member!.id, kind: "partners", granted: true, text: PARTNER_CONSENT_TEXT, source: "inscription" }] : []),
    ]));
    await clearSigned("signup");
  }
  await setSigned("member", { id: member!.id }, 60 * 60 * 24 * 30);
  const next = String(f.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/ventes");
}

export async function logout() {
  await clearSigned("member");
  redirect("/");
}

export async function operatorLogin(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  // 5 échecs par adresse sur 15 minutes, puis blocage : rend les essais de mots de passe en série inutiles.
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await db.from("operator_login_failures").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
  if ((count ?? 0) >= 5) return { error: "Trop de tentatives. Réessayez dans 15 minutes." };

  const { data: op } = await db.from("operators").select("id, password_hash").eq("email", email).maybeSingle();
  if (!op || !(await verifyPassword(String(f.get("password") ?? ""), op.password_hash))) {
    await db.from("operator_login_failures").insert({ email });
    return { error: "Identifiants incorrects." };
  }
  await db.from("operator_login_failures").delete().eq("email", email);
  await setSigned("operator", { id: op.id }, 60 * 60 * 12);
  redirect("/admin");
}

export async function operatorLogout() {
  await clearSigned("operator");
  redirect("/admin/connexion");
}
