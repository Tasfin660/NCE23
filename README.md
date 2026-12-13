# NCE Resource Hub

A centralized academic resource library for BUET's Nanomaterials and Ceramic
Engineering (NCE) department. Visitors browse courses, folders and resources
publicly; a single administrator manages content from `/admin`.

- **Framework:** Next.js (App Router) + TypeScript
- **Styling / UI:** Tailwind CSS v4 + HeroUI v3
- **Database:** PostgreSQL (Neon) via Drizzle ORM
- **Auth:** NextAuth v4 (credentials provider, JWT sessions, one admin)
- **Drag & drop:** dnd-kit

## Local development

```bash
# 1. Copy the environment template and fill in real values
cp .env.example .env.local

# 2. Install dependencies
npm install

# 3. Apply the schema and seed the initial courses
npm run db:migrate
npm run db:seed

# 4. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

All variables are **server-side only** and must never be exposed to the
browser. See [`.env.example`](.env.example) for the full annotated template.

| Variable              | Required | Purpose                                                |
| --------------------- | -------- | ------------------------------------------------------ |
| `DATABASE_URL`        | yes      | Neon Postgres connection string (use the pooled URL)   |
| `AUTH_SECRET`         | yes      | Auth.js JWT signing secret                             |
| `NEXTAUTH_URL`        | prod     | Public origin of the site (e.g. `https://nce.example`) |
| `ADMIN_EMAIL`         | yes      | Email of the single administrator                      |
| `ADMIN_PASSWORD_HASH` | yes      | bcrypt hash of the admin password (never plaintext)    |

### Generate a secure `AUTH_SECRET`

```bash
# any of these produce a strong secret
openssl rand -base64 32
# or, without OpenSSL:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Generate a bcrypt `ADMIN_PASSWORD_HASH`

The app stores a bcrypt hash, never the plaintext password:

```bash
node -e "console.log(require('bcryptjs').hashSync('your-password', 12))"
```

Copy the printed hash (it starts with `$2b$12$…`) into `ADMIN_PASSWORD_HASH`.

### `$` escaping in `.env` files

bcrypt hashes are full of `$`, and Next.js interpolates `$VAR` inside env
values. An **unescaped** hash in a `.env` file is silently mangled. Escape every
`$` as `\$`:

```dotenv
ADMIN_PASSWORD_HASH=\$2b\$12\$abcdef...
```

When setting the variable directly in the hosting provider's dashboard (not a
`.env` file), no escaping is needed.

### `NEXTAUTH_URL`

Set this to the **actual deployment origin** (scheme + host, no trailing
slash), e.g. `https://nce.your-domain.com`. Leaving it as `http://localhost:3000`
in production breaks sign-in callbacks.

## Production

```bash
npm run build
npm run start          # serves the production build (default port 3000)
```

- Provide every variable in the table above through the host's environment
  (not a committed file). Ensure no blank `AUTH_SECRET=` / `ADMIN_*=` lines
  remain in any loaded env file — blanks override injected values.
- The app validates its configuration at startup. A missing or malformed
  `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_EMAIL` or `ADMIN_PASSWORD_HASH` produces
  a clear server-side error instead of silent 500s.
- Run migrations against the production database as a separate step (never
  inside the running app), and seed only on a fresh database:

  ```bash
  npm run db:migrate     # apply pending migrations (run with the prod DATABASE_URL)
  npm run db:seed        # seed the 9 initial courses (fresh DB only; idempotent)
  ```

  The `db:migrate` and `db:seed` scripts refuse to run inside the Next.js
  runtime. They are operational tools: run them from a shell or a CI step with
  the production `DATABASE_URL` in the environment.

## Deploying to Vercel with Neon

This guide prepares the project for Vercel. **Nothing here deploys anything for
you.** Steps marked 🧑‍💻 need your GitHub / Vercel / Neon accounts; steps marked
💻 are shell commands run from this repository.

### Neon connection strings: pooled vs direct

Neon provides **two** connection strings. They are not interchangeable:

| Use                                        | Which string                         | Why                                                                                   |
| ------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------- |
| The running app (`DATABASE_URL` in Vercel) | **Pooled** (host contains `-pooler`) | The serverless driver opens many short-lived connections; the pooler keeps that safe. |
| Running migrations (`npm run db:migrate`)  | **Direct / unpooled**                | DDL and migrations run reliably over a direct connection.                             |

Both live in Neon → **Connection Details**. Keep them secret.

---

### Step 1 — Push the repository to GitHub 💻 (after your approval)

```bash
git add -A
git commit -m "chore: production readiness"
git push -u origin main
```

`.env.local` and `.env*` are gitignored and will not be pushed. A private or
public repo both work with Vercel.

### Step 2 — Import into Vercel 🧑‍💻

