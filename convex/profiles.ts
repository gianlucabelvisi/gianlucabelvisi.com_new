import { ConvexError, v } from 'convex/values'
import { paginationOptsValidator } from 'convex/server'
import { query, mutation, type QueryCtx, type MutationCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'

async function identity(ctx: QueryCtx) {
  const who = await ctx.auth.getUserIdentity()
  if (!who) throw new ConvexError('Sign in first.')
  return who
}
export function pageOf(ctx: QueryCtx, owner: string) {
  return ctx.db
    .query('playerPages')
    .withIndex('by_owner', (q) => q.eq('owner', owner))
    .unique()
}
const saves = (ctx: QueryCtx, owner: string) =>
  ctx.db
    .query('gameAccounts')
    .withIndex('by_owner_game', (q) => q.eq('owner', owner))
    .collect()

async function summary(ctx: QueryCtx, owner: string) {
  const rows = await saves(ctx, owner)
  const code = (game: string) => rows.find((r) => r.game === game)?.player
  const a = code('avanti'),
    r = code('rank-and-file'),
    t = code('tetratro')
  const [av, rf, tt] = await Promise.all([
    a
      ? ctx.db
          .query('avantiPlayers')
          .withIndex('by_player', (q) => q.eq('player', a))
          .unique()
      : null,
    r
      ? ctx.db
          .query('rankfilePlayers')
          .withIndex('by_player', (q) => q.eq('player', r))
          .unique()
      : null,
    t
      ? ctx.db
          .query('tetratroPlayers')
          .withIndex('by_player', (q) => q.eq('player', t))
          .unique()
      : null,
  ])
  return {
    avanti: a ? { xp: av?.progress.xp ?? 0, days: Object.keys(av?.progress.days ?? {}).length } : null,
    chess: r
      ? { xp: rf?.profile.xp ?? 0, stars: rf?.profile.levels.reduce((sum, l) => sum + l.stars, 0) ?? 0 }
      : null,
    blocks: t ? { runs: tt?.runs ?? 0, wins: tt?.wins ?? 0, best: tt?.bestProduction ?? 0 } : null,
  }
}

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const who = await identity(ctx)
    const owner = who.tokenIdentifier
    const page = await pageOf(ctx, owner)
    const commenter = await ctx.db
      .query('commenters')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .unique()
    return {
      stats: await summary(ctx, owner),
      name: page?.name || commenter?.name || '',
      listed: !!page?.listed,
      id: page?._id,
      moderator: owner === process.env.COMMENT_MODERATOR,
      notifications: !!page?.notifications,
      emailReady: !!(process.env.RESEND_API_KEY && who.email && who.emailVerified),
    }
  },
})

export const publicPage = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const key = ctx.db.normalizeId('playerPages', id)
    const page = key ? await ctx.db.get(key) : null
    if (!page?.listed) return null
    return { name: page.name, stats: await summary(ctx, page.owner) }
  },
})

export const configure = mutation({
  args: { name: v.string(), listed: v.boolean(), notifications: v.boolean() },
  handler: async (ctx, args) => {
    const who = await identity(ctx),
      owner = who.tokenIdentifier
    const page = await pageOf(ctx, owner)
    const name = args.name.trim()
    if ((args.listed && !name) || name.length > 36 || /[@\r\n]/.test(name))
      throw new ConvexError('Choose a public name up to 36 characters without an email address.')
    if (args.notifications && (!who.emailVerified || !who.email || !process.env.RESEND_API_KEY))
      throw new ConvexError('Email notifications require a verified address and a configured sender.')
    const data = {
      owner,
      name,
      listed: args.listed,
      notifications: args.notifications ? who.email : undefined,
    }
    if (page) await ctx.db.patch(page._id, data)
    else await ctx.db.insert('playerPages', data)
  },
})

