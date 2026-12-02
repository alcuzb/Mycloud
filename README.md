# MY CLOUD

A private personal cloud for photos and videos — built for a library of tens of
thousands of files. Upload once from any device, verify the copy, then clear space
on your phone with confidence.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Cloudflare
Workers (OpenNext) · Cloudflare D1 (SQLite) · Cloudflare R2 (private bucket) ·
GitHub.

Everything runs on Cloudflare, and R2 stays private behind short-lived signed
URLs.

---

## Architecture

```
┌──────────────────────────────────────────────┐
│ Browser                                      │
│  • uploads straight to R2 via presigned PUT   │
│  • streams previews from presigned GET        │
└───────────────┬──────────────────────────────┘
                │ HTTPS (session cookie, HttpOnly)
┌───────────────▼──────────────────────────────┐
│ Cloudflare Worker — Next.js via OpenNext      │
│  • pages + /api routes                       │
│  • PBKDF2 password hashing (WebCrypto)        │
│  • database sessions (token hash only)        │
│  • quota + upload verification               │
└───────┬─────────────────────┬────────────────┘
        │ binding DB          │ S3 API (secrets)
┌───────▼──────────┐  ┌───────▼────────────────┐
│ Cloudflare D1    │  │ Cloudflare R2 (private) │
│ users, sessions, │  │ originals/…, thumbs/…   │
│ albums, files    │  │ signed URLs only        │
└──────────────────┘  └─────────────────────────┘
```

**Why this design**

- **Browser → R2 direct.** A Worker cannot stream multi-GB files through its
  memory limit. The browser uploads to a short-lived presigned URL; small files use
  a single PUT, large files use multipart with 16 MiB parts and per-part retries.
- **Server verifies before "done".** `POST /api/upload/complete` asks R2 for the
  object's real `ContentLength` and only then flips the row to `ready`. A truncated
  or missing upload stays pending and the UI reports a real failure.
- **Private bucket.** No public URLs. Previews and downloads are signed for
  minutes. R2 credentials are Worker secrets and never reach the browser.
- **Cursor pagination.** 60 files per page keyed on `(sort column, id)` — no
  offsets, so a 30,000-file library stays fast.
- **Sessions are revocable.** The cookie carries a 256-bit random token; D1 stores
  only its SHA-256 hash, so a database leak cannot be replayed.

## Project layout

```
src/
  app/
    (auth)/login | register | forgot-password | reset-password
    (app)/dashboard | photos | videos | favorites | albums | search |
          trash | storage | settings        ← protected shell
    api/
      auth/login | register | logout | password
      files | files/sign | files/bulk | files/download-links |
            files/[id]/download
      upload/init | sign | parts | parts-complete | complete | abort |
             thumb-url
      albums | albums/[id] | stats | health | demo/enter
    auth/signout
  components/  shell, media, albums, upload, dashboard, settings, ui
  lib/
    db/        client.ts (D1 binding) · files.ts · albums.ts · map.ts
    auth/      password.ts (PBKDF2) · session.ts (DB sessions)
    upload/    manager.ts · thumbnail.ts · fingerprint.ts · server.ts
    storage/   r2.ts (S3 client + presign)
    library.ts single data surface (demo or D1)
    validation.ts · rate-limit.ts · env.ts
d1/migrations/0001_init.sql   ← schema, indexes
wrangler.jsonc                ← Worker, D1 binding, assets
open-next.config.ts           ← OpenNext configuration
```

## Local development

Requirements: Node 20+ and npm.

```bash
npm install
cp .env.example .env.local      # only needed once R2 is set up
npm run db:migrate:local        # create the local D1 schema
npm run dev                     # http://localhost:3000
```

`next.config.ts` calls `initOpenNextCloudflareForDev()`, which gives `next dev`
the same `DB` D1 binding that production has, backed by SQLite under
`.wrangler/state/v3/d1`. That means local development runs the exact same SQL as
deployed code — no mock database.

Create the first account at `/register`. After that, registration is closed unless
`ALLOW_REGISTRATION=true`; the first account is always allowed so you can set up
your own vault.

The **demo workspace** (sample library, no uploads) is only available when a D1
binding is absent, e.g. a bare `next build`. It is never a bypass on a deployed
instance.

## Cloudflare setup, step by step

### 1. D1 database

```bash
npx wrangler login
npm run db:create              # prints database_id
```

Paste the printed `database_id` into `wrangler.jsonc` → `d1_databases[0]`.

Apply the schema:

```bash
npm run db:migrate:remote
```

### 2. R2 bucket (private)

Enable R2 once in the dashboard (R2 → Enable), then:

```bash
npx wrangler r2 bucket create my-cloud
```

Keep public access **off**: do not enable the `r2.dev` URL and do not attach a
custom domain. Confirm with `npx wrangler r2 bucket dev-url get my-cloud`, which
should report that public access is disabled.

