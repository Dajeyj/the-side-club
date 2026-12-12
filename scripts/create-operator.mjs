// Crée ou réinitialise un compte opérateur.
// Usage : node --env-file=.env.local scripts/create-operator.mjs email@agence.fr "mot de passe"
import { randomBytes, scryptSync } from "crypto";
import { createClient } from "@supabase/supabase-js";

const [email, password] = process.argv.slice(2);
if (!email || !password || password.length < 10) {
  console.error("Usage : create-operator.mjs <email> <mot de passe de 10 caractères minimum>");
  process.exit(1);
}
const salt = randomBytes(16).toString("hex");
const password_hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { error } = await db.from("operators").upsert({ email: email.toLowerCase(), password_hash }, { onConflict: "email" });
if (error) { console.error(error.message); process.exit(1); }
console.log(`Opérateur ${email} prêt.`);
