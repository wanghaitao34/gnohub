import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { AuthUser } from "@/core/providers/auth";
import { clearSession, readSession, writeSession } from "./cookies";
import * as supabase from "./supabase";

/**
 * Session handling for the current request. Only Supabase Auth is implemented
 * (gnohub.com); the mainland region will plug its own provider in here.
 */

/** The signed-in user, verified with the auth server once per request. */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const { accessToken } = readSession(await cookies());
  if (!accessToken) return null;
  return supabase.userFromAccessToken(accessToken);
});

export const sendSignInCode = supabase.sendEmailCode;

/** Verify the code and start a session. Call from a Server Function only. */
export async function verifySignInCode(email: string, code: string): Promise<AuthUser> {
  const { user, tokens } = await supabase.verifyEmailCode(email, code);
  writeSession(await cookies(), tokens);
  return user;
}

/** End the session here and on the auth server. Call from a Server Function only. */
export async function signOut() {
  const jar = await cookies();
  const { accessToken } = readSession(jar);
  clearSession(jar);
  if (accessToken) await supabase.revokeSession(accessToken).catch(() => undefined);
}

export const auth = { deleteUser: supabase.deleteIdentity };
