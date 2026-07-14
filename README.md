# MIZUSAWA / FRAME — Netlify edition

A public photography archive built with the Next.js App Router and deployed on Netlify. The repository contains 76 bundled photographs, 10 curated series, two ambient audio tracks, responsive motion, share metadata, account-based favorites and ratings, and an owner-only studio for dynamic uploads.

## Media rights

The photographs, video stills, audio, titles, captions, and other creative media in `public/` remain the property of their respective owner. Publishing this source repository does **not** grant permission to copy, redistribute, train on, remix, or commercially reuse those media files. Source-code licensing, if added separately, does not override these media rights.

## Runtime architecture

- **Hosting:** Netlify runs the standard `next build` output through its OpenNext adapter, including SSR, App Router API routes, metadata, and image-compatible infrastructure.
- **Authentication:** `@netlify/identity` provides email signup, confirmation, login, logout, and password recovery. Anonymous visitors can browse; signed-in visitors can favorite and rate; owner operations require an email present in `SITE_OWNER_EMAILS`.
- **Database:** Turso/libSQL stores media records, series, reactions, and upload sessions. Drizzle defines and migrates the SQLite-compatible schema in `db/` and `drizzle/`.
- **Dynamic media:** A private Cloudflare R2 bucket stores owner uploads. The browser uploads directly with 15-minute signed PUT URLs. The server validates object type and byte size before creating a draft. Reads pass through an authorization check and return a five-minute signed GET redirect, so R2 handles video range requests.
- **Bundled archive:** Existing photographs and audio remain versioned in `public/`. `scripts/prepare-media.mjs` reads an optional local source folder only from `MEDIA_SOURCE_ROOT`; no machine-specific source path is stored in Git.

## Environment variables

Copy `.env.example` to `.env.local` for local development and provide real values outside Git. Never commit credentials.

| Variable | Purpose |
| --- | --- |
| `SITE_OWNER_EMAILS` | Comma-separated owner allowlist; production should contain exactly one address |
| `TURSO_DATABASE_URL` | libSQL database URL |
| `TURSO_AUTH_TOKEN` | Turso token for that database |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 S3 API access key |
| `R2_SECRET_ACCESS_KEY` | R2 S3 API secret |
| `R2_BUCKET_NAME` | Private R2 bucket name |
| `MEDIA_PREFIX` | Object namespace; Netlify sets different production, preview, and branch prefixes |
| `LOCAL_AUTH_EMAIL` | Optional owner simulation in `next dev`; ignored by production builds |
| `MEDIA_SOURCE_ROOT` | Optional local source directory used only by media preparation scripts |

Production and Deploy Preview must use separate Turso databases. Netlify environment-variable contexts are the source of truth for all credentials and owner configuration; neither GitHub repository should contain them.

## Local development

Requires Node.js 22.13 or newer.

```bash
npm install
npx netlify dev
```

`netlify dev` is preferred when testing Identity. `npm run dev` is sufficient for anonymous UI work. Useful checks:

```bash
npm run lint
npm run build
npm test
npm run db:generate
npm run db:migrate
```

Without Turso or R2 variables, the site intentionally falls back to a read-only bundled archive.

## Upload lifecycle

1. `POST /api/media` validates metadata and file descriptors, creates a short-lived upload session, and returns signed R2 PUT targets.
2. The browser uploads the original plus 640 px, 1280 px, and blur WebP derivatives directly to R2. Photos are limited to 25 MB and videos to 90 MB.
3. `POST /api/media/:id/complete` verifies every R2 object's type and exact size, then atomically stores a draft and completes the session.
4. `DELETE /api/media/:id/upload` cancels a pending upload. A scheduled Netlify Function removes expired or cancelled session objects hourly.
5. `GET /api/media/:id/asset` returns `404` for unauthorized drafts or a `307` signed R2 redirect for permitted media.

All write routes require a same-origin request and a current Identity user. Series and media administration additionally require the configured owner email.

## R2 CORS

Apply `docs/r2-cors.example.json` to the private bucket after replacing the site name if a fallback Netlify subdomain is used. Cloudflare matches origins exactly, so add each Draft Deploy or Deploy Preview origin explicitly rather than using a partial wildcard. Keep the list limited to local Netlify development, the active preview, and the production site. Only `PUT`, `GET`, and `HEAD` are required.

## Deployment

The repository's `main` branch is the production source. `netlify.toml` uses the normal Next.js build and separates media prefixes by deploy context. The first release should be a Draft Deploy; connect GitHub and enable production auto-publishing only after anonymous browsing, account flows, owner administration, uploads, draft isolation, publishing, deletion, ratings, and video seeking have been verified.
