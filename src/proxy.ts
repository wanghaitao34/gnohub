import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { clearSession, needsRefresh, readSession, writeRequestSession, writeSession } from "./server/auth/cookies";
import { refreshTokens } from "./server/auth/supabase";

const intl = createMiddleware(routing);

/**
 * Renew an expiring session before the page renders: pages can read cookies but
 * not write them. The new tokens go on the incoming request (for this render)
 * and on the response (for the browser).
 */
async function renewSession(request: NextRequest) {
  const { accessToken, refreshToken } = readSession(request.cookies);
  if (!refreshToken || !needsRefresh(accessToken, Date.now() / 1000)) return () => {};
  const tokens = await refreshTokens(refreshToken).catch(() => null);
  writeRequestSession(request.cookies, tokens);
  if (tokens) return (response: NextResponse) => writeSession(response.cookies, tokens);
  return (response: NextResponse) => clearSession(response.cookies);
}

export default async function proxy(request: NextRequest) {
  const apply = await renewSession(request);
  const response = intl(request);
  apply(response);
  return response;
}

export const config = {
  // Everything except API routes, Next.js internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
