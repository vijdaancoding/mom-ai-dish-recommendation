export const SESSION_COOKIE = "mdr_session";

/**
 * Derive the cookie value from the passcode. Web Crypto rather than
 * node:crypto so the same helper works in middleware (edge runtime) and in
 * route handlers (node runtime).
 *
 * This is not password storage — it's a shared family passcode behind an
 * unguessable URL. The hash just keeps the raw passcode out of the cookie jar.
 */
export async function sessionToken(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`mom-dish-recommender:${passcode}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Constant-time-ish comparison. Both strings are fixed-length hex digests. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
