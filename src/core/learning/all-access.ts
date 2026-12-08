/**
 * An all-access list: email addresses (for example test accounts) that may
 * watch every course, including courses added later, without buying them.
 * Sign-in proves the address with a one-time code, so the address is trusted.
 */
export function parseEmailList(value: string | undefined): ReadonlySet<string> {
  return new Set(
    (value ?? "")
      .split(/[\s,;]+/)
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.includes("@")),
  );
}

export function hasAllAccess(email: string | null | undefined, list: ReadonlySet<string>): boolean {
  return !!email && list.has(email.trim().toLowerCase());
}
