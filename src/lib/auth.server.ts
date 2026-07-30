import { getRequestHeader } from "@tanstack/react-start/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseAsUser } from "@/integrations/supabase/admin.server";

export class AuthError extends Error {
  code: "unauthorized" | "forbidden";

  constructor(message: string, code: "unauthorized" | "forbidden" = "unauthorized") {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

export function extractBearerToken(): string | null {
  const authHeader = getRequestHeader("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

/** Resolve user from JWT using explicit getUser(jwt) — avoids implicit-session false negatives. */
export async function resolveUserFromToken(token: string): Promise<User> {
  const userClient = getSupabaseAsUser(token);
  const { data, error } = await userClient.auth.getUser(token);
  if (error) {
    const msg = error.message || "Auth validation failed";
    if (error.status === 403 || msg.toLowerCase().includes("jwt")) {
      throw new AuthError(`Unauthorized: invalid or expired token (${msg})`, "unauthorized");
    }
    throw new AuthError(`Unauthorized: ${msg}`, "unauthorized");
  }
  if (!data.user) {
    throw new AuthError("Unauthorized: bearer token did not resolve to a user", "unauthorized");
  }
  return data.user;
}

export async function requireAuth(): Promise<{
  user: User;
  token: string;
  userClient: SupabaseClient;
}> {
  const token = extractBearerToken();
  if (!token) {
    throw new AuthError("Unauthorized: missing Authorization Bearer token", "unauthorized");
  }
  const user = await resolveUserFromToken(token);
  return { user, token, userClient: getSupabaseAsUser(token) };
}

export async function optionalAuth(): Promise<{
  user: User;
  token: string;
  userClient: SupabaseClient;
} | null> {
  const token = extractBearerToken();
  if (!token) return null;
  try {
    const user = await resolveUserFromToken(token);
    return { user, token, userClient: getSupabaseAsUser(token) };
  } catch {
    return null;
  }
}

export function mapDbError(error: { message: string; code?: string }, action: string): never {
  if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
    throw new AuthError(`Forbidden: ${action} denied by row-level security`, "forbidden");
  }
  throw new Error(`${action} failed: ${error.message}`);
}
