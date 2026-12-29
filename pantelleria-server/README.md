# pantelleria: the live server

Shows everyone on the Pantelleria 3D map to each other. One small Cloudflare Worker with one Durable Object, the room everybody is connected to over a websocket. It keeps who is there in memory and passes on what they do. It stores nothing. Islanders, homes and reports stay in Convex.

- `src/index.js`: the server. The messages are listed at the top.
- `wrangler.jsonc`: its name, which sites may connect (`ORIGINS`) and how many bots there are (`BOTS`, 0 to 24).
- In the map: "multiplayer" in `pantelleria-src/map.src.html`. The address comes from `pages/pantelleria.tsx` as `?ws=`.

## Run it here

`npm run island` next to `npm run dev`. In development the map connects to `ws://localhost:8787` by itself.

## Put it online

1. `npx wrangler@4 login` (once; a free Cloudflare account is enough)
2. `npm run island:deploy`. It prints the address: `https://pantelleria.<your account>.workers.dev`
3. In Netlify, set `NEXT_PUBLIC_PANTELLERIA_WS` to that address with `wss://` in place of `https://`, and deploy the site again.

Without step 3 the map works, with nobody else on it. The server is deployed on its own: a blog deploy doesn't touch it. After a change here, run step 2 again; pages reconnect by themselves.

## Bots

The server only says how many there are. Bot number 0, 1, 2… gets its name, clothes and journey from its number and the date, and its place on the journey from the server's clock, so every page draws the same ones and nothing is sent about them. Of every eight, four walk, two drive, one flies a plane and one a helicopter.

## Limits

100 connections; 15 messages a second each (the page sends 5), and a page that floods is cut off. Going over Cloudflare's free daily allowance stops the server until midnight UTC; it doesn't cost anything.

## Tests

- `node pantelleria-server/test/server.mjs`: the messages, against `npm run island` (needs the `ws` package).
- `pantelleria-src/tests/mp_live.mjs`: two real pages and the server.
