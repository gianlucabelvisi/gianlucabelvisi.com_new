import { checkActive } from './retired'
import { ConvexError, v } from 'convex/values'
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { LEVELS, UNITS } from '../lib/rankfile/levels'
import { cleanName, runKey, sanitizeProfile } from '../lib/rankfile/profile'
import { boardOpen, earnableXp, plausible, type Score } from '../lib/rankfile/scoring'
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
 * Rounds are played and counted in the browser. lib/rankfile/scoring.ts turns away scores and weekly XP that no
 * round could have produced; someone determined can still send a believable one.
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
  await checkActive(ctx, 'rank-and-file', player)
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
    const saved = await ctx.db.query('rankfilePlayers').withIndex('by_player', q => q.eq('player', a.player)).unique()
    const earnable = saved ? earnableXp(sanitizeProfile(saved.profile), a.week) : 0
    const profile = a.listed && a.avatar && cleanName(a.name) ? saved?.profile : undefined
    const completed = new Set(profile?.levels.filter(l => l.stars > 0).map(l => l.id))
    const stop = profile && (LEVELS.find(l => !completed.has(runKey(l.id, profile.prestige ?? 0))) ?? LEVELS[LEVELS.length - 1])
    const fields = {
      mapUnit: stop?.unit, mapLevel: stop?.n,
      name: cleanName(a.name), avatar: a.avatar, prestige: num(a.prestige, 99), xp: num(a.xp, 1e9), streak: num(a.streak, 1e5),
      week: /^\d{4}-W\d\d$/.test(a.week) ? a.week : '', weekXp: num(a.weekXp, earnable), listed: a.listed, updated: Date.now(),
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

type Mode = (typeof MODES)[number]
const isMode = (m: string): m is Mode => (MODES as readonly string[]).includes(m)
const scoreOf = ({ score, ok, tot, ms, grid }: Score): Score => ({ score, ok, tot, ms, grid })
/** Rows from before the checks existed: impossible ones stay off the boards */
const honest = (r: Doc<'rankfileScores'>) => isMode(r.mode) && plausible(r.mode, r, false)

/**
 * Record a score. Daily challenge and friend challenges keep your first attempt only (so a replay can't
 * improve it); Blitz keeps your best of the week.
 */
export const submitScore = mutation({
  args: { player: v.string(), mode: v.string(), key: v.string(), ...scoreArgs },
  returns: v.object({ rank: v.number(), total: v.number(), counted: v.boolean(), best: v.number() }),
  handler: async (ctx, a) => {
    if (!isMode(a.mode)) throw new ConvexError('Unknown mode')
    let rules = a.mode
    if (a.mode === 'challenge') {
      const c = await ctx.db.query('rankfileChallenges').withIndex('by_code', q => q.eq('code', a.key)).unique()
      if (!c) throw new ConvexError('Unknown challenge')
      if (c.levelId === 'blitz') rules = 'blitz'
    } else if (!boardOpen(a.mode, a.key, Date.now())) throw new ConvexError('That board is closed')
    if (!plausible(rules, a)) throw new ConvexError('That score isn’t possible')
    const publicId = await ensureId(ctx, a.player)
    const s = scoreOf(a)
    const existing = await ctx.db.query('rankfileScores').withIndex('by_player', q => q.eq('mode', a.mode).eq('key', a.key).eq('publicId', publicId)).unique()
    let counted = false
    if (!existing) {
      await ctx.db.insert('rankfileScores', { mode: a.mode, key: a.key, publicId, ...s, at: Date.now() })
      counted = true
    } else if (a.mode === 'blitz' && (s.score > existing.score || !honest(existing))) {
      await ctx.db.patch(existing._id, { ...s, at: Date.now() })
      counted = true
    }
    const best = counted ? s.score : existing!.score
    const all = (await ctx.db.query('rankfileScores').withIndex('by_key', q => q.eq('mode', a.mode).eq('key', a.key)).take(5000)).filter(honest)
    return { rank: all.filter(r => r.score > best).length + 1, total: all.length, counted, best }
  },
})

/** A score board: everyone (public players), or just you and your friends */
export const scores = query({
  args: { mode: v.string(), key: v.string(), player: v.optional(v.string()), friendsOnly: v.optional(v.boolean()) },
  returns: v.object({ top: v.array(scoreRow), me: v.union(v.null(), scoreRow), total: v.number() }),
  handler: async (ctx, { mode, key, player, friendsOnly }) => {
    const myId = player ? await publicIdOf(ctx, player) : null
    const circle = friendsOnly && myId ? new Set([myId, ...(await friendIds(ctx, myId))]) : null
    const rows = (await ctx.db.query('rankfileScores').withIndex('by_key', q => q.eq('mode', mode).eq('key', key)).order('desc').take(1000)).filter(honest)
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

/** Rounds one friend may have waiting from another */
const MAX_WAITING = 5
const TWO_WEEKS = 14 * 864e5

const scoreIn = async (ctx: QueryCtx, code: string, publicId: string) =>
  (await ctx.db.query('rankfileScores').withIndex('by_player', q => q.eq('mode', 'challenge').eq('key', code).eq('publicId', publicId)).unique())?.score ?? null

/**
 * Turn a round you just played into a challenge: same level, same seed, your score to beat. Without `to` it is a
 * link anyone can open; with it, the round goes straight to that friend's inbox as well.
 */
export const createChallenge = mutation({
  args: { player: v.string(), levelId: v.string(), seed: v.string(), to: v.optional(v.string()), ...scoreArgs },
  returns: v.object({ code: v.string() }),
  handler: async (ctx, a) => {
    if (!/^[a-z-]{1,24}$/.test(a.levelId) || !/^[a-z0-9]{1,16}$/.test(a.seed)) throw new ConvexError('Invalid challenge')
    if (!plausible(a.levelId === 'blitz' ? 'blitz' : 'challenge', a, false)) throw new ConvexError('That score isn’t possible')
    const publicId = await ensureId(ctx, a.player)
    if (a.to) {
      if (!(await friendIds(ctx, publicId)).includes(a.to)) throw new ConvexError('Not a friend')
      const recent = await ctx.db.query('rankfileChallenges').withIndex('by_to', q => q.eq('to', a.to).gt('at', Date.now() - TWO_WEEKS)).collect()
      const mine = recent.filter(c => c.from === publicId)
      const open = (await Promise.all(mine.map(c => scoreIn(ctx, c.code, a.to!)))).filter(x => x === null)
      if (open.length >= MAX_WAITING) throw new ConvexError('Enough rounds waiting')
    }
    let code = randomId(7)
    while (await ctx.db.query('rankfileChallenges').withIndex('by_code', q => q.eq('code', code)).unique()) code = randomId(7)
    await ctx.db.insert('rankfileChallenges', { code, levelId: a.levelId, seed: a.seed, from: publicId, to: a.to, at: Date.now() })
    await ctx.db.insert('rankfileScores', { mode: 'challenge', key: code, publicId, ...scoreOf(a), at: Date.now() })
    return { code }
  },
})

const waiting = v.object({ code: v.string(), levelId: v.string(), seed: v.string(), from: cardOut, fromScore: v.number(), at: v.number() })
const sent = v.object({ code: v.string(), levelId: v.string(), to: cardOut, mine: v.number(), theirs: v.union(v.null(), v.number()), at: v.number() })

/** Rounds friends sent you that you haven't played, and how the ones you sent turned out (the last two weeks) */
export const inbox = query({
  args: { player: v.string() },
  returns: v.object({ waiting: v.array(waiting), sent: v.array(sent) }),
  handler: async (ctx, { player }) => {
    const me = await publicIdOf(ctx, player)
    if (!me) return { waiting: [], sent: [] }
    const since = Date.now() - TWO_WEEKS
    const got = await ctx.db.query('rankfileChallenges').withIndex('by_to', q => q.eq('to', me).gt('at', since)).order('desc').take(30)
    const gave = await ctx.db.query('rankfileChallenges').withIndex('by_from', q => q.eq('from', me).gt('at', since)).order('desc').take(60)
    const incoming = await Promise.all(got.map(async c => {
      const from = await cardOf(ctx, c.from)
      if (!from || (await scoreIn(ctx, c.code, me)) !== null) return []
      return [{ code: c.code, levelId: c.levelId, seed: c.seed, from: toCard(from), fromScore: (await scoreIn(ctx, c.code, c.from)) ?? 0, at: c.at }]
    }))
    const outgoing = await Promise.all(gave.filter(c => c.to).slice(0, 10).map(async c => {
      const to = await cardOf(ctx, c.to!)
      return to ? [{ code: c.code, levelId: c.levelId, to: toCard(to), mine: (await scoreIn(ctx, c.code, me)) ?? 0, theirs: await scoreIn(ctx, c.code, c.to!), at: c.at }] : []
    }))
    return { waiting: incoming.flat(), sent: outgoing.flat() }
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
    return { code, levelId: c.levelId, seed: c.seed, from: from ? toCard(from) : null, fromScore: (await scoreIn(ctx, code, c.from)) ?? 0, at: c.at }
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