Then create the credentials:

1. **R2 → Manage API Tokens → Create API token** → permission
   **Object Read & Write**, scoped to this bucket. Note the Access Key ID and
   Secret Access Key; copy the **Account ID** from the dashboard.
2. Store them as Worker secrets (never in `wrangler.jsonc`, never in Git):

```bash
npx wrangler secret put R2_ACCOUNT_ID
npx wrangler secret put R2_ACCESS_KEY_ID
npx wrangler secret put R2_SECRET_ACCESS_KEY
```

`R2_BUCKET_NAME=my-cloud` and the limits go in `wrangler.jsonc` → `vars` (they
are not secret), or as secrets as well.

### 3. CORS on the bucket

Browser uploads put directly to R2, so the bucket must allow the app origin.
The policy lives in `r2-cors.json` and is applied with:

```bash
npx wrangler r2 bucket cors set my-cloud --file r2-cors.json --force
npx wrangler r2 bucket cors list my-cloud    # verify
```

`r2-cors.json` uses the Cloudflare API shape (lower-case `rules` → `allowed`),
which is what `wrangler r2 bucket cors set` validates. `ETag` must be exposed
or multipart uploads cannot be completed. `AllowedOrigins` is `"*"` only until
the deployed hostname exists; tighten it to the exact origin afterwards — the
bucket is private and every URL is short-lived and signed.

### 4. Deploy

```bash
npm run preview                 # build + local Workers preview
npm run deploy                  # build + deploy to Cloudflare Workers
```

`npm run deploy` produces `.open-next/worker.js` and assets, then uploads them.
The Worker needs `nodejs_compat` (already in `wrangler.jsonc`).

> **CPU tip:** password hashing is PBKDF2-SHA256 with 600,000 iterations via
> WebCrypto — the OWASP figure for this algorithm. It is paid only on sign-in,
> registration and password change (roughly a few hundred milliseconds of CPU),
> which fits the Workers paid plan. The free plan's 10 ms per-request budget is
> tight for those three routes; upgrade the plan before opening the vault to
> real traffic. Iterations are stored per user, so the cost can be raised again
> later without invalidating existing hashes.

## Upload safety

The order is deliberate and the server is the judge:

1. `POST /api/upload/init` — validates type and size, checks the quota, detects
   duplicates by fingerprint, reserves the row, and for > 24 MiB files opens a
   multipart upload.
2. The browser PUTs bytes to a short-lived presigned URL (single or per part),
   retrying failed parts.
3. `POST /api/upload/parts-complete` — completes multipart (large files only).
4. `POST /api/upload/complete` — **the server** reads the real object size from
   R2, compares it with the expected size, and only then marks the file `ready`.
5. The thumbnail (client-generated WebP) is PUT to its own presigned URL.

Uploads that are never verified stay `pending`; cancelling removes the reserved
row and any partial bytes. Files are only ever deleted in Trash, after the user
confirms.

## Security

- Passwords: **PBKDF2-HMAC-SHA256, 600,000 iterations** (current OWASP Password
  Storage guidance) with a 16-byte random per-user salt and 32-byte derived key,
  constant-time comparison, 10–200 character bounds. Only hashes are stored, and
  a successful sign-in automatically rehashes accounts created with a lower
  iteration count.
- Sessions: opaque 256-bit token in an **HttpOnly**, SameSite=Lax cookie (Secure
  in production). D1 stores only the SHA-256 of the token, plus expiry, agent and
  IP. Signing out revokes the row; changing the password revokes every session
  and reissues one for the current browser.
- Authorization: every query is filtered by the session's `user_id` inside the
  route/Worker. Row-level security is not available in D1, so ownership filters
  are explicit and were written with that in mind.
- Rate limits on sign-in, registration, password change, uploads and bulk actions.
- R2 credentials are Worker secrets. No public bucket, no long-lived URLs, and
  R2 keys never appear in API responses.
- Registration is closed after the first account unless `ALLOW_REGISTRATION=true`.

## Password reset (owner)

Email sending is not configured, so there is no self-service reset email. The
vault owner can reset an account directly:

```bash
export CLOUDFLARE_API_TOKEN=...        # D1 edit permission
export CLOUDFLARE_ACCOUNT_ID=...
export D1_DATABASE_ID=...
npm run auth:reset-password -- you@example.com
```

The script prompts for the new password, hashes it with the same PBKDF2 settings,
updates the row and revokes that account's sessions. Signed-in users can also use
**Settings → Change password**.

## Upgrade path (expandable storage)

`users.storage_quota_bytes` holds the per-account allowance (default 10 GiB, the
R2 free tier). Raising it is a single-row update and data migration is not
needed; the Storage page already presents the allowance honestly and refuses
uploads that would exceed it.
