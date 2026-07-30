import type { SupabaseClient } from "@supabase/supabase-js";

export const FREE_GENERATION_LIMIT = 3;
const RESET_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000;

type ProfileUsage = {
  plan: string;
  docs_used_this_month: number;
  usage_reset_date: string;
};

export function daysUntilReset(resetAt: Date, now = new Date()) {
  const ms = resetAt.getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

/** Apply 30-day rolling reset; returns current used count after any reset. */
export async function resolveUsageCount(
  admin: SupabaseClient,
  userId: string,
  profile: ProfileUsage,
): Promise<{ used: number; resetAt: Date; plan: "free" | "pro" }> {
  const plan = (profile.plan === "pro" ? "pro" : "free") as "free" | "pro";
  let used = profile.docs_used_this_month ?? 0;
  let resetAt = new Date(profile.usage_reset_date);
  const now = new Date();

  if (Number.isNaN(resetAt.getTime())) {
    resetAt = new Date(now.getTime() + RESET_INTERVAL_MS);
  }

  while (now.getTime() >= resetAt.getTime()) {
    used = 0;
    resetAt = new Date(resetAt.getTime() + RESET_INTERVAL_MS);
    await admin
      .from("profiles")
      .update({
        docs_used_this_month: 0,
        usage_reset_date: resetAt.toISOString(),
      })
      .eq("id", userId);
  }

  return { used, resetAt, plan };
}

export async function incrementUsageCount(admin: SupabaseClient, userId: string) {
  const { data: cur } = await admin
    .from("profiles")
    .select("docs_used_this_month")
    .eq("id", userId)
    .single();
  await admin
    .from("profiles")
    .update({ docs_used_this_month: (cur?.docs_used_this_month ?? 0) + 1 })
    .eq("id", userId);
}
