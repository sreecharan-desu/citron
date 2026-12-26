# Collab Docs

Collab Docs is a shared document editor. People sign in, write together, and share a document as a viewer or an editor. This is a college project.

Production: [https://collab-docs-rosy.vercel.app](https://collab-docs-rosy.vercel.app)

## Run

Needs Node.js 22 and a local Postgres database. No paid services are required for local development.

```bash
git clone https://github.com/sreecharan-desu/hack.citron.git
cd hack.citron
npm install
cp .env.example .env
```

Start Postgres, for example:

```bash
docker run --name collab-docs-postgres \
  -e POSTGRES_USER=collab \
  -e POSTGRES_PASSWORD=collab \
  -e POSTGRES_DB=collab_docs \
  -p 5432:5432 \
  -d postgres:16
```

The `.env.example` values match that local database. Set `AUTH_SECRET` to a random string of at least 32 characters, or leave it unset locally to use the built-in development fallback. Then:

```bash
npm run db:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The seed creates local demo accounts `alice@demo.com` and `bob@demo.com`, both with password `demo1234`.

## Deploy

This is a Next.js app at the repository root. A fresh Vercel import can keep the default Next.js project settings:

| Setting | Value |
| --- | --- |
| Root directory | repository root (leave blank) |
| Framework | Next.js |
| Install command | `npm install` (Vercel default) |
| Build command | `npm run build` |
| Output | Next.js default |
| Node.js | 22.x (`engines` in `package.json`, `.nvmrc`) |

`vercel.json` only pins the Next.js framework. It does not change the root directory or output.

The current production deployment is [https://collab-docs-rosy.vercel.app](https://collab-docs-rosy.vercel.app). It uses the existing hosted Postgres database already configured on the Vercel project.

### Environment variables

Set these on the Vercel project before a production deploy. Preview and Production can share values, or use a separate database for Preview.

| Name | Required | Purpose | Local / demo fallback |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes, for a working app | Postgres connection string used by Prisma | Local Docker URL in `.env.example`. There is no hosted fallback. |
| `AUTH_SECRET` | Yes, in production | Signs HTTP-only session cookies. Use at least 32 characters. | Local development uses a built-in fallback if this is unset. Production has no fallback. |

Do not commit real secrets. `.env` is gitignored.

If `DATABASE_URL` or a production `AUTH_SECRET` is missing, the Vercel build still completes. The deployed app then shows a configuration screen instead of crashing.

### Sign-in limits

Failed sign-ins are limited to 10 per email and address, 50 per address, and 50 per email in 15 minutes. Registration is limited to 10 per address per hour. Counters are stored in Postgres (keys hashed), so they apply across serverless instances. The `AuthAttempt` table is created by `prisma migrate deploy`.

### Database

Provision a hosted Postgres database that Vercel can reach. A database on your laptop is not enough.

`npm run build` runs `prisma generate`, then `prisma migrate deploy` when `DATABASE_URL` is set, then `next build`. That creates the tables on first deploy.

Optional demo data:

```bash
npx prisma db seed
```

Seed only against a non-production or clearly marked demo database. The seeded passwords are public.

Use a pooled connection string if your provider offers one. Serverless functions can otherwise exhaust Postgres connections.

## Layout

```
src/       pages, editor, and API
prisma/    schema, migrations, and seed
tests/     unit and integration tests
docs/      notes and the demo preview
```

More detail: [ARCHITECTURE.md](ARCHITECTURE.md).

## Test

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Database tests skip when `DATABASE_URL` is unset. `npm run build` also succeeds without `DATABASE_URL`.

## License

[MIT](LICENSE)
