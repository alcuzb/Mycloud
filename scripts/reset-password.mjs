#!/usr/bin/env node
/**
 * Reset a MY CLOUD password directly against Cloudflare D1.
 *
 * Usage:
 *   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... D1_DATABASE_ID=... \
 *     npm run auth:reset-password -- you@example.com
 *
 * Prompts for the new password (hidden), hashes it with the same PBKDF2
 * parameters as the app, and updates the user row through the D1 REST API.
 * Existing sessions for that account are revoked.
 *
 * Create the API token at: My Profile → API Tokens → Create Token →
 * "Edit Cloudflare Workers" template (or D1: Edit). It is never written to disk.
 */

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Same parameters as the app — read from the shared config so they cannot drift.
const PARAMS = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../src/lib/auth/password-params.json", import.meta.url)),
    "utf8",
  ),
);
const ITERATIONS = PARAMS.iterations;
const SALT_BYTES = PARAMS.saltBytes;
const KEY_BYTES = PARAMS.keyBytes;
const PEPPER = (process.env.PASSWORD_PEPPER ?? "").trim();
const encoder = new TextEncoder();

function materialize(password) {
  if (!PEPPER && process.env.NODE_ENV === "production") {
    throw new Error("PASSWORD_PEPPER is not configured");
  }
  return PEPPER.length > 0 ? `${password}\u0000${PEPPER}` : password;
}

function toBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(materialize(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    KEY_BYTES * 8,
  );
  return {
    hash: toBase64(new Uint8Array(bits)),
    salt: toBase64(salt),
    iterations: ITERATIONS,
  };
}

async function d1(accountId, databaseId, token, sql, params) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ sql, params }),
    },
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(
      `D1 request failed (${res.status}): ${JSON.stringify(data?.errors ?? data)}`,
    );
  }
  return data.result?.[0];
}

async function main() {
  const email = (process.argv[2] ?? "").trim().toLowerCase();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.D1_DATABASE_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;

  if (!email) {
    console.error("Usage: npm run auth:reset-password -- you@example.com");
    process.exit(1);
  }
  if (!accountId || !databaseId || !token) {
    console.error(
      "Set CLOUDFLARE_ACCOUNT_ID, D1_DATABASE_ID and CLOUDFLARE_API_TOKEN first.",
    );
    process.exit(1);
  }

  const rl = createInterface({ input: stdin, output: stdout });
  const password = await rl.question("New password (12+ characters): ");
  rl.close();

  if (password.length < 12) {
    console.error("Password must be at least 12 characters.");
    process.exit(1);
  }

  const found = await d1(
    accountId,
    databaseId,
    token,
    "SELECT id FROM users WHERE lower(email) = ?",
    [email],
  );
  const user = found?.results?.[0];
  if (!user) {
    console.error(`No account found for ${email}.`);
    process.exit(1);
  }

  const next = await hashPassword(password);
  await d1(
    accountId,
    databaseId,
    token,
    `UPDATE users
        SET password_hash = ?, password_salt = ?, password_iterations = ?,
            updated_at = ?
      WHERE id = ?`,
    [next.hash, next.salt, next.iterations, new Date().toISOString(), user.id],
  );
  await d1(
    accountId,
    databaseId,
    token,
    "DELETE FROM sessions WHERE user_id = ?",
    [user.id],
  );

  console.log(`Password updated for ${email}. All sessions were revoked.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
