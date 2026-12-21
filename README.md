# Collab Docs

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

Authorization is resolved per request: owner, editor, viewer, or none. Viewers can read and receive live snapshots; only owners and editors can write.

More detail lives in [ARCHITECTURE.md](ARCHITECTURE.md).

## Stack

Next.js 15 · TypeScript · Tailwind CSS 4 · TipTap · Prisma · PostgreSQL · bcrypt + jose sessions · Vitest · GitHub Actions

## Local setup

```bash
npm install
cp .env.example .env
# Set DATABASE_URL and AUTH_SECRET

npm run db:setup   # migrate + seed demo users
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

## Tests

```bash
npm test
```

The suite covers permission helpers, Markdown import, session tokens, auth redirects, document persistence, share roles, stale-write conflicts, and the document API.

CI runs lint, typecheck, tests, and a production build against Postgres on pull requests and pushes to `main`.

## License

MIT © SreeCharan Desu