1. Go to [vercel.com/new](https://vercel.com/new) → **Import Git Repository**.
2. Select this repository and click **Import**.
3. Framework preset: **Next.js** (auto-detected). Leave **Build Command**
   (`npm run build`), **Output Directory** (default), and **Install Command**
   untouched.

### Step 3 — Configure environment variables 🧑‍💻

Project → **Settings → Environment Variables**. Add each for **Production** (and
**Preview** if you want preview deploys to work). Paste the raw value — the
Vercel dashboard is not a `.env` file, so **do not** escape `$` in the hash.

| Key                   | Value                                                                      |
| --------------------- | -------------------------------------------------------------------------- |
| `DATABASE_URL`        | **Pooled** Neon string (host contains `-pooler`)                           |
| `AUTH_SECRET`         | Output of `openssl rand -base64 32` (≥32 chars)                            |
| `NEXTAUTH_URL`        | Your production origin, e.g. `https://nce.example.com` (no trailing slash) |
| `ADMIN_EMAIL`         | The administrator's email address                                          |
| `ADMIN_PASSWORD_HASH` | Raw `$2b$12$…` bcrypt hash of the admin password                           |

Generate the two secrets locally (💻):

```bash
openssl rand -base64 32                                              # AUTH_SECRET
node -e "console.log(require('bcryptjs').hashSync('YOUR_PASSWORD', 12))"   # ADMIN_PASSWORD_HASH
```

Do **not** upload a `.env` file to Vercel; use the dashboard only.

### Step 4 — Apply database migrations 💻 (manual, before first use)

Migrations are **never** run by the app at runtime. Run them once from your
machine against the production database, using the **direct** Neon string:

```bash
# bash / zsh
DATABASE_URL="postgresql://…direct…" npm run db:migrate
```

```powershell
# Windows PowerShell
$env:DATABASE_URL="postgresql://…direct…"; npm run db:migrate
```

The migrator records applied migrations in `drizzle.__drizzle_migrations` and
only runs **pending** ones, so it is safe against the existing database (which
already has all three migrations applied) and never resets data.

**Seeding** (`npm run db:seed`) is only for a **brand-new empty** database. The
current database already has its 9 courses, so do **not** run the seed against
it unless you are starting from scratch. The seed is idempotent (existing codes
are skipped) if you ever do.

### Step 5 — Deploy and verify 🧑‍💻

1. Vercel builds and deploys automatically on the first import and on every
   push to `main`. Watch the build log for success.
2. Open the production URL and check:
   - the homepage lists the courses,
   - a course page opens folders/files/resources (external links open in a new tab),
   - the theme toggle works,
   - `/admin` redirects to `/admin/login` while signed out.
3. If sign-in fails, confirm `NEXTAUTH_URL` exactly matches the deployed origin
   and that `AUTH_SECRET` / `ADMIN_*` are set for the **Production** environment.

### Step 6 — Create / verify the single admin login 🧑‍💻

There is **no sign-up** and no users table. The one admin is whatever
`ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH` you configured in Step 3.

1. Pick a strong password; generate its hash locally (💻):
   `node -e "console.log(require('bcryptjs').hashSync('YOUR_PASSWORD', 12))"`.
2. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` in Vercel (raw hash, no escaping).
3. Redeploy (Deployments → ⋯ → Redeploy) so the new env is picked up.
4. Visit `https://<your-domain>/admin/login`, sign in, and confirm you reach the
   dashboard. Changing the password later = update the hash in Vercel + redeploy
   (this invalidates nothing but the old password stops working immediately).

---

### Updating the deployed site later

- **Code changes:** push to `main` → Vercel rebuilds and deploys automatically.
- **Schema changes:** `npm run db:generate` locally (💻), commit the new
  migration file, then run `npm run db:migrate` against production with the
  **direct** URL **before** the new code relies on the new schema.
- **Config changes:** edit the env var in Vercel, then redeploy. Rotating
  `AUTH_SECRET` signs out all existing sessions.
- **Rollback:** Vercel → Deployments → pick a previous deployment → **Promote to
  Production**.

### Security notes and remaining limitations

- **HTTPS / cookies:** on Vercel the site is served over HTTPS, so the NextAuth
  session cookie is automatically marked `Secure` (it is `HttpOnly` + `SameSite=Lax`
  in all environments). Locally over HTTP it is not `Secure`, which is expected.
- **Security headers:** `next.config.ts` sends `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and HSTS.
  No CSP is set (HeroUI/React Aria need inline styles); add a nonce-based CSP
  later if required.
- **Authorization:** the `proxy.ts` edge gate redirects non-admins before any
  admin page renders; every Server Action and the admin layout re-check on the
  server. Hiding UI is never relied upon.
- **Login throttling** is in-memory and best-effort; on serverless each instance
  has its own counter. For stronger protection, add Vercel Firewall rate limiting.
- **Secrets** live only in Vercel env vars; `lib/env.ts` is `server-only` and
  validates configuration at startup with clear errors.

## Scripts

| Script                | Description                             |
| --------------------- | --------------------------------------- |
| `npm run dev`         | Start the development server            |
| `npm run build`       | Create an optimized production build    |
| `npm run start`       | Run the production server               |
| `npm run lint`        | Run ESLint                              |
| `npm run typecheck`   | Type-check with `tsc --noEmit`          |
| `npm run db:generate` | Generate a Drizzle migration            |
| `npm run db:migrate`  | Apply pending migrations                |
| `npm run db:seed`     | Seed the initial courses                |
| `npm run test:auth`   | Auth guard unit tests                   |
| `npm run test:db`     | Database integration tests              |
| `npm run test:admin`  | Admin CRUD / security integration tests |

## Project structure

```
app/                 Routes (public, /admin, /api/auth)
components/          UI components (public + admin)
db/                  Drizzle schema, migrations, seed, integration tests
lib/                 Queries, auth, validation, sort-order helpers
```

See [`DESIGN.md`](DESIGN.md) and [`AGENTS.md`](AGENTS.md) for the HeroUI v3
design contract and project conventions.
