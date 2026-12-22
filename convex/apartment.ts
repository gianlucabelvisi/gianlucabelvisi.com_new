import { v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'

// Anonymous viewers each hold a random bearer key. Never list layouts or
// include the key in public layout links.
async function find(ctx: Pick<QueryCtx, 'db'>, key: string) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Invalid layout key')
  return ctx.db.query('apartmentLayouts').withIndex('by_key', q => q.eq('key', key)).unique()
}

export const load = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const row = await find(ctx, key)
    return row && { revision: row.revision, furniture: row.furniture }
  },
})

export const save = mutation({
  args: { key: v.string(), furniture: v.string(), expected: v.number() },
  handler: async (ctx, { key, furniture, expected }) => {
    if (furniture.length > 32768) throw new Error('Layout too large')
    const data = JSON.parse(furniture)
    if (!data || !data.f || data.v !== 1 || typeof data.f !== 'object' || Array.isArray(data.f))
      throw new Error('Invalid furniture')
    const row = await find(ctx, key)
    // An interrupted save can be retried even if the original already committed.
    if (row?.furniture === furniture) return row.revision
    if ((row?.revision ?? 0) !== expected) return null
    const revision = expected + 1
    if (row) await ctx.db.patch(row._id, { furniture, revision })
    else await ctx.db.insert('apartmentLayouts', { key, furniture, revision })
    return revision
  },
})
