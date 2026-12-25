# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Please don't open a public issue for security problems. Report them privately with
[GitHub's private vulnerability reporting](https://github.com/sreecharan-desu/hack.citron/security/advisories/new).

Include the affected route or action, steps to reproduce, and the impact you see. You should get a reply
within a week, and we'll keep you posted while a fix is prepared.

## Scope

Collab Docs stores accounts and documents in Postgres and authorizes every read and write on the server.
Of particular interest are issues where someone can:

- read, rename, edit, share, or delete a document without the matching owner, editor, or viewer role
- reuse or forge a session cookie
- bypass upload size or type checks for `.txt` / `.md` imports
- cause a stale autosave to overwrite a newer collaborator write
- leak `AUTH_SECRET`, password hashes, or another user's documents through an API or server action

Local demo accounts (`alice@demo.com`, `bob@demo.com`) are synthetic fixtures for development. Do not reuse
those passwords or the example `AUTH_SECRET` from `.env.example` on a public deployment.
