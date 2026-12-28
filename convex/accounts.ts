import { checkActive } from './retired'
import { v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'

const game = v.union(v.literal('avanti'), v.literal('rank-and-file'), v.literal('tetratro'))

async function ownerId(ctx: QueryCtx, user: string) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity || identity.subject !== user) throw new Error('Sign in to sync games')
  return identity.tokenIdentifier
}

export const mine = query({
  args: { user: v.string() },
  handler: async (ctx, { user }) => {
    const owner = await ownerId(ctx, user)
    return ctx.db.query('gameAccounts').withIndex('by_owner_game', q => q.eq('owner', owner)).collect()
  },
})

// First device establishes the code. Later writes must match the last revision
// seen by this browser so a stale tab cannot replace a newer checkpoint.
export const save = mutation({
  args: { user: v.string(), game, player: v.string(), checkpoint: v.optional(v.string()), revision: v.number() },
  handler: async (ctx, { user, ...args }) => {
    const owner = await ownerId(ctx, user)
    const valid = args.game === 'tetratro' ? /^[a-zA-Z0-9_-]{1,80}$/ : /^[A-Z0-9]{10}$/
    if (!valid.test(args.player) || (args.checkpoint?.length ?? 0) > 160000) throw new Error('Invalid save')
    const row = await ctx.db.query('gameAccounts').withIndex('by_owner_game',
      q => q.eq('owner', owner).eq('game', args.game)).unique()
    if ((row?.revision ?? 0) !== args.revision) return false
    await checkActive(ctx, args.game, args.player)
    const data = { ...args, owner, revision: args.revision + 1, played: Date.now() }
    if (row) await ctx.db.replace(row._id, data)
    else await ctx.db.insert('gameAccounts', data)
    return true
  },
})
