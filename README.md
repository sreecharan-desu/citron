# Citron

Citron is a shared document editor. People sign in, write together, and share a document as a viewer or an editor. This is a college project.

Live: [collab-docs-rosy.vercel.app](https://collab-docs-rosy.vercel.app)

## Run

Needs Node.js 22 and a local Postgres database.

```bash
git clone https://github.com/sreecharan-desu/citron.git
cd citron
npm install
cp .env.example .env
```

Start Postgres, for example:

```bash
docker run --name citron-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=collab_docs \
  -p 5432:5432 \
  -d postgres:16
```

Set `DATABASE_URL` in `.env` to that local database, and set `AUTH_SECRET` to a random string of at least 32 characters. Then:

```bash
npm run db:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The seed creates local demo accounts `alice@demo.com` and `bob@demo.com`, both with password `demo1234`.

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

Database tests skip when `DATABASE_URL` is unset.

## License

[MIT](LICENSE)
