import { checkActive } from './retired'
import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'

/**
 * Tetratro (pages/tetratro.tsx): the high-score table and each player's record.
 * Players are anonymous: the browser makes up an id (lib/tetratro/storage.ts) and a display name.
 * Scores are trusted from the client; this is a blog game, the checks only keep the table tidy.
 */

const MAX_NAME = 24
const MAX_AVATAR = 600
const MAX_PRODUCTION = 1e12

function cleanName(raw: string): string {
  const name = raw.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NAME)
  return name || 'Anonymous Comrade'
}
function cleanAvatar(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  if (raw.length > MAX_AVATAR) throw new ConvexError('Avatar too large')
  try { JSON.parse(raw) } catch { throw new ConvexError('Invalid avatar') }
  return raw
}
function checkNumber(n: number, max: number, what: string) {
  if (!Number.isFinite(n) || n < 0 || n > max) throw new ConvexError(`Invalid ${what}`)
}

const entry = v.object({
  name: v.string(), plan: v.number(), production: v.number(), bestClear: v.number(),
  won: v.boolean(), ministry: v.string(), at: v.number(), avatar: v.optional(v.string()),
})

/** The best runs: highest Plan reached first, then total Production */
export const top = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(entry),
  handler: async (ctx, { limit }) => {
    const rows = await ctx.db.query('tetratroRuns').withIndex('by_rank').order('desc').take(Math.max(1, Math.min(limit ?? 10, 50)))
    return rows.map(r => ({ name: r.name, plan: r.plan, production: r.production, bestClear: r.bestClear, won: r.won, ministry: r.ministry, at: r._creationTime, avatar: r.avatar }))
  },
})

const record = v.object({ runs: v.number(), wins: v.number(), bestPlan: v.number(), bestProduction: v.number(), bestClear: v.number(), tetrises: v.number() })

export const player = query({
  args: { player: v.string() },
  returns: v.union(v.null(), record),
  handler: async (ctx, { player }) => {
    const p = await ctx.db.query('tetratroPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    return p ? { runs: p.runs, wins: p.wins, bestPlan: p.bestPlan, bestProduction: p.bestProduction, bestClear: p.bestClear, tetrises: p.tetrises } : null
  },
})

/** Record a finished run. Returns its position on the table (1 = best). */
export const submit = mutation({
  args: {
    player: v.string(), name: v.string(), plan: v.number(), production: v.number(), bestClear: v.number(),
    won: v.boolean(), ministry: v.string(), tetrises: v.number(), avatar: v.optional(v.string()),
  },
  returns: v.object({ position: v.number() }),
  handler: async (ctx, a) => {
    if (!a.player || a.player.length > 64) throw new ConvexError('Invalid player')
    checkNumber(a.plan, 99, 'plan')
    checkNumber(a.production, MAX_PRODUCTION - 1, 'production')
    checkNumber(a.bestClear, MAX_PRODUCTION - 1, 'clear')
    checkNumber(a.tetrises, 1e6, 'tetrises')
    const plan = Math.floor(a.plan), production = Math.floor(a.production)
    const rank = plan * MAX_PRODUCTION + production
    await checkActive(ctx, 'tetratro', a.player)
    await ctx.db.insert('tetratroRuns', {
      player: a.player, name: cleanName(a.name), plan, production, bestClear: Math.floor(a.bestClear),
      won: a.won, ministry: a.ministry.slice(0, 32), tetrises: Math.floor(a.tetrises), rank, avatar: cleanAvatar(a.avatar),
    })
    const p = await ctx.db.query('tetratroPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (p) {
      await ctx.db.patch(p._id, {
        runs: p.runs + 1, wins: p.wins + (a.won ? 1 : 0), bestPlan: Math.max(p.bestPlan, plan),
        bestProduction: Math.max(p.bestProduction, production), bestClear: Math.max(p.bestClear, Math.floor(a.bestClear)),
        tetrises: p.tetrises + Math.floor(a.tetrises),
      })
    } else {
      await ctx.db.insert('tetratroPlayers', {
        player: a.player, runs: 1, wins: a.won ? 1 : 0, bestPlan: plan, bestProduction: production,
        bestClear: Math.floor(a.bestClear), tetrises: Math.floor(a.tetrises),
      })
    }
    const better = await ctx.db.query('tetratroRuns').withIndex('by_rank', q => q.gt('rank', rank)).take(1000)
    return { position: better.length + 1 }
  },
})

/** Your chosen name and avatar */
export const profile = query({
  args: { player: v.string() },
  returns: v.union(v.null(), v.object({ name: v.optional(v.string()), avatar: v.optional(v.string()) })),
  handler: async (ctx, { player }) => {
    const p = await ctx.db.query('tetratroPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    return p ? { name: p.name, avatar: p.avatar } : null
  },
})

/** Save your name and avatar (creates your record if you haven't finished a run yet) */
export const saveProfile = mutation({
  args: { player: v.string(), name: v.string(), avatar: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    await checkActive(ctx, 'tetratro', a.player)
    if (!a.player || a.player.length > 64) throw new ConvexError('Invalid player')
    const name = cleanName(a.name), avatar = cleanAvatar(a.avatar)
    const p = await ctx.db.query('tetratroPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (p) await ctx.db.patch(p._id, { name, avatar })
    else await ctx.db.insert('tetratroPlayers', { player: a.player, runs: 0, wins: 0, bestPlan: 0, bestProduction: 0, bestClear: 0, tetrises: 0, name, avatar })
    return null
  },
})
