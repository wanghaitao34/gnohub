/**
 * The session lives in two httpOnly cookies: a short-lived access token and the
 * refresh token used to renew it. Page code never reads them directly.
 */
export const accessCookie = "gh-at";
export const refreshCookie = "gh-rt";

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

/** Minimal cookie store shared by next/headers cookies() and NextRequest/NextResponse cookies. */
export interface CookieJar {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: Record<string, unknown>): unknown;
  delete(name: string): unknown;
}

/** Incoming request cookies (in the proxy) take a name and value only. */
export interface RequestCookieJar {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string): unknown;
  delete(name: string): unknown;
}

const options = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/** Sign-in lasts until the refresh token is revoked or unused for this long. */
const refreshMaxAge = 60 * 60 * 24 * 30;

export function readSession(jar: Pick<CookieJar, "get">): Partial<SessionTokens> {
  return { accessToken: jar.get(accessCookie)?.value, refreshToken: jar.get(refreshCookie)?.value };
}

export function writeSession(jar: CookieJar, tokens: SessionTokens) {
  jar.set(accessCookie, tokens.accessToken, { ...options, maxAge: refreshMaxAge });
  jar.set(refreshCookie, tokens.refreshToken, { ...options, maxAge: refreshMaxAge });
}

/** Make renewed tokens visible to the render of the current request. */
export function writeRequestSession(jar: RequestCookieJar, tokens: SessionTokens | null) {
  if (tokens) {
    jar.set(accessCookie, tokens.accessToken);
    jar.set(refreshCookie, tokens.refreshToken);
  } else {
    jar.delete(accessCookie);
    jar.delete(refreshCookie);
  }
}

export function clearSession(jar: Pick<CookieJar, "delete">) {
  jar.delete(accessCookie);
  jar.delete(refreshCookie);
}

/** Seconds since the epoch at which a JWT expires, read without verifying it. */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

/** True when the access token is missing, unreadable or expires within the margin. */
export function needsRefresh(accessToken: string | undefined, nowSeconds: number, marginSeconds = 60): boolean {
  if (!accessToken) return true;
  const exp = tokenExpiry(accessToken);
  return exp === null || exp - marginSeconds <= nowSeconds;
}
