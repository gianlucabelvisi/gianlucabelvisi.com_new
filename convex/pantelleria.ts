import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, mutation, query } from './_generated/server'

/**
 * Pantelleria 3D (public/pantelleria-3d, framed by pages/pantelleria.tsx): each visitor's islander, the storybook
 * character made in the viewer's creator. Players are anonymous: the browser makes up a secret id (localStorage
 * pan.player) and sends it with every call; everything other people see goes by publicId.
 * Who is out on the island right now is not kept here: that goes over the live server in pantelleria-server/.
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
