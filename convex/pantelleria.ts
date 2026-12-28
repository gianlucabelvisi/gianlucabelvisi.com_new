import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, mutation, query } from './_generated/server'
import type { QueryCtx } from './_generated/server'

/**
 * Pantelleria 3D (public/pantelleria-3d, framed by pages/pantelleria.tsx): each visitor's islander, the storybook
 * character made in the viewer's creator. Players are anonymous: the browser makes up a secret id (localStorage
 * pan.player) and sends it with every call; everything other people will see (multiplayer, later) goes by publicId.
 * The look is plain data from public/pantelleria-3d/islander.js (option ids and palette indices); the viewer cleans
 * unknown values itself, so here we only keep it small and flat.
 */

const MAX_NAME = 24
const MAX_KEYS = 60

const lookValue = v.union(v.string(), v.number(), v.boolean())
const look = v.record(v.string(), lookValue)

function checkPlayer(p: string) {
  if (!p || p.length < 8 || p.length > 64 || !/^[A-Za-z0-9_-]+$/.test(p)) throw new ConvexError('Invalid player')
}
function cleanName(raw: string): string {
  return raw.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NAME)
}
function checkLook(l: Record<string, string | number | boolean>) {
  const keys = Object.keys(l)
  if (keys.length > MAX_KEYS) throw new ConvexError('Look too large')
  for (const k of keys) {
    const val = l[k]
    if (k.length > 16 || (typeof val === 'string' && val.length > 24) || (typeof val === 'number' && !Number.isFinite(val))) throw new ConvexError('Invalid look')
  }
}
function newPublicId(): string {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789'
  let s = ''
  for (let i = 0; i < 10; i++) s += a[Math.floor(Math.random() * a.length)]
  return s
}

const profile = v.object({ publicId: v.string(), name: v.string(), look, updated: v.number(), owner: v.boolean(), canBackUp: v.boolean() })

/** This browser's islander, or null the first time */
export const me = query({
  args: { player: v.string() },
  returns: v.union(v.null(), profile),
  handler: async (ctx, { player }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    return p ? { publicId: p.publicId, name: p.name, look: p.look, updated: p.updated, owner: !!p.owner, canBackUp: true } : null
  },
})

/** Make a browser the owner's: npx convex run pantelleria:setOwner '{"publicId":"…"}' (the id is in the viewer's Map options) */
export const setOwner = internalMutation({
  args: { publicId: v.string(), owner: v.optional(v.boolean()) },
  returns: v.string(),
  handler: async (ctx, { publicId, owner }) => {
    const p = await ctx.db.query('panPlayers').withIndex('by_public', q => q.eq('publicId', publicId)).unique()
    if (!p) throw new ConvexError('No islander with that id')
    await ctx.db.patch(p._id, { owner: owner ?? true })
    return p.name
  },
})

/** Create or update this browser's islander */
export const save = mutation({
  args: { player: v.string(), name: v.string(), look },
  returns: v.object({ publicId: v.string(), updated: v.number(), canBackUp: v.boolean() }),
  handler: async (ctx, a) => {
    checkPlayer(a.player)
    checkLook(a.look)
    const name = cleanName(a.name), updated = Date.now()
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (p) {
      await ctx.db.patch(p._id, { name, look: a.look, updated })
      return { publicId: p.publicId, updated, canBackUp: true }
    }
    let publicId = newPublicId()
    while (await ctx.db.query('panPlayers').withIndex('by_public', q => q.eq('publicId', publicId)).unique()) publicId = newPublicId()
    await ctx.db.insert('panPlayers', { player: a.player, publicId, name, look: a.look, updated })
    return { publicId, updated, canBackUp: true }
  },
})

/** Someone else's islander, by public id (for multiplayer) */
export const islander = query({
  args: { publicId: v.string() },
  returns: v.union(v.null(), v.object({ name: v.string(), look })),
  handler: async (ctx, { publicId }) => {
    const p = await ctx.db.query('panPlayers').withIndex('by_public', q => q.eq('publicId', publicId)).unique()
    return p ? { name: p.name, look: p.look } : null
  },
})

// ---------------------------------------------------------------------------------------------------------------------
// Multiplayer (2026-12-22): presence. The viewer sends where you are a couple of times a second while you walk, drive or
// fly (by your secret player id; stored and shown by publicId) and asks for everyone seen in the last 12 seconds.

const STALE = 12_000
const presenceArgs = { x: v.number(), y: v.number(), z: v.number(), h: v.number(), v: v.number(), mode: v.string(), vehicle: v.string() }
function checkPos(a: { x: number, y: number, z: number, h: number, v: number, mode: string, vehicle: string }) {
  for (const n of [a.x, a.y, a.z, a.h, a.v]) if (!Number.isFinite(n) || Math.abs(n) > 1e5) throw new ConvexError('Invalid position')
  if (a.mode.length > 12 || a.vehicle.length > 12) throw new ConvexError('Invalid mode')
}

