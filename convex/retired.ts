import { ConvexError } from 'convex/values'
import type { QueryCtx } from './_generated/server'

// An old tab must not recreate a save after a confirmed reset.
export async function checkActive(ctx: QueryCtx, game: string, player: string) {
  const retired = await ctx.db
    .query('retiredPlayers')
    .withIndex('code', (q) => q.eq('game', game).eq('player', player))
    .first()
  if (retired) throw new ConvexError('This save was reset. Reload to start again.')
}
