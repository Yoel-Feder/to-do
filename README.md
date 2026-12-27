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

For the faster, finished version, run `npm run build` and then `npm start`.

## Live updates

Everyone who has a board open sees changes to it at once. `server.mjs` runs
Next.js and, beside it, a WebSocket for every open board. The server only sends
"this board changed", and the page then loads the board again with the usual
checks of who may see it. This needs one server that keeps running, so hosts
that run each request on its own, such as Vercel, won't do.

## Check it

```
npm test
npm run lint
npm run build
```
