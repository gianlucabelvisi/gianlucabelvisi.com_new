// Pantelleria live: everyone on the island is connected to one room (a Cloudflare Durable Object), which passes on who is
// there and how they move. Nothing is written to a database: what the room knows lives in memory and on the sockets.
//
// Messages are JSON with a type `t`. From the page:
//   hello {name, look}          first message; look null = just watching the map
//   me    {name, look}          I changed my islander
//   p     {p: [x, y, z, heading, speed], mode, vehicle}   where I am, while I move
//   bye                         back to the map (still watching)
//   "ping" (plain text)         keeps the connection; answered with "pong" without waking the room
// To the page:
//   welcome {id, now, bots, n, players}   your id, the server's clock, how many bots, how many others are connected
//   join  {id, name, look, p, mode, vehicle}   someone set out, or changed their islander
//   p     {l: [[id, x, y, z, heading, speed, mode, vehicle], …]}   everyone who moved, ten times a second at most
//   leave {id}     n {n}
// The bots are only a number here: every page works out where bot 1, 2, 3… is from the clock, so all see the same.
import { DurableObject } from 'cloudflare:workers'

const MAX_PEOPLE = 100, MAX_BYTES = 4096, FLUSH = 100
const PER_SECOND = 15, BURST = 40          // messages from one page; the page sends 5 a second
const GONE = 90_000                        // no word or ping for this long: the connection is dead
const VEHICLES = { walk: [''], car: ['panda', 'vespa', 'rally', 'kart'], plane: ['plane'], heli: ['heli'] }

export default {
  async fetch(req, env) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Pantelleria live server\n')
    const from = req.headers.get('Origin') || ''
    if (!env.ORIGINS.split(',').includes(from) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from)) return new Response('Not from here', { status: 403 })
    return env.ISLAND.get(env.ISLAND.idFromName('island'), { locationHint: 'weur' }).fetch(req)
  },
}

const num = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e5
const cleanName = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) : '')
/** A flat record of short values; the page itself drops options it doesn't know */
function cleanLook(l) {
  if (!l || typeof l !== 'object' || Array.isArray(l)) return null
  const e = Object.entries(l)
  const ok = e.length <= 60 && e.every(([k, v]) => k.length <= 16 && (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 24)))
  return ok ? l : null
}

export class Island extends DurableObject {
  people = new Map()      // socket -> { id, name, look, at: {p, mode, vehicle} | null, since }
  moved = new Set()
  timer = null
  swept = Date.now()

  constructor(ctx, env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    for (const ws of ctx.getWebSockets()) { const s = ws.deserializeAttachment(); if (s) this.people.set(ws, s) }   // awake again after a quiet spell
  }

  fetch() {
    if (this.people.size >= MAX_PEOPLE) return new Response('Full', { status: 503 })
    const [page, ws] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    this.keep(ws, { id: crypto.randomUUID().slice(0, 8), name: '', look: null, at: null, hello: false, since: Date.now() })
    return new Response(null, { status: 101, webSocket: page })
  }

  webSocketMessage(ws, raw) {
    const s = this.people.get(ws)
    if (!s) return
    if (!this.allow(s)) { if (s.over > 200) { ws.close(1008, 'Too many messages'); this.drop(ws) } return }
    let m
    try { m = typeof raw === 'string' && raw.length <= MAX_BYTES ? JSON.parse(raw) : null } catch { /* not ours */ }
    if (!m || typeof m !== 'object') return
    if (m.t === 'hello' && !s.hello) {
      Object.assign(s, { hello: true, name: cleanName(m.name), look: cleanLook(m.look) }); this.keep(ws, s)
      this.send(ws, {
        t: 'welcome', id: s.id, now: Date.now(), bots: Math.max(0, Math.min(24, +this.env.BOTS || 0)), n: this.others(ws),
        players: [...this.people.values()].filter((o) => o !== s && o.at).map(card),
      })
      this.count(ws)
    } else if (m.t === 'me') {
      Object.assign(s, { name: cleanName(m.name), look: cleanLook(m.look) })
      if (s.at && s.look) this.tell(ws, { t: 'join', ...card(s) }); else this.gone(ws, s)
      this.keep(ws, s)
    } else if (m.t === 'p') {
      if (!s.hello || !s.look || !Array.isArray(m.p) || m.p.length !== 5 || !m.p.every(num) || !Object.hasOwn(VEHICLES, m.mode) || !VEHICLES[m.mode].includes(m.vehicle)) return
      const first = !s.at
      s.at = { p: m.p, mode: m.mode, vehicle: m.vehicle }
      if (first) { this.keep(ws, s); this.tell(ws, { t: 'join', ...card(s) }) }
      else { this.moved.add(ws); this.timer ??= setTimeout(() => this.flush(), FLUSH) }
    } else if (m.t === 'bye') { this.gone(ws, s); this.keep(ws, s) }
  }

  webSocketClose(ws) { this.drop(ws) }
  webSocketError(ws) { this.drop(ws) }

  /** Everyone who moved in the last tenth of a second, in one message */
  flush() {
    this.timer = null
    const l = []
    for (const ws of this.moved) { const s = this.people.get(ws); if (s?.at) { l.push([s.id, ...s.at.p, s.at.mode, s.at.vehicle]); this.keep(ws, s) } }
    const only = this.moved.size === 1 ? [...this.moved][0] : null
    this.moved.clear()
    if (l.length) this.tell(only, { t: 'p', l })
    if (Date.now() - this.swept > 30_000) this.sweep()
  }
  /** Drop connections that died without saying so (a phone that lost its signal) */
  sweep() {
    const now = this.swept = Date.now()
    for (const [ws, s] of [...this.people]) {
      const seen = Math.max(s.since, s.seen || 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0)
      if (now - seen > GONE) { try { ws.close(1001, 'Gone quiet') } catch { /* already closed */ } this.drop(ws) }
    }
  }
  allow(s) {
    const now = Date.now()
    s.left = Math.min(BURST, (s.left ?? BURST) + (now - (s.seen || now)) / 1000 * PER_SECOND); s.seen = now
    if (s.left < 1) { s.over = (s.over || 0) + 1; return false }
    s.left--; s.over = Math.max(0, (s.over || 0) - 1); return true
  }
  /** Remember someone on their own socket too, so they survive the room going to sleep */
  keep(ws, s) { this.people.set(ws, s); const { id, name, look, at, hello, since } = s; ws.serializeAttachment({ id, name, look, at, hello, since }) }
  gone(ws, s) { this.moved.delete(ws); if (s.at) { s.at = null; this.tell(ws, { t: 'leave', id: s.id }) } }
  drop(ws) { const s = this.people.get(ws); if (!s) return; this.gone(ws, s); this.people.delete(ws); this.count() }
  others(ws) { let n = 0; for (const [o, s] of this.people) if (o !== ws && s.hello) n++; return n }
  count(except) { for (const [ws, s] of this.people) if (ws !== except && s.hello) this.send(ws, { t: 'n', n: this.others(ws) }) }
  tell(except, m) { const j = JSON.stringify(m); for (const [ws, s] of this.people) if (ws !== except && s.hello) this.send(ws, j) }
  send(ws, m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)) } catch { /* closing */ } }
}
const card = (s) => ({ id: s.id, name: s.name, look: s.look, ...s.at })