/** What a player or a test bot looks like, by public id */
async function lookOf(ctx: QueryCtx, publicId: string) {
  const row = publicId.startsWith('bot-')
    ? await ctx.db.query('panBotLooks').withIndex('by_public', q => q.eq('publicId', publicId)).unique()
    : await ctx.db.query('panPlayers').withIndex('by_public', q => q.eq('publicId', publicId)).unique()
  return row ? row.look : null
}

/** Where I am now. Also sweeps a few long-gone rows. */
export const move = mutation({
  args: { player: v.string(), ...presenceArgs },
  returns: v.null(),
  handler: async (ctx, a) => {
    checkPlayer(a.player); checkPos(a)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (!p) throw new ConvexError('Save your islander first')
    const t = Date.now(), row = { publicId: p.publicId, name: p.name, x: a.x, y: a.y, z: a.z, h: a.h, v: a.v, mode: a.mode, vehicle: a.vehicle, t }
    const cur = await ctx.db.query('panPresence').withIndex('by_public', q => q.eq('publicId', p.publicId)).unique()
    if (cur) await ctx.db.patch(cur._id, row); else await ctx.db.insert('panPresence', row)
    for (const old of await ctx.db.query('panPresence').withIndex('by_t', q => q.lt('t', t - 60_000)).take(8)) {
      if (old.bot) {
        const l = await ctx.db.query('panBotLooks').withIndex('by_public', q => q.eq('publicId', old.publicId)).unique()
        if (l) await ctx.db.delete(l._id)
      }
      await ctx.db.delete(old._id)
    }
    return null
  },
})

/** I left the island (back to the map, or closed the page). */
export const leave = mutation({
  args: { player: v.string() },
  returns: v.null(),
  handler: async (ctx, { player }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p) return null
    const cur = await ctx.db.query('panPresence').withIndex('by_public', q => q.eq('publicId', p.publicId)).unique()
    if (cur) await ctx.db.delete(cur._id)
    return null
  },
})

const presenceRow = v.object({ id: v.string(), name: v.string(), look: v.union(v.null(), look), bot: v.boolean(), x: v.number(), y: v.number(), z: v.number(), h: v.number(), v: v.number(), mode: v.string(), vehicle: v.string(), age: v.number(), t: v.number() })

/** Everyone out on the island right now (at most 60). `looks: false` leaves the looks out (null): the page gets each one
 *  once from `looks` below, instead of the same data on every poll. `tick` (the caller's time in 5 s steps) only keeps
 *  the query cache from serving an old answer when nobody moves. */
export const around = query({
  args: { tick: v.optional(v.number()), looks: v.optional(v.boolean()) },
  returns: v.array(presenceRow),
  handler: async (ctx, { looks }) => {
    const now = Date.now()
    const rows = await ctx.db.query('panPresence').withIndex('by_t', q => q.gt('t', now - STALE)).order('desc').take(60)
    const out = []
    for (const r of rows) {
      const lk = looks === false ? null : await lookOf(ctx, r.publicId)
      out.push({ id: r.publicId, name: r.name, look: lk, bot: !!r.bot, x: r.x, y: r.y, z: r.z, h: r.h, v: r.v, mode: r.mode, vehicle: r.vehicle, age: now - r.t, t: r.t })
    }
    return out
  },
})

/** The looks of these islanders and bots */
export const looks = query({
  args: { ids: v.array(v.string()) },
  returns: v.array(v.object({ id: v.string(), look: v.union(v.null(), look) })),
  handler: async (ctx, { ids }) => {
    if (ids.length > 60) throw new ConvexError('Too many islanders')
    return Promise.all(ids.map(async id => ({ id, look: await lookOf(ctx, id) })))
  },
})

/** Test bots: the owner's page simulates them and publishes up to 24 at a time (anyone else's bots stay on their screen).
 *  A bot's look only comes with its first update, or after a pause long enough for its rows to have been swept. */
