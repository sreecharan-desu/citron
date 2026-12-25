# Collab Docs

This is a college project: a shared document editor, not a hosted product.

[![CI](https://github.com/sreecharan-desu/citron/actions/workflows/ci.yml/badge.svg)](https://github.com/sreecharan-desu/citron/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Shared rich-text documents with role-based access, Markdown import, and autosave to Postgres.

**Live:** https://collab-docs-rosy.vercel.app

![Demo preview](docs/demo/collab-docs-preview.gif)

## Features

- Email/password accounts with signed HTTP-only session cookies
- Create, rename, and delete documents; upload `.txt` or `.md` (1 MB max)
- TipTap editor with headings, lists, and common marks
- Debounced autosave with conflict detection when another session writes first
- Open documents poll for remote updates so viewers and idle editors stay current
- Share by registered email as viewer or editor; revoke from the same dialog
- Server-side permission checks on every read and write

## Architecture

```mermaid
flowchart LR
  Browser["Browser editor"]
  Middleware["Session middleware"]
  API["Document API"]
  Actions["Server actions"]
  DB[("PostgreSQL")]

  Browser -->|"PATCH autosave / GET poll"| Middleware
  Browser -->|"login, share, upload"| Actions
  Middleware --> API
  API -->|"authorize + persist TipTap JSON"| DB
  Actions -->|"CRUD + shares"| DB
  API -->|"snapshot + updatedAt"| Browser
```

The editor writes TipTap JSON through `PATCH /api/documents/:id`. Each save can include the last known `updatedAt`. If another collaborator saved first, the API returns `409` and the client asks the user to reload instead of overwriting. Open tabs poll `GET /api/documents/:id` and apply remote snapshots when the local editor is clean.

Authorization is resolved per request: owner, editor, viewer, or none. Viewers can read and receive live snapshots; only owners and editors can write or rename.

More detail lives in [ARCHITECTURE.md](ARCHITECTURE.md).

## Stack

Next.js 15 · TypeScript · Tailwind CSS 4 · TipTap · Prisma · PostgreSQL · bcrypt + jose sessions · Vitest · GitHub Actions

Node.js 22 is what CI uses.

## Install

```bash
git clone https://github.com/sreecharan-desu/citron.git
cd citron
npm install
```

## Local Postgres

The app talks to Postgres through `DATABASE_URL`. A local database is enough; no hosted credentials are required.

### Docker

```bash
docker run --name citron-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=collab_docs \
  -p 5432:5432 \
  -d postgres:16
```

Then set `DATABASE_URL` in `.env` to your local instance, for example
`postgresql://USER:PASSWORD@localhost:5432/collab_docs`, using the user and
password from that container.

### Existing Postgres install

```bash
createdb collab_docs
```

Then put your local user, password, host, and database name in `DATABASE_URL`.

## Configure

```bash
cp .env.example .env
```

Edit `.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Local Postgres URL, such as `postgresql://USER:PASSWORD@localhost:5432/collab_docs`. |
| `AUTH_SECRET` | Secret used to sign session cookies. Use at least 32 characters. Generate one with `openssl rand -base64 32`. |

Do not commit `.env`. The example values are for local development only.

Apply migrations and seed the synthetic demo users:

```bash
npm run db:setup
```

## Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Seeded accounts:

| Email | Password | Role in sample doc |
| --- | --- | --- |
| `alice@demo.com` | `demo1234` | Owner |
| `bob@demo.com` | `demo1234` | Viewer |

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run db:setup` | Apply migrations and seed |
| `npm test` | Unit and integration tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |

## Test

Tests that touch the database skip when `DATABASE_URL` is unset. With `.env` in place:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The suite covers permission helpers, Markdown import, session tokens, auth redirects, document persistence, share roles, stale-write conflicts, the document API, and rename access for owners, editors, and viewers.

CI runs lint, typecheck, tests, and a production build against Postgres on pull requests and pushes to `main`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Notable changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © SreeCharan Desu
