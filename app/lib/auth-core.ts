export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function hashEmail(email: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalizeEmail(email)),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function emailIsAllowed(email: string, allowlist: string): boolean {
  const normalized = normalizeEmail(email);
  return allowlist
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean)
    .includes(normalized);
}
