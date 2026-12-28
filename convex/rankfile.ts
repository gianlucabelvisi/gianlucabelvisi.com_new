import { checkActive } from './retired'
import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { mergeProfiles, sanitizeProfile } from '../lib/rankfile/profile'
import { rankfileProfile } from './rankfileValidators'

/**
 * Rank & File (pages/rank-and-file.tsx): each player's progress, so it survives a new browser or a second device.
 * Players are anonymous: the browser makes up a code (lib/rankfile/storage.ts), and typing that code on another
 * device picks the same record up. Saving merges rather than overwrites (lib/rankfile/profile.ts mergeProfiles),
 * so two devices can't undo each other's work.
 */

const CODE = /^[A-Z0-9]{10}$/

function checkCode(player: string) {
  if (!CODE.test(player)) throw new ConvexError('Invalid player code')
}

export const get = query({
  args: { player: v.string() },
  returns: v.union(v.null(), rankfileProfile),
  handler: async (ctx, { player }) => {
    if (!CODE.test(player)) return null
    const row = await ctx.db.query('rankfilePlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    return row ? row.profile : null
  },
})

/** Merge this copy of the profile into the stored one and return the result */
export const save = mutation({
  args: { player: v.string(), profile: rankfileProfile },
  returns: rankfileProfile,
  handler: async (ctx, { player, profile }) => {
    checkCode(player)
    await checkActive(ctx, 'rank-and-file', player)
    const incoming = sanitizeProfile(profile)
    const row = await ctx.db.query('rankfilePlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    if (!row) {
      await ctx.db.insert('rankfilePlayers', { player, profile: incoming })
      return incoming
    }
    const merged = mergeProfiles(sanitizeProfile(row.profile), incoming)
    await ctx.db.patch(row._id, { profile: merged })
    return merged
  },
})
