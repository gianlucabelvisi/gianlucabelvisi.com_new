import { pageOf } from './profiles'
import type { MutationCtx } from './_generated/server'
import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'

async function account(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) throw new ConvexError('Sign in to join the conversation.')
  return identity.tokenIdentifier
}

function profile(ctx: QueryCtx, owner: string) {
  return ctx.db
    .query('commenters')
    .withIndex('by_owner', (q) => q.eq('owner', owner))
    .unique()
}

function vote(ctx: QueryCtx, comment: Id<'comments'>, owner: string) {
  return ctx.db
    .query('commentVotes')
    .withIndex('by_comment_owner', (q) => q.eq('comment', comment).eq('owner', owner))
    .unique()
}

function message(text: string) {
  const body = text.trim()
  if (!body || body.length > 3000) throw new ConvexError('Write between 1 and 3,000 characters.')
  return body
}

// Only accept images served by Clerk. Never publish account emails, IDs or token claims.
function image(url?: string) {
  if (url && url.length <= 2048 && /^https:\/\/img\.clerk\.com\/[a-zA-Z0-9_-]+={0,2}$/.test(url)) return url
}

export const myName = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    return identity ? ((await profile(ctx, identity.tokenIdentifier))?.name ?? '') : ''
  },
})

export const updateAvatar = mutation({
  args: { avatar: v.optional(v.string()) },
  handler: async (ctx, { avatar }) => {
    const row = await profile(ctx, await account(ctx))
    if (row) await ctx.db.patch(row._id, { avatar: image(avatar) })
  },
})

async function changeCount(ctx: MutationCtx, post: string, delta: number) {
  const row = await ctx.db
    .query('discussionCounts')
    .withIndex('by_post', (q) => q.eq('post', post))
    .unique()
  if (row) await ctx.db.patch(row._id, { count: Math.max(0, row.count + delta) })
  else {
    const count = (
      await ctx.db
        .query('comments')
        .withIndex('thread', (q) => q.eq('post', post))
        .collect()
    ).filter((r) => r.body).length
    await ctx.db.insert('discussionCounts', { post, count: count + delta })
  }
}

export const counts = query({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query('discussionCounts').collect())
      .filter((row) => row.count > 0)
      .map(({ post, count }) => ({ post, count })),
})

export const backfillCounts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const counts = new Map<string, number>()
    for await (const row of ctx.db.query('comments'))
      if (row.body) counts.set(row.post, (counts.get(row.post) ?? 0) + 1)
    for (const [post, count] of counts) {
      const row = await ctx.db
        .query('discussionCounts')
        .withIndex('by_post', (q) => q.eq('post', post))
        .unique()
      if (row) await ctx.db.patch(row._id, { count })
      else await ctx.db.insert('discussionCounts', { post, count })
    }
  },
})

export const list = query({
  args: {
    post: v.string(),
    parent: v.optional(v.id('comments')),
    sort: v.union(v.literal('top'), v.literal('new'), v.literal('old')),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { post, parent, sort, paginationOpts }) => {
    const viewer = (await ctx.auth.getUserIdentity())?.tokenIdentifier
    const threads = ctx.db.query('comments')
    const result = await (
      sort === 'top'
        ? threads.withIndex('popular', (q) => q.eq('post', post).eq('parent', parent))
        : threads.withIndex('thread', (q) => q.eq('post', post).eq('parent', parent))
    )
      .order(sort === 'old' ? 'asc' : 'desc')
      .paginate(paginationOpts)
    const page = await Promise.all(
      result.page.map(async (row) => {
        const author = row.body ? await profile(ctx, row.owner) : null
        const page = author ? await pageOf(ctx, row.owner) : null
        return {
          publicId: page?.listed ? page._id : undefined,
          id: row._id,
          time: row._creationTime,
          body: row.body,
          edited: !!row.edited,
          name: author?.name ?? 'Reader',
          avatar: author?.avatar,
          mine: !!row.body && viewer === row.owner,
          votes: row.votes,
          replies: row.replies,
          voted: !!(viewer && row.body && (await vote(ctx, row._id, viewer))),
          canRemove:
            !!viewer && !!row.body && (viewer === row.owner || viewer === process.env.COMMENT_MODERATOR),
        }
      }),
    )
    return { ...result, page }
  },
})

