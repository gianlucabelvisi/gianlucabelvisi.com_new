import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'

/**
 * Pantelleria 3D (public/pantelleria-3d, framed by pages/pantelleria.tsx): each visitor's islander, the storybook
 * character made in the viewer's creator. Players are anonymous: the browser makes up a secret id (localStorage
 * pan.player) and sends it with every call; everything other people will see (multiplayer, later) goes by publicId.
 * The look is plain data from public/pantelleria-3d/islander.js (option ids and palette indices); the viewer cleans
 * unknown values itself, so here we only keep it small and flat.
 */

const MAX_NAME = 24
const MAX_KEYS = 40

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

const profile = v.object({ publicId: v.string(), name: v.string(), look, updated: v.number() })

/** This browser's islander, or null the first time */
export const me = query({
  args: { player: v.string() },
  returns: v.union(v.null(), profile),
  handler: async (ctx, { player }) => {
    checkPlayer(player)
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', player)).unique()
    return p ? { publicId: p.publicId, name: p.name, look: p.look, updated: p.updated } : null
  },
})

/** Create or update this browser's islander */
export const save = mutation({
  args: { player: v.string(), name: v.string(), look },
  returns: v.object({ publicId: v.string(), updated: v.number() }),
  handler: async (ctx, a) => {
    checkPlayer(a.player)
    checkLook(a.look)
    const name = cleanName(a.name), updated = Date.now()
    const p = await ctx.db.query('panPlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    if (p) {
      await ctx.db.patch(p._id, { name, look: a.look, updated })
      return { publicId: p.publicId, updated }
    }
    let publicId = newPublicId()
    while (await ctx.db.query('panPlayers').withIndex('by_public', q => q.eq('publicId', publicId)).unique()) publicId = newPublicId()
    await ctx.db.insert('panPlayers', { player: a.player, publicId, name, look: a.look, updated })
    return { publicId, updated }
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
