# Architecture

## Overview

Collab Docs is a single Next.js application. The browser talks to React Server Components and Server Actions for mutations. The editor autosaves through a JSON API and polls the same resource for remote updates. Authorization runs on the server against Postgres via Prisma.

```
Browser
  ├─ Dashboard / auth pages (RSC + Server Actions)
  ├─ Document page (RSC shell + client TipTap editor)
  ├─ PATCH /api/documents/:id   debounced autosave
  └─ GET  /api/documents/:id    snapshot poll for collaborators

Middleware
  └─ Session cookie verification; API calls get 401 instead of a login redirect

Postgres
  ├─ User
  ├─ Document (TipTap JSON in `content`, `updatedAt` for conflict checks)
  └─ DocumentShare (viewer | editor)
```

## Project structure

| Path | Role |
| --- | --- |
| `src/app/` | App Router pages, server actions, document API |
| `src/components/` | Dashboard, editor, auth UI, shared primitives |
| `src/lib/permissions.ts` | Pure permission helpers |
| `src/lib/documents.ts` | Document fetch + list queries with access checks |
| `src/lib/document-write.ts` | Persist snapshots, size limits, stale-write conflicts |
| `src/lib/markdown-import.ts` | `.md` → TipTap JSON, upload validation |
| `src/lib/auth.ts` / `src/lib/session.ts` | bcrypt passwords and JWT session cookies |
| `prisma/` | Schema, migrations, seed |

## Data model

- **User** — email (unique), bcrypt password hash, display name.
- **Document** — title, TipTap JSON `content`, `ownerId`, timestamps.
- **DocumentShare** — `(documentId, userId)` unique, role `VIEWER` | `EDITOR`.

Shares look up an existing user by email. There is no outbound invite email.

## Permission model

Access is derived per request:

1. If `userId === ownerId` → **owner**
2. Else if a share row exists → **editor** or **viewer**
3. Else → **none**

| Action | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| Read / poll snapshot | ✓ | ✓ | ✓ |
| Edit content / title | ✓ | ✓ | |
| Share / revoke | ✓ | | |
| Delete | ✓ | | |

Helpers live in `src/lib/permissions.ts`. Server actions and the document API call `assertDocumentAccess` before writing.

## Sync and persistence

1. The editor debounces local changes and sends `PATCH` with content, title, and the last known `updatedAt`.
2. The API authorizes the writer, rejects oversized payloads, and compares `updatedAt` when the client sends one.
3. A matching timestamp writes TipTap JSON to Postgres and returns the new `updatedAt`.
4. A stale timestamp returns `409` with the current snapshot so the client can reload instead of clobbering the other write.
5. Open editors poll `GET` every few seconds. Clean sessions apply the remote snapshot; dirty sessions surface a conflict.

This is last-write-aware collaboration, not a CRDT. Two people can share a document and see updates without a refresh, and concurrent saves fail closed rather than silently overwriting.

## Key decisions

**Signed cookie sessions** — credentials-only auth with `jose` JWTs. Middleware and server helpers verify the same token.

**TipTap JSON in Postgres** — one document row is the source of truth. Autosave stays a small authenticated PATCH.

**Polling instead of sockets** — works on serverless hosts without a separate realtime service. Latency is a couple of seconds, which is enough for this product shape.

**Share by registered email** — avoids invite tokens and mail delivery. The owner is told if the colleague still needs an account.

**Markdown import via `marked`** — converts common blocks (headings, lists, emphasis) to TipTap JSON.

## Limits

- No character-level CRDT or presence cursors
- No document version history
- No public links or OAuth providers
- Polling interval is a few seconds, not keystroke-level sync
