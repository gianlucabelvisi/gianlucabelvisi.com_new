import { ConvexError, v } from 'convex/values'
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { LEVELS, UNITS } from '../lib/rankfile/levels'
import { cleanName, runKey } from '../lib/rankfile/profile'
import { publicName } from '../lib/rankfile/names'
import { rankfileAvatar } from './rankfileValidators'

/**
 * Rank & File, the social side: public profiles ("cards"), the weekly league, friends, score boards for the
 * Daily challenge, Blitz and friend challenges, and challenge links.
 *
 * Identity: a player is known to the server by their secret 10-character code (the same one that restores
 * their progress, lib/rankfile/storage.ts). Other people only ever see a separate 8-character public id, made
 * here on first contact. Invite and challenge links carry the public id or a challenge code, never the secret.
 *
 * Scores are trusted from the client, as for Tetratro: this is a blog game among friends; the checks keep the
 * tables tidy, not cheat-proof.
 */

const CODE = /^[A-Z0-9]{10}$/
const PUBLIC = /^[A-Z0-9]{8}$/
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MODES = ['daily', 'blitz', 'challenge'] as const

function checkCode(player: string) {
  if (!CODE.test(player)) throw new ConvexError('Invalid player code')
}
function randomId(n: number) {
  let s = ''
  for (let i = 0; i < n; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return s
}
const num = (n: number, max: number) => (Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0)

async function publicIdOf(ctx: QueryCtx, player: string): Promise<string | null> {
  if (!CODE.test(player)) return null
  const row = await ctx.db.query('rankfileIds').withIndex('by_player', q => q.eq('player', player)).unique()
  return row?.publicId ?? null
}

/** The player's public id, created (with a bare card) the first time */
async function ensureId(ctx: MutationCtx, player: string): Promise<string> {
  checkCode(player)
  const existing = await publicIdOf(ctx, player)
  if (existing) return existing
  let publicId = randomId(8)
  while (await ctx.db.query('rankfileIds').withIndex('by_public', q => q.eq('publicId', publicId)).unique()) publicId = randomId(8)
  await ctx.db.insert('rankfileIds', { player, publicId })
  await ctx.db.insert('rankfileCards', { publicId, name: '', avatar: null, prestige: 0, xp: 0, streak: 0, week: '', weekXp: 0, listed: true, updated: Date.now() })
  return publicId
}

const cardOut = v.object({
  publicId: v.string(), name: v.string(), avatar: v.union(v.null(), rankfileAvatar), prestige: v.number(),
  xp: v.number(), streak: v.number(), weekXp: v.number(),
})
type CardOut = typeof cardOut.type

function toCard(c: Doc<'rankfileCards'>, week?: string): CardOut {
  return {
    publicId: c.publicId, name: publicName(c.name, c.publicId), avatar: c.avatar, prestige: c.prestige,
    xp: c.xp, streak: c.streak, weekXp: week === undefined || c.week === week ? c.weekXp : 0,
  }
}
async function cardOf(ctx: QueryCtx, publicId: string) {
  return ctx.db.query('rankfileCards').withIndex('by_public', q => q.eq('publicId', publicId)).unique()
}
async function friendIds(ctx: QueryCtx, publicId: string): Promise<string[]> {
  const rows = await ctx.db.query('rankfileFriends').withIndex('by_a', q => q.eq('a', publicId)).take(500)
  return rows.map(r => r.b)
}

/* ------------------------------------------------------------------ identity and cards */

/** Publish this player's card (name, avatar, XP, this week's XP). Returns their public id. Called after each sync. */
export const hello = mutation({
  args: {
    player: v.string(), name: v.string(), avatar: v.union(v.null(), rankfileAvatar), prestige: v.number(), xp: v.number(),
    streak: v.number(), week: v.string(), weekXp: v.number(), listed: v.boolean(),
  },
  returns: v.object({ publicId: v.string() }),
  handler: async (ctx, a) => {
    const publicId = await ensureId(ctx, a.player)
    const card = await cardOf(ctx, publicId)
    const saved = a.listed && a.avatar && cleanName(a.name)
      ? await ctx.db.query('rankfilePlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
      : null
    const profile = saved?.profile
    const completed = new Set(profile?.levels.filter(l => l.stars > 0).map(l => l.id))
    const stop = profile && (LEVELS.find(l => !completed.has(runKey(l.id, profile.prestige ?? 0))) ?? LEVELS[LEVELS.length - 1])
    const fields = {
      mapUnit: stop?.unit, mapLevel: stop?.n,
      name: cleanName(a.name), avatar: a.avatar, prestige: num(a.prestige, 99), xp: num(a.xp, 1e9), streak: num(a.streak, 1e5),
      week: /^\d{4}-W\d\d$/.test(a.week) ? a.week : '', weekXp: num(a.weekXp, 1e7), listed: a.listed, updated: Date.now(),
    }
    if (card) await ctx.db.patch(card._id, fields)
    else await ctx.db.insert('rankfileCards', { publicId, ...fields })
    return { publicId }
  },
})

/** Only public cards, with one extra slot in case the viewer is in the sample. */
export const mapPlayers = query({
  args: { viewer: v.string() },
  returns: v.array(v.object({ level: v.number(), name: v.string(), avatar: rankfileAvatar, publicId: v.string() })),
  handler: async (ctx, { viewer }) => {
    const groups = await Promise.all(UNITS.map(async unit => {
      const cards = await ctx.db.query('rankfileCards')
        .withIndex('by_map', q => q.eq('listed', true).eq('mapUnit', unit.n))
        .order('desc').take(7)
      return cards.flatMap(c => c.publicId !== viewer && c.mapLevel && c.avatar
        ? [{ level: c.mapLevel, name: publicName(c.name, c.publicId), avatar: c.avatar, publicId: c.publicId }]
        : []).slice(0, 6)
    }))
    return groups.flat()
  },
})

export const card = query({
  args: { publicId: v.string() },
  returns: v.union(v.null(), cardOut),
  handler: async (ctx, { publicId }) => {
    if (!PUBLIC.test(publicId)) return null
    const c = await cardOf(ctx, publicId)
    return c ? toCard(c) : null
  },
})

/* ------------------------------------------------------------------ league */

const ranked = v.object({ rank: v.number(), card: cardOut, me: v.boolean() })

/** This week's league: the top 30 public players by XP earned this week, and where you stand */
export const league = query({
  args: { week: v.string(), player: v.optional(v.string()) },
  returns: v.object({ top: v.array(ranked), me: v.union(v.null(), ranked), players: v.number() }),
  handler: async (ctx, { week, player }) => {
    const rows = await ctx.db.query('rankfileCards').withIndex('by_week', q => q.eq('week', week).gt('weekXp', 0)).order('desc').take(500)
    const listed = rows.filter(r => r.listed)
    const myId = player ? await publicIdOf(ctx, player) : null
    const top = listed.slice(0, 30).map((c, i) => ({ rank: i + 1, card: toCard(c, week), me: c.publicId === myId }))
    let me = null
    if (myId) {
      const mine = await cardOf(ctx, myId)
      if (mine && mine.week === week && mine.weekXp > 0) {
        const above = listed.filter(c => c.weekXp > mine.weekXp).length
        me = { rank: above + 1, card: toCard(mine, week), me: true }
      }
    }
    return { top, me, players: listed.length }
  },
})

/* ------------------------------------------------------------------ friends */

/** Your friends (and you), ordered by XP this week */
export const friends = query({
  args: { player: v.string(), week: v.string() },
  returns: v.array(ranked),
  handler: async (ctx, { player, week }) => {
    const myId = await publicIdOf(ctx, player)
    if (!myId) return []
    const ids = [myId, ...(await friendIds(ctx, myId))]
    const cards = (await Promise.all(ids.map(id => cardOf(ctx, id)))).filter((c): c is Doc<'rankfileCards'> => !!c)
    return cards
      .map(c => toCard(c, week))
      .sort((x, y) => y.weekXp - x.weekXp || y.xp - x.xp)
      .map((c, i) => ({ rank: i + 1, card: c, me: c.publicId === myId }))
  },
})

/** Become friends with the owner of an invite link. Friendship goes both ways. */
export const addFriend = mutation({
  args: { player: v.string(), friend: v.string() },
  returns: v.object({ ok: v.boolean(), reason: v.optional(v.string()), card: v.optional(cardOut), count: v.number() }),
  handler: async (ctx, { player, friend }) => {
    const myId = await ensureId(ctx, player)
    if (!PUBLIC.test(friend)) return { ok: false, reason: 'That invite link is broken.', count: 0 }
    if (friend === myId) return { ok: false, reason: 'That’s your own invite link.', count: 0 }
    const other = await cardOf(ctx, friend)
    if (!other) return { ok: false, reason: 'No player found for that link.', count: 0 }
    for (const [a, b] of [[myId, friend], [friend, myId]]) {
      const exists = await ctx.db.query('rankfileFriends').withIndex('by_a', q => q.eq('a', a).eq('b', b)).unique()
      if (!exists) await ctx.db.insert('rankfileFriends', { a, b })
    }
    const count = (await friendIds(ctx, myId)).length
    return { ok: true, card: toCard(other), count }
  },
})

export const removeFriend = mutation({
  args: { player: v.string(), friend: v.string() },
  returns: v.null(),
  handler: async (ctx, { player, friend }) => {
    const myId = await publicIdOf(ctx, player)
    if (!myId) return null
    for (const [a, b] of [[myId, friend], [friend, myId]]) {
      const row = await ctx.db.query('rankfileFriends').withIndex('by_a', q => q.eq('a', a).eq('b', b)).unique()
      if (row) await ctx.db.delete(row._id)
    }
    return null
  },
})

/* ------------------------------------------------------------------ scores */

const scoreArgs = { score: v.number(), ok: v.number(), tot: v.number(), ms: v.number(), grid: v.string() }
const scoreRow = v.object({ rank: v.number(), card: cardOut, score: v.number(), ok: v.number(), tot: v.number(), ms: v.number(), grid: v.string(), me: v.boolean() })

function cleanScore(a: { score: number; ok: number; tot: number; ms: number; grid: string }) {
  return { score: num(a.score, 1e6), ok: num(a.ok, 1000), tot: num(a.tot, 1000), ms: num(a.ms, 1e8), grid: a.grid.replace(/[^01]/g, '').slice(0, 120) }
}

/**
 * Record a score. Daily challenge and friend challenges keep your first attempt only (so a replay can't
 * improve it); Blitz keeps your best of the week.
 */
export const submitScore = mutation({
  args: { player: v.string(), mode: v.string(), key: v.string(), ...scoreArgs },
  returns: v.object({ rank: v.number(), total: v.number(), counted: v.boolean(), best: v.number() }),
  handler: async (ctx, a) => {
    if (!(MODES as readonly string[]).includes(a.mode)) throw new ConvexError('Unknown mode')
    if (!/^[A-Za-z0-9-]{1,16}$/.test(a.key)) throw new ConvexError('Invalid key')
    const publicId = await ensureId(ctx, a.player)
    const s = cleanScore(a)
    const existing = await ctx.db.query('rankfileScores').withIndex('by_player', q => q.eq('mode', a.mode).eq('key', a.key).eq('publicId', publicId)).unique()
    let counted = false
    if (!existing) {
      await ctx.db.insert('rankfileScores', { mode: a.mode, key: a.key, publicId, ...s, at: Date.now() })
      counted = true
    } else if (a.mode === 'blitz' && s.score > existing.score) {
      await ctx.db.patch(existing._id, { ...s, at: Date.now() })
      counted = true
    }
    const best = Math.max(s.score, existing?.score ?? 0)
    const better = await ctx.db.query('rankfileScores').withIndex('by_key', q => q.eq('mode', a.mode).eq('key', a.key).gt('score', best)).take(1000)
    const total = (await ctx.db.query('rankfileScores').withIndex('by_key', q => q.eq('mode', a.mode).eq('key', a.key)).take(5000)).length
    return { rank: better.length + 1, total, counted, best }
  },
})

/** A score board: everyone (public players), or just you and your friends */
export const scores = query({
  args: { mode: v.string(), key: v.string(), player: v.optional(v.string()), friendsOnly: v.optional(v.boolean()) },
  returns: v.object({ top: v.array(scoreRow), me: v.union(v.null(), scoreRow), total: v.number() }),
  handler: async (ctx, { mode, key, player, friendsOnly }) => {
    const myId = player ? await publicIdOf(ctx, player) : null
    const circle = friendsOnly && myId ? new Set([myId, ...(await friendIds(ctx, myId))]) : null
    const rows = await ctx.db.query('rankfileScores').withIndex('by_key', q => q.eq('mode', mode).eq('key', key)).order('desc').take(1000)
    const top: (typeof scoreRow.type)[] = []
    let me: typeof scoreRow.type | null = null
    let rank = 0
    for (const r of rows) {
      if (circle && !circle.has(r.publicId)) continue
      const c = await cardOf(ctx, r.publicId)
      if (!c) continue
      // people who opted out of public boards still appear among friends and to themselves
      const visible = circle || c.listed || r.publicId === myId
      if (!visible) continue
      rank++
      const row = { rank, card: toCard(c), score: r.score, ok: r.ok, tot: r.tot, ms: r.ms, grid: r.grid, me: r.publicId === myId }
      if (top.length < 25) top.push(row)
      if (row.me) me = row
      if (top.length >= 25 && (me || !myId)) break
    }
    return { top, me, total: rows.length }
  },
})

/* ------------------------------------------------------------------ challenges */

/** Turn a lesson you just played into a challenge link: same level, same seed, your score to beat */
export const createChallenge = mutation({
  args: { player: v.string(), levelId: v.string(), seed: v.string(), ...scoreArgs },
  returns: v.object({ code: v.string() }),
  handler: async (ctx, a) => {
    const publicId = await ensureId(ctx, a.player)
    if (!/^[a-z-]{1,24}$/.test(a.levelId) || !/^[a-z0-9]{1,16}$/.test(a.seed)) throw new ConvexError('Invalid challenge')
    let code = randomId(7)
    while (await ctx.db.query('rankfileChallenges').withIndex('by_code', q => q.eq('code', code)).unique()) code = randomId(7)
    await ctx.db.insert('rankfileChallenges', { code, levelId: a.levelId, seed: a.seed, from: publicId, at: Date.now() })
    await ctx.db.insert('rankfileScores', { mode: 'challenge', key: code, publicId, ...cleanScore(a), at: Date.now() })
    return { code }
  },
})

export const challenge = query({
  args: { code: v.string() },
  returns: v.union(v.null(), v.object({ code: v.string(), levelId: v.string(), seed: v.string(), from: v.union(v.null(), cardOut), fromScore: v.number(), at: v.number() })),
  handler: async (ctx, { code }) => {
    if (!/^[A-Z0-9]{7}$/.test(code)) return null
    const c = await ctx.db.query('rankfileChallenges').withIndex('by_code', q => q.eq('code', code)).unique()
    if (!c) return null
    const from = await cardOf(ctx, c.from)
    const fromScore = await ctx.db.query('rankfileScores').withIndex('by_player', q => q.eq('mode', 'challenge').eq('key', code).eq('publicId', c.from)).unique()
    return { code, levelId: c.levelId, seed: c.seed, from: from ? toCard(from) : null, fromScore: fromScore?.score ?? 0, at: c.at }
  },
})

export type { CardOut }

/** Lifetime standings. Only expose the public card, never a restore code. */
export const world = query({
  args: { cursor: v.union(v.null(), v.string()) },
  handler: async (ctx, { cursor }) => {
    const { page, continueCursor, isDone } = await ctx.db.query('rankfileCards')
      .withIndex('by_listed_xp', q => q.eq('listed', true))
      // A landing-page visit can create a blank card before a player signs up.
      .filter(q => q.or(q.neq(q.field('avatar'), null), q.gt(q.field('xp'), 0), q.neq(q.field('name'), '')))
      .order('desc').paginate({ cursor, numItems: 40 })
    return { cards: page.map(c => toCard(c)), cursor: isDone ? null : continueCursor }
  },
})
