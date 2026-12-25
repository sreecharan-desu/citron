# Contributing to Collab Docs

Thanks for helping make Collab Docs better.

## Reporting bugs and ideas

Open an issue with what you did, what you expected, and what happened instead. Include your OS, Node.js version (`node -v`), and whether you used the seeded `alice@demo.com` / `bob@demo.com` accounts or a document you created yourself.

Do not open a public issue for a security problem. Follow [SECURITY.md](SECURITY.md).

## Development setup

Needs Node.js 22 and a local Postgres database. No production secrets are required.

```bash
git clone https://github.com/sreecharan-desu/hack.citron.git
cd hack.citron
npm install
cp .env.example .env
```

Start Postgres (Docker is enough):

```bash
docker run --name collab-docs-postgres \
  -e POSTGRES_USER=collab \
  -e POSTGRES_PASSWORD=collab \
  -e POSTGRES_DB=collab_docs \
  -p 5432:5432 \
  -d postgres:16
```

Set `DATABASE_URL` and `AUTH_SECRET` in `.env` as described in the [README](README.md), then:

```bash
npm run db:setup   # prisma migrate deploy && prisma db seed
npm run dev        # http://localhost:3000
```

Seeded local accounts (synthetic, not production users):

| Email | Password | Role in sample doc |
| --- | --- | --- |
| `alice@demo.com` | `demo1234` | Owner |
| `bob@demo.com` | `demo1234` | Viewer |

## Testing

Run the same checks CI uses:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm test` runs Vitest (`src/**/*.test.ts`). Database tests skip if `DATABASE_URL` is missing, so keep `.env` loaded for a full run. Permission helpers, Markdown import, session tokens, redirects, document persistence, the document API, and rename access all live in that suite.

Useful extras:

```bash
npm run test:watch
npm run db:migrate    # prisma migrate dev, when you change prisma/schema.prisma
npm run db:seed
```

Playwright is only used to record the README demo (`npm run demo:record`). It is not part of the default `npm test` run.

## Pull requests

- Keep changes focused, and describe what you changed and how you tested it.
- Follow the existing style: Next.js App Router, TypeScript, Prisma, and server-side permission checks on every read and write.
- Everything needed to run and test the change must work with local Postgres and a local `AUTH_SECRET`.
- Add or update tests when you change access rules, persistence, or the document API.
- Update `CHANGELOG.md` under Unreleased when the change is visible to users.
- Make sure `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` succeed.

By contributing, you agree that your contributions are licensed under the MIT License.
