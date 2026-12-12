# NCE Resource Hub

A centralized academic resource library for BUET's Nanomaterials and Ceramic
Engineering (NCE) department. Visitors browse courses, folders and resources
publicly; a single administrator manages content from `/admin`.

- **Framework:** Next.js (App Router) + TypeScript
- **Styling / UI:** Tailwind CSS v4 + HeroUI v3
- **Database:** PostgreSQL (Neon) via Drizzle ORM
- **Auth:** Auth.js (NextAuth) credentials, JWT sessions, single admin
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

| Variable              | Required | Purpose                                              |
| --------------------- | -------- | ---------------------------------------------------- |
| `DATABASE_URL`        | yes      | Neon Postgres connection string (use the pooled URL) |
| `AUTH_SECRET`         | yes      | Auth.js JWT signing secret                           |
| `NEXTAUTH_URL`        | prod     | Public origin of the site (e.g. `https://nce.example`) |
| `ADMIN_EMAIL`         | yes      | Email of the single administrator                    |
| `ADMIN_PASSWORD_HASH` | yes      | bcrypt hash of the admin password (never plaintext)  |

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
- Run migrations against the production database as part of your deploy, and
  seed only on a fresh database:

  ```bash
  npm run db:migrate     # apply pending migrations
  npm run db:seed        # seed the 9 initial courses (fresh DB only)
  ```

## Scripts

| Script            | Description                                    |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Start the development server                   |
| `npm run build`   | Create an optimized production build           |
| `npm run start`   | Run the production server                      |
| `npm run lint`    | Run ESLint                                     |
| `npm run typecheck` | Type-check with `tsc --noEmit`               |
| `npm run db:generate` | Generate a Drizzle migration              |
| `npm run db:migrate`  | Apply pending migrations                  |
| `npm run db:seed`     | Seed the initial courses                  |
| `npm run test:auth`   | Auth guard unit tests                     |
| `npm run test:db`     | Database integration tests                |
| `npm run test:admin`  | Admin CRUD / security integration tests   |

## Project structure

```
app/                 Routes (public, /admin, /api/auth)
components/          UI components (public + admin)
db/                  Drizzle schema, migrations, seed, integration tests
lib/                 Queries, auth, validation, sort-order helpers
```

See [`DESIGN.md`](DESIGN.md) and [`AGENTS.md`](AGENTS.md) for the HeroUI v3
design contract and project conventions.
