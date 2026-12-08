import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { mergeProgress, sanitizeProgress } from '../lib/avanti/progress'
import { avantiProgress } from './avantiValidators'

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
  args: { player: v.string(), progress: avantiProgress },
  returns: avantiProgress,
  handler: async (ctx, { player, progress }) => {
    if (!CODE.test(player)) throw new ConvexError('Invalid player code')
    const incoming = sanitizeProgress(progress)
    const row = await ctx.db.query('avantiPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!row) {
      await ctx.db.insert('avantiPlayers', { player, progress: incoming })
      return incoming
    }
    const merged = mergeProgress(sanitizeProgress(row.progress), incoming)
    await ctx.db.patch(row._id, { progress: merged })
    return merged
  },
})
