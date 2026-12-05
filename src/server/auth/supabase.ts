import "server-only";
import { AuthClient, isAuthApiError, type User } from "@supabase/auth-js";
import { AuthError, type AuthUser } from "@/core/providers/auth";
import type { SessionTokens } from "./cookies";

/**
 * Supabase Auth (GoTrue) over its HTTP API. Sessions are kept by our own cookies
 * (see cookies.ts), so the client never persists or refreshes anything itself.
 *
 * Environment:
 * - SUPABASE_URL: project URL; the auth API is SUPABASE_URL/auth/v1.
 * - SUPABASE_AUTH_URL: optional override, e.g. a standalone GoTrue in local development and CI.
 * - SUPABASE_PUBLISHABLE_KEY: public key for sign-in calls.
 * - SUPABASE_SECRET_KEY: server-only key for admin calls (account deletion). Never expose it.
 */
function authUrl() {
  const explicit = process.env.SUPABASE_AUTH_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const base = process.env.SUPABASE_URL;
  if (!base) throw new Error("SUPABASE_URL is not set");
  return `${base.replace(/\/$/, "")}/auth/v1`;
}

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function client(key: string) {
  // Legacy keys are JWTs and also go in Authorization; new sb_ keys go in apikey only.
  const headers: Record<string, string> = { apikey: key };
  if (key.split(".").length === 3) headers.Authorization = `Bearer ${key}`;
  return new AuthClient({
    url: authUrl(),
    headers,
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  });
}

const publicClient = () => client(requireEnv("SUPABASE_PUBLISHABLE_KEY"));
const adminClient = () => client(requireEnv("SUPABASE_SECRET_KEY"));

function toAuthUser(user: User): AuthUser {
  return { id: user.id, email: user.email ?? null, phone: user.phone || null };
}

function translateError(error: unknown): never {
  if (isAuthApiError(error)) {
    if (error.status === 429) throw new AuthError("rate-limited", error.message);
    if (error.code === "otp_expired" || error.code === "otp_disabled" || error.status === 403) {
      throw new AuthError("invalid-code", error.message);
    }
    if (error.status >= 500) throw new AuthError("unavailable", error.message);
  }
  throw error;
}

export async function sendEmailCode(email: string) {
  const { error } = await publicClient().signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) translateError(error);
}

export async function verifyEmailCode(email: string, code: string): Promise<{ user: AuthUser; tokens: SessionTokens }> {
  const { data, error } = await publicClient().verifyOtp({ email, token: code, type: "email" });
  if (error) translateError(error);
  if (!data.user || !data.session) throw new AuthError("invalid-code");
  return {
    user: toAuthUser(data.user),
    tokens: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token },
  };
}

/** Verify an access token with the auth server. Null when it is invalid, expired or revoked. */
export async function userFromAccessToken(accessToken: string): Promise<AuthUser | null> {
  const { data, error } = await publicClient().getUser(accessToken);
  if (error || !data.user) return null;
  return toAuthUser(data.user);
}

/** Exchange a refresh token for new tokens. Null when the session has ended. */
export async function refreshTokens(refreshToken: string): Promise<SessionTokens | null> {
  const { data, error } = await publicClient().refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) return null;
  return { accessToken: data.session.access_token, refreshToken: data.session.refresh_token };
}

/** End the session on the auth server too, so a copied refresh token stops working. */
export async function revokeSession(accessToken: string) {
  await publicClient().admin.signOut(accessToken, "local");
}

export async function deleteIdentity(userId: string) {
  const { error } = await adminClient().admin.deleteUser(userId);
  if (error && error.status !== 404) throw error;
}
