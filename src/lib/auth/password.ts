import params from "@/lib/auth/password-params.json";
import { PASSWORD_PEPPER } from "@/lib/env";

/**
 * Password hashing with WebCrypto PBKDF2-HMAC-SHA256.
 *
 * Cost is set to 100,000 iterations — the highest value Cloudflare Workers'
 * native Web Crypto supports on the Free plan (the runtime caps PBKDF2 at
 * 100,000 iterations). A server-side pepper (PASSWORD_PEPPER, a Worker secret)
 * is mixed into the password before derivation, so a database leak alone cannot
 * be brute-forced offline without the pepper. A unique 16-byte random per-user
 * salt is still used, and the derived key is 32 bytes.
 *
 * The iteration count is stored per user, so a successful sign-in with an
 * older (stronger) hash is never downgraded and weaker legacy hashes are
 * transparently upgraded (see needsRehash).
 *
 * Works unchanged in Node and in Cloudflare Workers.
 */

export const PASSWORD_ITERATIONS = params.iterations;
export const PASSWORD_SALT_BYTES = params.saltBytes;
export const PASSWORD_KEY_BYTES = params.keyBytes;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 200;

export interface PasswordRecord {
  hash: string;
  salt: string;
  iterations: number;
}

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Combines the password with the server-side pepper. The pepper is never
 * stored in the database; it lives only in the Worker secret (and in local
 * .env.local for development). A null byte separates the two so neither can
 * masquerade as part of the other.
 */
function materialize(password: string): Uint8Array {
  const pepper = PASSWORD_PEPPER;
  if (!pepper && process.env.NODE_ENV === "production") {
    throw new Error("PASSWORD_PEPPER is not configured");
  }
  const combined =
    pepper.length > 0 ? `${password}\u0000${pepper}` : password;
  return encoder.encode(combined);
}

async function derive(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    materialize(password) as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations,
    },
    key,
    PASSWORD_KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/** Compares two byte strings without an early exit. */
function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

export async function hashPassword(
  password: string,
  iterations = PASSWORD_ITERATIONS,
): Promise<PasswordRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(PASSWORD_SALT_BYTES));
  const hash = await derive(password, salt, iterations);
  return {
    hash: toBase64(hash),
    salt: toBase64(salt),
    iterations,
  };
}

export async function verifyPassword(
  password: string,
  record: PasswordRecord,
): Promise<boolean> {
  try {
    const candidate = await derive(
      password,
      fromBase64(record.salt),
      record.iterations,
    );
    return equalBytes(candidate, fromBase64(record.hash));
  } catch {
    return false;
  }
}

/**
 * True when a stored hash was created with weaker parameters than the app now
 * uses. Only upgrades (never downgrades): a hash created with more iterations
 * than the current default is left alone. The sign-in route rehashes with the
 * current cost after a valid password check, so accounts migrate without a
 * password reset.
 */
export function needsRehash(record: PasswordRecord): boolean {
  return record.iterations < PASSWORD_ITERATIONS;
}

/** Loose strength gate shared by registration and password changes. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  if (password.length > MAX_PASSWORD_LENGTH) return "That password is too long.";
  return null;
}
