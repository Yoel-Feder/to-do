# Onward

A multi-user to-do app, built one feature at a time.

Next.js, TypeScript, SQLite and [Better Auth](https://www.better-auth.com).

## Run it

Needs Node 22 or later.

```
npm install
npm run setup
npm run dev
```

Then open http://localhost:3000. `npm run setup` creates `.env.local` with a
random secret. The database is created in `data/` when the server starts.

## Check it

```
npm test
npm run lint
npm run build
```
