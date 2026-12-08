/**
 * An email list (all-access, admins): exact addresses, or whole domains written
 * as "@example.com". Sign-in proves the address with a one-time code, so the
 * address is trusted; a domain entry trusts everyone who can receive mail there.
 */
export function parseEmailList(value: string | undefined): ReadonlySet<string> {
  return new Set(
    (value ?? "")
      .split(/[\s,;]+/)
      .map((email) => email.trim().toLowerCase())
      .filter((email) => /^[^@\s]*@[^@\s]+\.[^@\s]+$/.test(email)),
  );
}

export function hasAllAccess(email: string | null | undefined, list: ReadonlySet<string>): boolean {
  if (!email) return false;
  const address = email.trim().toLowerCase();
  const at = address.lastIndexOf("@");
  if (at <= 0) return false;
  return list.has(address) || list.has(address.slice(at));
}
