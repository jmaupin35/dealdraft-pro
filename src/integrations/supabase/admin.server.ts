import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import process from "node:process";

let admin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (admin) return admin;
  const url = process.env.EXT_SUPABASE_URL;
  const serviceKey = process.env.EXT_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing EXT_SUPABASE_URL / EXT_SUPABASE_SERVICE_ROLE_KEY.");
  }
  admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export function getSupabaseAsUser(accessToken: string): SupabaseClient {
  const url = process.env.EXT_SUPABASE_URL;
  const anonKey = process.env.EXT_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Missing EXT_SUPABASE_URL / EXT_SUPABASE_ANON_KEY.");
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