export const moveBots = mutation({
  args: { player: v.string(), bots: v.array(v.object({ id: v.string(), name: v.string(), look: v.optional(look), ...presenceArgs })) },
  returns: v.null(),
  handler: async (ctx, a) => {
    checkPlayer(a.player)
    const me = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (!me?.owner) throw new ConvexError('Not allowed')
    if (a.bots.length > 24) throw new ConvexError('Too many bots')
    const t = Date.now()
    for (const b of a.bots) {
      checkPos(b); if (b.look) checkLook(b.look)
      if (!/^bot-[a-z0-9]{2,20}$/.test(b.id)) throw new ConvexError('Invalid bot id')
      const row = { publicId: b.id, name: cleanName(b.name).slice(0, 24), look: undefined, bot: true, x: b.x, y: b.y, z: b.z, h: b.h, v: b.v, mode: b.mode, vehicle: b.vehicle, t }
      const cur = await ctx.db.query('panPresence').withIndex('by_public', q => q.eq('publicId', b.id)).unique()
      if (cur) await ctx.db.patch(cur._id, row); else await ctx.db.insert('panPresence', row)
      if (b.look) {
        const l = await ctx.db.query('panBotLooks').withIndex('by_public', q => q.eq('publicId', b.id)).unique()
        if (!l) await ctx.db.insert('panBotLooks', { publicId: b.id, look: b.look })
      }
    }
    return null
  },
})

// ---------------------------------------------------------------------------------------------------------------------
// Problem reports (2026-12-22): a pin on something wrong (a road, a house, a wall…) with a note, seen by its
// author and the owner until it's fixed. Whoever fixes one sends it to review, from the command line:
// npx convex run pantelleria:setReportStatus '{"id":…,"status":"review","fix":"what was changed"}'; the owner then approves it (fixed) or sends it back (open, with feedback).

const view = v.object({ x: v.number(), y: v.number(), dist: v.number(), heading: v.number(), tilt: v.number() })
/** The reported area, if one was drawn: four corners on the ground, x0, y0 … x3, y3 (metres) */
const area = v.optional(v.array(v.number()))
const KINDS = ['road', 'house', 'wall', 'terrain', 'vegetation', 'water', 'label', 'vehicle', 'other', 'memory']

export const report = mutation({
  args: { player: v.string(), kind: v.string(), target: v.string(), note: v.string(), x: v.number(), y: v.number(), z: v.number(), view, area },
  returns: v.object({ id: v.string() }),
  handler: async (ctx, a) => {
    checkPlayer(a.player)
    if (!KINDS.includes(a.kind)) throw new ConvexError('Invalid kind')
    for (const n of [a.x, a.y, a.z, a.view.x, a.view.y, a.view.dist, a.view.heading, a.view.tilt]) if (!Number.isFinite(n) || Math.abs(n) > 1e6) throw new ConvexError('Invalid position')
    if (a.area && (a.area.length !== 8 || a.area.some(n => !Number.isFinite(n) || Math.abs(n) > 1e5))) throw new ConvexError('Invalid area')
    const note = a.note.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 600)
    if (!note) throw new ConvexError('Write what is wrong')
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (!p) throw new ConvexError('Save your islander first')
    const now = Date.now()
    if (!p.owner) {
      const mine = await ctx.db.query('panReports').withIndex('by_author', q => q.eq('publicId', p.publicId).gt('at', now - 86_400_000)).order('desc').take(20)
      if (mine.length && now - mine[0].at < 5_000) throw new ConvexError('Slow down')
      if (mine.length >= 20) throw new ConvexError('Too many reports today')
      if ((await ctx.db.query('panReports').withIndex('by_status', q => q.eq('status', 'open')).take(500)).length >= 500) throw new ConvexError('Too many reports open')
    }
    const id = await ctx.db.insert('panReports', { publicId: p.publicId, name: p.name, kind: a.kind, target: a.target.slice(0, 300), note, x: a.x, y: a.y, z: a.z, view: a.view, ...(a.area ? { area: a.area } : {}), status: 'open', at: now })
    return { id }
  },
})

const reportRow = v.object({ id: v.string(), name: v.string(), kind: v.string(), target: v.string(), note: v.string(), x: v.number(), y: v.number(), z: v.number(), view, area, status: v.string(), fix: v.optional(v.string()), feedback: v.optional(v.string()), rejected: v.optional(v.number()), at: v.number(), mine: v.boolean() })

/** Open reports, newest first: the owner gets everybody's, anyone else only their own */
export const reports = query({
  args: { player: v.string(), status: v.optional(v.string()) },
  returns: v.array(reportRow),
  handler: async (ctx, { player, status }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p) return []
    const st = status ?? 'open'
    const rows = p.owner
      ? await ctx.db.query('panReports').withIndex('by_status', q => q.eq('status', st)).order('desc').take(300)
      : (await ctx.db.query('panReports').withIndex('by_author', q => q.eq('publicId', p.publicId)).order('desc').take(300)).filter(r => r.status === st)
    return rows.map(r => ({ id: r._id, name: r.name, kind: r.kind, target: r.target, note: r.note, x: r.x, y: r.y, z: r.z, view: r.view, ...(r.area ? { area: r.area } : {}), status: r.status, ...(r.fix ? { fix: r.fix } : {}), ...(r.feedback ? { feedback: r.feedback } : {}), ...(r.rejected ? { rejected: r.rejected } : {}), at: r.at, mine: r.publicId === p.publicId }))
  },
})

