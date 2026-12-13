import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";
import { db, type Member } from "./db";

type Kind = "member" | "operator" | "signup";
const COOKIE: Record<Kind, string> = { member: "sc_m", operator: "sc_o", signup: "sc_s" };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant (32 caractères minimum)");
  return s;
}
const sign = (p: string) => createHmac("sha256", secret()).update(p).digest("base64url");

/** Cookie signé (HMAC) : contenu lisible mais infalsifiable. */
export async function setSigned(kind: Kind, data: object, maxAgeSeconds: number) {
  const payload = Buffer.from(JSON.stringify({ ...data, k: kind, exp: Date.now() + maxAgeSeconds * 1000 })).toString("base64url");
  (await cookies()).set(COOKIE[kind], `${payload}.${sign(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: maxAgeSeconds,
  });
}

export async function readSigned<T>(kind: Kind): Promise<T | null> {
  const raw = (await cookies()).get(COOKIE[kind])?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  const expected = Buffer.from(sign(payload ?? ""));
  if (!sig || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), expected)) return null;
  const data = JSON.parse(Buffer.from(payload, "base64url").toString());
  return data.k === kind && data.exp > Date.now() ? data : null;
}

export async function clearSigned(kind: Kind) {
  (await cookies()).delete(COOKIE[kind]);
}

export async function getMember(): Promise<Member | null> {
  const s = await readSigned<{ id: string }>("member");
  if (!s) return null;
  const { data } = await db.from("members").select("*").eq("id", s.id).maybeSingle();
  return data;
}

export async function requireMember(next?: string): Promise<Member> {
  const m = await getMember();
  if (!m) redirect(next ? `/connexion?next=${encodeURIComponent(next)}` : "/connexion");
  return m;
}

export type Operator = { id: string; email: string; role: "club" | "agence" };

export async function requireOperator(): Promise<Operator> {
  const s = await readSigned<{ id: string }>("operator");
  const { data } = s ? await db.from("operators").select("id, email, role").eq("id", s.id).maybeSingle() : { data: null };
  if (!data) redirect("/admin/connexion");
  return data as Operator;
}

/** Données nominatives des membres : réservées à l'équipe du club, jamais à l'agence partenaire (spec, F18). */
export async function requireClubTeam(): Promise<Operator> {
  const op = await requireOperator();
  if (op.role !== "club") redirect("/admin/membres");
  return op;
}
