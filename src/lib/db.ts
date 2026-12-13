import { createClient } from "@supabase/supabase-js";

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("SUPABASE_URL et SUPABASE_SECRET_KEY doivent être définis dans .env.local");
}

// Clé secrète : ce module ne doit être importé que côté serveur (RLS bloque tout accès anonyme).
export const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

/** Lève une erreur lisible si Supabase renvoie une erreur, sinon renvoie les données. */
export function must<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return res.data as NonNullable<T>;
}

export type Member = {
  id: string; channel_id: string | null; phone: string; email: string | null;
  first_name: string; last_name: string; status: "active" | "unsubscribed";
  sports: string[]; cities: string[]; event_ids: string[];
  partner_consent_at: string | null; sms_consent_at: string | null; deleted_at: string | null; created_at: string;
};