export const create = mutation({
  args: {
    post: v.string(),
    parent: v.optional(v.id('comments')),
    name: v.string(),
    avatar: v.optional(v.string()),
    text: v.string(),
  },
  handler: async (ctx, { post, parent, name, avatar, text }) => {
    const owner = await account(ctx)
    const body = message(text)
    if (!post.startsWith('/') || post.length > 512) throw new ConvexError('Invalid post.')
    const last = await ctx.db
      .query('comments')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .order('desc')
      .first()
    if (last && Date.now() - last._creationTime < 5000)
      throw new ConvexError('Wait a few seconds before posting again.')
    if (parent) {
      const root = await ctx.db.get(parent)
      if (!root || root.post !== post || root.parent || !root.body)
        throw new ConvexError('That thread is unavailable.')
      await ctx.db.patch(parent, { replies: root.replies + 1 })
    }
    const author = await profile(ctx, owner)
    if (!author) {
      const alias = name.trim()
      if (!alias || alias.length > 36 || /[@\r\n]/.test(alias))
        throw new ConvexError('Choose a public name, not an email address.')
      await ctx.db.insert('commenters', { owner, name: alias, avatar: image(avatar) })
    } else if (author.avatar !== image(avatar)) {
      await ctx.db.patch(author._id, { avatar: image(avatar) })
    }
    await changeCount(ctx, post, 1)
    const reply = await ctx.db.insert('comments', { post, parent, owner, body, votes: 0, replies: 0 })
    if (parent && process.env.RESEND_API_KEY) {
      const root = await ctx.db.get(parent)
      const recipient = root && root.owner !== owner ? await pageOf(ctx, root.owner) : null
      if (recipient?.notifications && Date.now() - (recipient.notifiedAt ?? 0) > 60000) {
        await ctx.db.patch(recipient._id, { notifiedAt: Date.now() })
        await ctx.scheduler.runAfter(30000, internal.replyMail.send, { reply })
      }
    }
    return reply
  },
})

export const edit = mutation({
  args: { id: v.id('comments'), text: v.string() },
  handler: async (ctx, { id, text }) => {
    const owner = await account(ctx)
    const row = await ctx.db.get(id)
    if (!row?.body || row.owner !== owner) throw new ConvexError('You can only edit your own comments.')
    await ctx.db.patch(id, { body: message(text), edited: true })
  },
})

export const clearVotes = internalMutation({
  args: { id: v.id('comments') },
  handler: async (ctx, { id }) => {
    const rows = await ctx.db
      .query('commentVotes')
      .withIndex('by_comment_owner', (q) => q.eq('comment', id))
      .take(100)
    for (const row of rows) await ctx.db.delete(row._id)
    if (rows.length === 100) await ctx.scheduler.runAfter(0, internal.comments.clearVotes, { id })
  },
})

export const remove = mutation({
  args: { id: v.id('comments') },
  handler: async (ctx, { id }) => {
    const owner = await account(ctx)
    const row = await ctx.db.get(id)
    if (!row?.body || (row.owner !== owner && owner !== process.env.COMMENT_MODERATOR))
      throw new ConvexError('Cannot delete this comment.')
    await changeCount(ctx, row.post, -1)
    if (row.votes) await ctx.scheduler.runAfter(0, internal.comments.clearVotes, { id })
    // Keep a placeholder only while there are replies to preserve.
    if (row.replies) await ctx.db.patch(id, { body: '', votes: 0 })
    else await ctx.db.delete(id)
    if (row.parent) {
      const parent = await ctx.db.get(row.parent)
      if (parent && !parent.body && parent.replies === 1) await ctx.db.delete(row.parent)
      else if (parent) await ctx.db.patch(parent._id, { replies: parent.replies - 1 })
    }
  },
})

export const toggleVote = mutation({
  args: { id: v.id('comments') },
  handler: async (ctx, { id }) => {
    const owner = await account(ctx)
    const row = await ctx.db.get(id)
    if (!row?.body || row.owner === owner) throw new ConvexError('Cannot vote on this comment.')
    const existing = await vote(ctx, id, owner)
    if (existing) await ctx.db.delete(existing._id)
    else await ctx.db.insert('commentVotes', { comment: id, owner })
    await ctx.db.patch(id, { votes: row.votes + (existing ? -1 : 1) })
  },
})
