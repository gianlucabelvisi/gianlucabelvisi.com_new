import { checkActive } from './retired'
import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { chapterDone, mergeProgress, sanitizeProgress } from '../lib/avanti/progress'
import { POS, unitOf } from '../lib/avanti/course'
import { CHAPTERS } from '../lib/avanti/lessons'
import { avantiAvatar, avantiProgress } from './avantiValidators'

/**
 * Avanti (pages/avanti.tsx): each learner's progress and profile, so it survives a new browser or a second device.
 * Learners are anonymous: the browser makes up a code (lib/avanti/sync.ts), and typing that code on another device
 * picks the same record up. Saving merges rather than overwrites (lib/avanti/progress.ts mergeProgress), so two
 * devices can't undo each other's work. Same pattern as Rank & File (convex/rankfile.ts).
 */

const CODE = /^[A-Z0-9]{10}$/

export const get = query({
  args: { player: v.string() },
  returns: v.union(v.null(), avantiProgress),
  handler: async (ctx, { player }) => {
    if (!CODE.test(player)) return null
    const row = await ctx.db.query('avantiPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    return row ? sanitizeProgress(row.progress) : null
  },
})

/** Merge this copy into the stored one and return the result */
export const save = mutation({
  args: { player: v.string(), progress: avantiProgress, at: v.optional(v.string()) },
  returns: avantiProgress,
  handler: async (ctx, { player, progress, at }) => {
    if (!CODE.test(player)) throw new ConvexError('Invalid player code')
    await checkActive(ctx, 'avanti', player)
    const incoming = sanitizeProgress(progress)
    const where = at != null && at in POS ? { at } : {}
    const seen = Date.now()
    const row = await ctx.db.query('avantiPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!row) {
      await ctx.db.insert('avantiPlayers', { player, progress: incoming, seen, ...where })
      return incoming
    }
    const merged = mergeProgress(sanitizeProgress(row.progress), incoming)
    await ctx.db.patch(row._id, { progress: merged, seen, ...where })
    return merged
  },
})

/** Characters standing in one city at most; the most recently active get the places */
const PER_CITY = 5

/**
 * Everyone on the map: name, character and chapter of each learner who finished the welcome screens and hasn't
 * switched "Show me on the map" off. Never the player codes (they are the only key to a record): `id` is the row id.
 * `me` marks the asking player's own row, which is always included and doesn't take one of a city's places.
 */
export const crowd = query({
  args: { player: v.optional(v.string()) },
  returns: v.array(v.object({ id: v.string(), name: v.string(), avatar: avantiAvatar, at: v.string(), me: v.boolean() })),
  handler: async (ctx, { player }) => {
    const rows = await ctx.db.query('avantiPlayers').take(2000)
    rows.sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0))
    const taken = new Map<number, number>()
    const out = []
    for (const r of rows) {
      const p = sanitizeProgress(r.progress)
      const at = r.at == null ? null : String(r.at)
      if (!p.ready || !p.name || at == null || !(at in POS)) continue
      const me = !!player && r.player === player
      if (!me) {
        if (!p.onMap) continue
        const city = unitOf(POS[at]).id
        const n = taken.get(city) ?? 0
        if (n >= PER_CITY) continue
        taken.set(city, n + 1)
      }
      out.push({ id: r._id as string, name: p.name, avatar: p.avatar, at, me })
    }
    return out
  },
})

/** Rows on the leaderboard at most (the asking player's own row comes on top of that) */
const LEADERS = 100

/**
 * The leaderboard: every learner who has earned XP, most first, equal XP sharing a rank. Same privacy as `crowd`:
 * whoever switched "Show me" off appears only to themselves, and `id` is the row id, never the player code.
 */
export const leaderboard = query({
  args: { player: v.optional(v.string()) },
  returns: v.array(v.object({
    id: v.string(), rank: v.number(), name: v.string(), avatar: avantiAvatar, at: v.string(), xp: v.number(), chapters: v.number(), me: v.boolean(),
  })),
  handler: async (ctx, { player }) => {
    const rows = await ctx.db.query('avantiPlayers').take(2000)
    const all = rows
      .map(r => ({ r, p: sanitizeProgress(r.progress), me: !!player && r.player === player }))
      .filter(({ p, me }) => p.ready && p.name && (me || (p.onMap && p.xp > 0)))
      .sort((a, b) => b.p.xp - a.p.xp)
    let rank = 0
    return all
      .map(({ r, p, me }, i) => {
        if (i === 0 || p.xp < all[i - 1].p.xp) rank = i + 1
        return { id: r._id as string, rank, name: p.name, avatar: p.avatar, at: String(r.at ?? ''), xp: p.xp, chapters: CHAPTERS.filter(c => chapterDone(p, c)).length, me }
      })
      .filter((l, i) => i < LEADERS || l.me)
  },
})
