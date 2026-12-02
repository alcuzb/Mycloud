/**
 * Central environment access.
 *
 * Cloudflare binds D1 as `DB` (see src/lib/db/client.ts) and R2 credentials are
 * server-side secrets. Nothing here is read from the browser: uploads and
 * downloads go straight to R2 through short-lived URLs issued by the Worker.
 */

export const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID?.trim() ?? "";
export const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
export const R2_SECRET_ACCESS_KEY =
  process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";

/**
 * Server-side pepper mixed into every password hash. Stored only as a
 * Cloudflare Worker secret (wrangler secret put PASSWORD_PEPPER). Never
 * logged, never returned to the client, never committed. An empty value is
 * only acceptable in local development.
 */
export const PASSWORD_PEPPER = process.env.PASSWORD_PEPPER?.trim() ?? "";
export const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME?.trim() ?? "";

const quotaGb = Number(process.env.NEXT_PUBLIC_STORAGE_QUOTA_GB ?? "10");
export const STORAGE_QUOTA_BYTES =
  (Number.isFinite(quotaGb) && quotaGb > 0 ? quotaGb : 10) * 1024 ** 3;

const maxFile = Number(process.env.MAX_FILE_BYTES ?? String(5 * 1024 ** 3));
export const MAX_FILE_BYTES =
  Number.isFinite(maxFile) && maxFile > 0 ? maxFile : 5 * 1024 ** 3;

/**
 * True when private R2 storage is configured. Uploads/downloads are refused
 * (with a clear message) while this is false — we never fake a successful upload.
 */
export const isR2Configured = Boolean(
  R2_ACCOUNT_ID &&
    R2_ACCESS_KEY_ID &&
    R2_SECRET_ACCESS_KEY &&
    R2_BUCKET_NAME,
);

/** Session cookie: opaque random token, HttpOnly, database-backed. */
export const SESSION_COOKIE = "mycloud_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

/** Demo cookie: lets the UI be reviewed before D1 is provisioned. */
export const DEMO_COOKIE = "mycloud_demo";