/** Every open report, for the command line: npx convex run pantelleria:allReports */
export const allReports = internalQuery({
  args: {},
  handler: async (ctx) => ctx.db.query('panReports').withIndex('by_status', q => q.eq('status', 'open')).order('desc').take(300),
})

/** The owner marks a report as fixed from the map */
export const closeReport = mutation({
  args: { player: v.string(), id: v.id('panReports') },
  returns: v.null(),
  handler: async (ctx, { player, id }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p?.owner) throw new ConvexError('Not allowed')
    await ctx.db.patch(id, { status: 'fixed' })
    return null
  },
})

/** The owner looks at a fix: approve closes the report, otherwise it goes back to the open ones with what is still wrong */
export const reviewReport = mutation({
  args: { player: v.string(), id: v.id('panReports'), approve: v.boolean(), feedback: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { player, id, approve, feedback }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p?.owner) throw new ConvexError('Not allowed')
    const r = await ctx.db.get(id)
    if (!r || r.status !== 'review') throw new ConvexError('Not waiting for review')
    if (approve) await ctx.db.patch(id, { status: 'fixed', feedback: undefined })
    else await ctx.db.patch(id, { status: 'open', feedback: (feedback ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 600) || undefined, rejected: (r.rejected ?? 0) + 1 })
    return null
  },
})

/** The author can take back their own report */
export const withdrawReport = mutation({
  args: { player: v.string(), id: v.id('panReports') },
  returns: v.null(),
  handler: async (ctx, { player, id }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    const r = await ctx.db.get(id)
    if (r && p && r.publicId === p.publicId) await ctx.db.delete(id)
    return null
  },
})

export const setReportStatus = internalMutation({
  args: { id: v.id('panReports'), status: v.union(v.literal('open'), v.literal('review'), v.literal('fixed'), v.literal('wontfix')), fix: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { id, status, fix }) => { await ctx.db.patch(id, { status, ...(fix ? { fix: fix.slice(0, 300) } : {}) }); return null },
})

// A player's private home and garage. Invitations never carry the player's secret.
// Public profile and presence queries deliberately omit these coordinates.
const parkingSpot = v.object({ x: v.number(), y: v.number(), h: v.number() })
const household = v.object({
  home: v.optional(parkingSpot),
  garage: v.object({
    panda: v.optional(parkingSpot), rally: v.optional(parkingSpot),
    vespa: v.optional(parkingSpot), kart: v.optional(parkingSpot),
  }),
})

export const saveHousehold = mutation({
  args: { player: v.string(), state: household },
  returns: v.null(),
  handler: async (ctx, { player, state }) => {
    checkPlayer(player)
    for (const point of [state.home, ...Object.values(state.garage)]) {
      if (!point) continue
      if (![point.x, point.y, point.h].every(Number.isFinite) || Math.abs(point.x) > 12500 || Math.abs(point.y) > 12500)
        throw new ConvexError('Invalid position')
    }
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p) throw new ConvexError('Save your islander first')
    const existing = await ctx.db.query('panHouseholds').withIndex('by_public', q => q.eq('publicId', p.publicId)).unique()
    if (existing) await ctx.db.patch(existing._id, { state })
    else await ctx.db.insert('panHouseholds', { publicId: p.publicId, state })
    return null
  },
})

export const myHousehold = query({
  args: { player: v.string() },
  returns: v.union(v.null(), household),
  handler: async (ctx, { player }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p) return null
    const row = await ctx.db.query('panHouseholds').withIndex('by_public', q => q.eq('publicId', p.publicId)).unique()
    return row?.state ?? null
  },
})

// Only an explicit submission for publication can become a public story.
// Never expose correction reports, private notes, author identities or camera data.
export const publishMemory = mutation({
  args: { player: v.string(), id: v.id('panReports'), publish: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { player, id, publish }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!p?.owner) throw new ConvexError('Not allowed')
    const r = await ctx.db.get(id)
    if (!r || r.kind !== 'memory' || r.status !== (publish ? 'open' : 'published')) throw new ConvexError('Invalid submission')
    await ctx.db.patch(id, { status: publish ? 'published' : 'open' })
    return null
  },
})

export const memories = query({
  args: {},
  returns: v.array(v.object({ id: v.id('panReports'), place: v.string(), text: v.string() })),
  handler: async ctx => {
    const rows = await ctx.db.query('panReports').withIndex('by_status', q => q.eq('status', 'published')).order('desc').take(100)
    return rows.filter(r => r.kind === 'memory').map(r => ({ id: r._id, place: r.target, text: r.note }))
  },
})
