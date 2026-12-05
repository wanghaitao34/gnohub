/** Identity of a signed-in user as the business logic sees it, independent of the auth vendor. */
export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
}

export type AuthErrorCode = "rate-limited" | "invalid-code" | "unavailable";

/** Failures callers can explain to the user. Anything else is a bug and is thrown as is. */
export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "AuthError";
  }
}

export interface AuthProvider {
  /** Send a one-time sign-in code to an email address (or phone number where the region supports it). */
  sendSignInCode(destination: { email: string } | { phone: string }): Promise<void>;
  /** Verify a one-time code and start a session. */
  verifySignInCode(
    destination: { email: string } | { phone: string },
    code: string,
  ): Promise<AuthUser>;
  /** The user of the current request, read and verified on the server. */
  getCurrentUser(): Promise<AuthUser | null>;
  signOut(): Promise<void>;
  /** Permanently remove the identity record (account deletion). */
  deleteUser(userId: string): Promise<void>;
}
