-- ═══════════════════════════════════════════════════════════════════
-- MY CLOUD — Cloudflare D1 schema
-- Applied with: npx wrangler d1 migrations apply my-cloud --local|--remote
--
-- Authorization is enforced in the Worker/route layer: every query is
-- scoped by user_id taken from the server-side session, never from the
-- client. There is no client that can reach D1 directly.
-- ═══════════════════════════════════════════════════════════════════

-- ── accounts ────────────────────────────────────────────────────────
-- Passwords are PBKDF2-HMAC-SHA256 (WebCrypto) with a per-user salt.
-- Only the derived key and salt are stored — never the password.
CREATE TABLE IF NOT EXISTS users (
  id                  TEXT PRIMARY KEY,
  email               TEXT NOT NULL,
  display_name        TEXT NOT NULL,
  password_hash       TEXT NOT NULL,
  password_salt       TEXT NOT NULL,
  password_iterations INTEGER NOT NULL DEFAULT 100000,
  storage_quota_bytes INTEGER NOT NULL DEFAULT 10737418240, -- 10 GiB
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email));

-- ── sessions ────────────────────────────────────────────────────────
-- The cookie holds a 256-bit random token; only its SHA-256 hash is
-- stored, so a database leak cannot be replayed as a valid session.
CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT,
  ip         TEXT
);

CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);

-- ── albums ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS albums (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  cover_file_id TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  CHECK (length(name) BETWEEN 1 AND 80)
);

CREATE UNIQUE INDEX IF NOT EXISTS albums_user_name_key
  ON albums (user_id, lower(name));

-- ── files ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS files (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  album_id         TEXT REFERENCES albums (id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  original_name    TEXT NOT NULL,
  kind             TEXT NOT NULL CHECK (kind IN ('photo', 'video', 'other')),
  mime_type        TEXT NOT NULL,
  size_bytes       INTEGER NOT NULL CHECK (size_bytes > 0),
  width            INTEGER,
  height           INTEGER,
  duration_seconds REAL,

  -- Private storage pointers. Never exposed without a short-lived signature.
  storage_key      TEXT NOT NULL UNIQUE,
  thumbnail_key    TEXT,
  has_thumbnail    INTEGER NOT NULL DEFAULT 0,

  upload_status    TEXT NOT NULL DEFAULT 'pending'
                   CHECK (upload_status IN ('pending', 'ready', 'failed')),
  upload_id        TEXT,
  part_size        INTEGER,
  fingerprint      TEXT,

  is_favorite      INTEGER NOT NULL DEFAULT 0,
  taken_at         TEXT,
  uploaded_at      TEXT,
  verified_at      TEXT,
  deleted_at       TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

-- Indexes tuned for a 30,000+ file library.
CREATE INDEX IF NOT EXISTS files_user_uploaded_idx
  ON files (user_id, uploaded_at DESC)
  WHERE deleted_at IS NULL AND upload_status = 'ready';

CREATE INDEX IF NOT EXISTS files_user_kind_uploaded_idx
  ON files (user_id, kind, uploaded_at DESC)
  WHERE deleted_at IS NULL AND upload_status = 'ready';

CREATE INDEX IF NOT EXISTS files_user_favorite_idx
  ON files (user_id, uploaded_at DESC)
  WHERE is_favorite = 1 AND deleted_at IS NULL AND upload_status = 'ready';

CREATE INDEX IF NOT EXISTS files_user_album_idx
  ON files (user_id, album_id, uploaded_at DESC)
  WHERE deleted_at IS NULL AND upload_status = 'ready';

CREATE INDEX IF NOT EXISTS files_user_trash_idx
  ON files (user_id, deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS files_user_size_idx
  ON files (user_id, size_bytes DESC)
  WHERE deleted_at IS NULL AND upload_status = 'ready';

CREATE INDEX IF NOT EXISTS files_user_name_idx
  ON files (user_id, name)
  WHERE deleted_at IS NULL AND upload_status = 'ready';

-- Duplicate detection: one live copy of identical content per user.
CREATE UNIQUE INDEX IF NOT EXISTS files_user_fingerprint_key
  ON files (user_id, fingerprint)
  WHERE fingerprint IS NOT NULL AND deleted_at IS NULL;

-- Fast lookups for the signed-URL routes.
CREATE INDEX IF NOT EXISTS files_user_album_lookup_idx
  ON files (user_id, album_id);
