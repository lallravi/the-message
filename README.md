# The Message

A private Next.js (App Router) website for "The Message" church, with a
gated podcast page and an admin dashboard. Visitors can see the home page
and a Sign In button. Public sign-up is disabled; the admin creates member
accounts from `/admin/users`. Only admin-issued email and password
credentials can sign in.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS
- Auth.js (NextAuth v5) — email/password (Credentials, bcrypt)
- Prisma + Postgres
- Resend for verification emails (falls back to logging the link to the
  console if `RESEND_API_KEY` is not set — handy for local dev)
- Vercel Blob storage for podcast audio, uploaded directly from the
  browser (via `@vercel/blob/client`) so large sermon recordings don't
  hit serverless request-size limits — requires `BLOB_READ_WRITE_TOKEN`
  even in local dev (see `src/app/api/episodes/upload-token/route.ts`)

## Getting started (local dev)

1. Get a free Postgres database from [neon.tech](https://neon.tech) (no
   credit card needed) — create a project and copy its connection string.
2. Fill in `.env`:
   ```bash
   DATABASE_URL="<your Neon connection string>"
   ADMIN_EMAIL="you@example.com"
   ADMIN_PASSWORD="choose-a-strong-password"
   ```
   (`AUTH_SECRET` is already generated for you.)
3. Install and migrate:
   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
4. Visit http://localhost:3000.

### Becoming the admin

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `npm run db:seed`. That
creates or updates the admin account with a password. Public sign-up is
disabled, so other members must be created by the admin from
`/admin/users`. Google sign-in is disabled.

### Email verification in local dev

Admin-created accounts are marked verified immediately. If an older
account still needs verification and `RESEND_API_KEY` is not set,
verification links are printed to the terminal running `npm run dev`.

### Browsing the database

```bash
npm run db:studio
```

Opens Prisma Studio at http://localhost:5555 so you can inspect/edit
`User`, `Episode`, `LoginEvent`, etc. directly.

## Deploying to production (Vercel)

1. **Push the code to GitHub** (Vercel deploys from a git repo).
2. **Database**: use the same Neon (or other Postgres) connection string
   from local dev, or create a separate production database.
3. **File storage**: create a Vercel Blob store at
   [vercel.com/dashboard/stores](https://vercel.com/dashboard/stores) and
   copy its `BLOB_READ_WRITE_TOKEN` — required in production, since
   serverless hosts have no persistent local disk.
4. **Import the repo into Vercel** ([vercel.com/new](https://vercel.com/new)).
5. **Set environment variables** in the Vercel project settings — same
   keys as `.env.example`:
   - `DATABASE_URL`
   - `AUTH_SECRET`
   - `NEXTAUTH_URL` → your production URL, e.g. `https://messageofhour.app`
   - `RESEND_API_KEY` / `EMAIL_FROM` (required for real verification emails)
   - `ADMIN_EMAIL`
   - `BLOB_READ_WRITE_TOKEN`
6. **Give the admin a password** if the existing admin account was created
   with Google and has no password yet:
   ```bash
   DATABASE_URL="<production connection string>" ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="choose-a-strong-password" npm run db:seed
   ```
7. **Deploy.** Vercel builds and hosts it. When `DATABASE_URL` is set,
   `npm run build` runs `prisma migrate deploy` before `next build`, so
   production schema changes are applied automatically. Visit the assigned
   URL (or your custom domain once attached in Vercel's Domains settings).

## Environment variables

See `.env.example` for the full list and inline notes.

## Pages

- `/` — public home page with a Sign In option
- `/sign-in` — email and password form; no public sign-up and no Google sign-in
- `/pending-approval` — waiting screen after a first or new-device login, until the admin approves
- `/the-message` — gated podcast list + streaming player; only admins can upload, edit, or delete sermons
- `/admin/users` — admin-only user table, create-user form, set-password controls, revoke/restore access, device approval, delete button, and access/IP log

Login approval emails go to `ADMIN_EMAIL` with the subject
`messageofhour.app: login approval needed for <member name>`.
