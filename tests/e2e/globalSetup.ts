import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

export default async function globalSetup() {
  dotenv.config({ path: path.resolve(process.cwd(), ".env") });

  const url = process.env.EXT_SUPABASE_URL;
  const serviceKey = process.env.EXT_SUPABASE_SERVICE_ROLE_KEY;
  const userAEmail = process.env.E2E_USER_A_EMAIL;

  if (!url || !serviceKey || !userAEmail) return;

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Reset User A's usage so the generation tests always have quota available.
  const { data: profile, error } = await admin
    .from("profiles")
    .select("id")
    .eq("email", userAEmail)
    .maybeSingle();

  if (error) {
    console.warn("[globalSetup] Could not look up User A profile:", error.message);
    return;
  }

  if (profile?.id) {
    await admin
      .from("profiles")
      .update({ docs_used_this_month: 0 })
      .eq("id", profile.id);
    console.log(`[globalSetup] Reset docs_used_this_month → 0 for ${userAEmail}`);
  }
}