export const history = query({
  args: { paginationOpts: paginationOptsValidator, moderate: v.boolean() },
  handler: async (ctx, { paginationOpts, moderate }) => {
    const owner = (await identity(ctx)).tokenIdentifier
    if (moderate && owner !== process.env.COMMENT_MODERATOR)
      throw new ConvexError('Moderator access required.')
    const q = ctx.db.query('comments')
    const data = await (moderate ? q : q.withIndex('by_owner', (q) => q.eq('owner', owner)))
      .order('desc')
      .paginate(paginationOpts)
    return {
      ...data,
      page: data.page
        .filter((r) => r.body)
        .map((r) => ({ id: r._id, post: r.post, body: r.body, time: r._creationTime, reply: !!r.parent })),
    }
  },
})

// Resolve the save server-side. Never accept a player code or another user's ID as a reset target.
async function erase(ctx: MutationCtx, row: Doc<'gameAccounts'>) {
  const { game, player } = row
  if (!player) return
  const shared = await ctx.db
    .query('gameAccounts')
    .withIndex('by_code', (q) => q.eq('game', game).eq('player', player))
    .take(2)
  if (shared.length > 1)
    throw new ConvexError('This save is linked to multiple accounts. It cannot be erased here.')
  if (game === 'avanti') {
    const a = await ctx.db
      .query('avantiPlayers')
      .withIndex('by_player', (q) => q.eq('player', player))
      .unique()
    if (a) await ctx.db.delete(a._id)
  } else if (game === 'rank-and-file') {
    const p = await ctx.db
      .query('rankfilePlayers')
      .withIndex('by_player', (q) => q.eq('player', player))
      .unique()
    if (p) await ctx.db.delete(p._id)
    const link = await ctx.db
      .query('rankfileIds')
      .withIndex('by_player', (q) => q.eq('player', player))
      .unique()
    if (link) {
      const id = link.publicId
      const groups = await Promise.all([
        ctx.db
          .query('rankfileCards')
          .withIndex('by_public', (q) => q.eq('publicId', id))
          .collect(),
        ctx.db
          .query('rankfileScores')
          .withIndex('by_public', (q) => q.eq('publicId', id))
          .collect(),
        ctx.db
          .query('rankfileFriends')
          .withIndex('by_a', (q) => q.eq('a', id))
          .collect(),
        ctx.db
          .query('rankfileFriends')
          .withIndex('by_b', (q) => q.eq('b', id))
          .collect(),
        ctx.db
          .query('rankfileChallenges')
          .withIndex('by_from', (q) => q.eq('from', id))
          .collect(),
      ])
      for (const group of groups) for (const item of group) await ctx.db.delete(item._id)
      await ctx.db.delete(link._id)
    }
  } else if (game === 'tetratro') {
    const t = await ctx.db
      .query('tetratroPlayers')
      .withIndex('by_player', (q) => q.eq('player', player))
      .unique()
    if (t) await ctx.db.delete(t._id)
    for (const run of await ctx.db
      .query('tetratroRuns')
      .withIndex('by_player', (q) => q.eq('player', player))
      .collect())
      await ctx.db.delete(run._id)
  }
  await ctx.db.insert('retiredPlayers', { game, player })
}

export const reset = mutation({
  args: {
    target: v.union(v.literal('avanti'), v.literal('rank-and-file'), v.literal('tetratro'), v.literal('all')),
  },
  handler: async (ctx, { target }) => {
    const owner = (await identity(ctx)).tokenIdentifier
    const rows = await saves(ctx, owner)
    for (const game of ['avanti', 'rank-and-file', 'tetratro']) {
      if (target !== 'all' && target !== game) continue
      const row = rows.find((r) => r.game === game)
      if (row) await erase(ctx, row)
      const tombstone = { game, owner, player: '', revision: (row?.revision ?? 0) + 1, played: 0 }
      if (row) await ctx.db.replace(row._id, tombstone)
      else await ctx.db.insert('gameAccounts', tombstone)
    }
  },
})
