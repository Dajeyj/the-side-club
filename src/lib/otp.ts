import { createHash, randomInt } from "crypto";
import { db, must } from "./db";
import { sendSms, SMS_MOCK } from "./notify";

const hash = (phone: string, code: string) =>
  createHash("sha256").update(`${phone}:${code}:${process.env.SESSION_SECRET}`).digest("hex");

/** Envoie un code à 6 chiffres. Renvoie le code seulement en démo (SMS simulés, hors production). */
export async function requestOtp(phone: string): Promise<{ error?: string; devCode?: string }> {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await db.from("otp_codes").select("id", { count: "exact", head: true }).eq("phone", phone).gte("created_at", since);
  if ((count ?? 0) >= 3) return { error: "Trop de codes demandés. Réessayez dans 15 minutes." };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  must(await db.from("otp_codes").insert({ phone, code_hash: hash(phone, code), expires_at: new Date(Date.now() + 10 * 60_000).toISOString() }));
  await sendSms([{ phone, kind: "otp", body: `The Side Club : votre code est ${code}. Il expire dans 10 minutes.` }]);
  return SMS_MOCK && process.env.NODE_ENV !== "production" ? { devCode: code } : {};
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const { data: row } = await db.from("otp_codes").select("*").eq("phone", phone).is("used_at", null)
    .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row || row.attempts >= 5) return false;
  if (row.code_hash !== hash(phone, code.trim())) {
    await db.from("otp_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    return false;
  }
  await db.from("otp_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);
  return true;
}
