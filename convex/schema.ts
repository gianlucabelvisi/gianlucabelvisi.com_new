import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { rankfileAvatar, rankfileProfile } from './rankfileValidators'
import { avantiProgress } from './avantiValidators'

/**
 * Everything the blog remembers about its readers' activity, as plain counters.
 *
 *   kind       subject            key              example
 *   view       post path          ""               ("view", "/chess", "") -> 1204
 *   reaction   post path          reaction name    ("reaction", "/chess", "lol") -> 31
 *   poll       poll id            answer index     ("poll", "rabbit-hole-bed", "0") -> 58
 *   unicorn    page name          button id        ("unicorn", "doggo", "13") -> 402
 *
 * One table rather than four: they are all "a number that goes up", and one index answers both questions
 * the site asks ("everything for this subject" and "this exact counter").
 * The public functions live next to this file, one module per feature (views.ts, reactions.ts, polls.ts, unicorns.ts).
 */
export const counterKind = v.union(
  v.literal('view'),
  v.literal('reaction'),
  v.literal('poll'),
  v.literal('unicorn'),
)

const panSpot = v.object({ x: v.number(), y: v.number(), h: v.number() })

export default defineSchema({
  playerPages: defineTable({
    owner: v.string(), name: v.string(), listed: v.boolean(),
    notifications: v.optional(v.string()), notifiedAt: v.optional(v.number()),
  }).index('by_owner', ['owner']),
  retiredPlayers: defineTable({game:v.string(),player:v.string()}).index('code',['game','player']),
  discussionCounts: defineTable({post:v.string(), count:v.number()}).index('by_post',['post']),
  commenters: defineTable({
    owner: v.string(), name: v.string(), avatar: v.optional(v.string()),
  }).index('by_owner', ['owner']),
  comments: defineTable({
    post: v.string(), owner: v.string(), body: v.string(),
    parent: v.optional(v.id('comments')), edited: v.optional(v.boolean()),
    votes: v.number(), replies: v.number(),
  }).index('thread', ['post', 'parent'])
    .index('popular', ['post', 'parent', 'votes'])
    .index('by_owner', ['owner']),
  commentVotes: defineTable({
    comment: v.id('comments'), owner: v.string(),
  }).index('by_comment_owner', ['comment', 'owner']),
  gameAccounts: defineTable({
    owner: v.string(),
    game: v.string(),
    player: v.string(),
    checkpoint: v.optional(v.string()),
    revision: v.number(),
    played: v.number(),
  }).index('by_owner_game', ['owner', 'game']).index('by_code',['game','player']),
  apartmentLayouts: defineTable({
    key: v.string(),
    furniture: v.string(),
    revision: v.number(),
  }).index('by_key', ['key']),

  counters: defineTable({
    kind: counterKind,
    subject: v.string(),
    key: v.string(),
    count: v.number(),
  }).index('by_subject', ['kind', 'subject', 'key']),
  // Tetratro (convex/tetratro.ts): one row per finished run, and one record per anonymous player
  tetratroRuns: defineTable({
    player: v.string(),
    name: v.string(),
    plan: v.number(),
    production: v.number(),
    bestClear: v.number(),
    won: v.boolean(),
    ministry: v.string(),
    tetrises: v.number(),
    /** the player's avatar at the time of the run (JSON, lib/tetratro/avatar.ts) */
    avatar: v.optional(v.string()),
    /** plan × 1e12 + production: one number to sort the Honour Board by */
    rank: v.number(),
  })
    .index('by_rank', ['rank'])
    .index('by_player', ['player']),
  tetratroPlayers: defineTable({
    player: v.string(),
    runs: v.number(),
    wins: v.number(),
    bestPlan: v.number(),
    bestProduction: v.number(),
    bestClear: v.number(),
    tetrises: v.number(),
    /** chosen display name and avatar (JSON, lib/tetratro/avatar.ts) */
    name: v.optional(v.string()),
    avatar: v.optional(v.string()),
  }).index('by_player', ['player']),
  // Rank & File (convex/rankfile.ts): one progress record per anonymous player, the shape of lib/rankfile/profile.ts
  // Avanti (convex/avanti.ts): one record per anonymous player code, merged on every save
  avantiPlayers: defineTable({
    player: v.string(),
    progress: avantiProgress,
    /** The chapter the learner is on (its id; a number in older rows), as their device last reported it: where their character stands */
    at: v.optional(v.union(v.number(), v.string())),
    /** Last save (ms): the most recently active players get the places on the map */
    seen: v.optional(v.number()),
  }).index('by_player', ['player']),
  rankfilePlayers: defineTable({
    player: v.string(),
    profile: rankfileProfile,
  }).index('by_player', ['player']),
  // Rank & File social (convex/rankfileSocial.ts). The secret player code never leaves rankfilePlayers / rankfileIds:
  // everything shown to other people goes by a separate public id.
  rankfileIds: defineTable({
    player: v.string(),
    publicId: v.string(),
  }).index('by_player', ['player']).index('by_public', ['publicId']),
  rankfileCards: defineTable({
    publicId: v.string(),
    name: v.string(),
    avatar: v.union(v.null(), rankfileAvatar),
    prestige: v.number(),
    xp: v.number(),
    streak: v.number(),
    /** ISO week (2026-W50) the weekXp belongs to */
    week: v.string(),
    weekXp: v.number(),
    /** false: the player asked not to appear on public leaderboards (friends still see them) */
    listed: v.boolean(),
    mapUnit: v.optional(v.number()),
    mapLevel: v.optional(v.number()),
    updated: v.number(),
  }).index('by_public', ['publicId']).index('by_week', ['week', 'weekXp']).index('by_listed_xp', ['listed', 'xp']).index('by_map', ['listed', 'mapUnit', 'updated']),
  rankfileFriends: defineTable({
    a: v.string(),
    b: v.string(),
  }).index('by_a', ['a', 'b']).index('by_b', ['b']),
  rankfileScores: defineTable({
    /** daily (key = YYYY-MM-DD), blitz (key = ISO week), challenge (key = challenge code) */
    mode: v.string(),
    key: v.string(),
    publicId: v.string(),
    score: v.number(),
    ok: v.number(),
    tot: v.number(),
    ms: v.number(),
    /** one character per answer: 1 right, 0 wrong */
    grid: v.string(),
    at: v.number(),
  }).index('by_public', ['publicId']).index('by_key', ['mode', 'key', 'score']).index('by_player', ['mode', 'key', 'publicId']),
  // Pantelleria 3D (convex/pantelleria.ts): one islander per anonymous player. `player` is the browser's secret id;
  // `publicId` is what other players see. `look` is flat data from public/pantelleria-3d/islander.js.
  panHouseholds: defineTable({
    publicId: v.string(),
    state: v.object({
      home: v.optional(panSpot),
      garage: v.object({
        panda: v.optional(panSpot), rally: v.optional(panSpot),
        vespa: v.optional(panSpot), kart: v.optional(panSpot),
      }),
    }),
  }).index('by_public', ['publicId']),
  panPlayers: defineTable({
    player: v.string(),
    publicId: v.string(),
    name: v.string(),
    look: v.record(v.string(), v.union(v.string(), v.number(), v.boolean())),
    updated: v.number(),
    /** Gianluca's own browsers: sees every report, may publish test bots (set with pantelleria:setOwner, CLI only) */
    owner: v.optional(v.boolean()),
  }).index('by_player', ['player']).index('by_public', ['publicId']),
  // Pantelleria multiplayer (convex/pantelleria.ts): one row per islander (or test bot) out on the island, updated a
  // couple of times a second while they walk, drive or fly; rows older than a minute are swept by move().
  panPresence: defineTable({
    publicId: v.string(),
    name: v.string(),
    /** only in rows from before panBotLooks existed */
    look: v.optional(v.record(v.string(), v.union(v.string(), v.number(), v.boolean()))),
    bot: v.optional(v.boolean()),
    x: v.number(), y: v.number(), z: v.number(), h: v.number(), v: v.number(),
    mode: v.string(),
    vehicle: v.string(),
    t: v.number(),
  }).index('by_public', ['publicId']).index('by_t', ['t']),
  // What each test bot looks like. Kept apart from panPresence so that moving a bot doesn't read and rewrite its look;
  // removed together with its presence row.
  panBotLooks: defineTable({
    publicId: v.string(),
    look: v.record(v.string(), v.union(v.string(), v.number(), v.boolean())),
  }).index('by_public', ['publicId']),
  // Pantelleria problem reports (convex/pantelleria.ts): pins dropped in the viewer on roads, houses, walls… that are wrong
  panReports: defineTable({
    publicId: v.string(),
    name: v.string(),
    kind: v.string(),
    target: v.string(),
    note: v.string(),
    x: v.number(), y: v.number(), z: v.number(),
    view: v.object({ x: v.number(), y: v.number(), dist: v.number(), heading: v.number(), tilt: v.number() }),
    /** a rectangle drawn on the ground: x0, y0 … x3, y3 */
    area: v.optional(v.array(v.number())),
    /** open → review (a fix is in, the owner has to look) → fixed, or back to open; also wontfix, published (memories) */
    status: v.string(),
    /** what was changed, from whoever fixed it */
    fix: v.optional(v.string()),
    /** what the owner said when sending the last fix back, and how many times that happened */
    feedback: v.optional(v.string()),
    rejected: v.optional(v.number()),
    at: v.number(),
  }).index('by_status', ['status', 'at']).index('by_author', ['publicId', 'at']),
  rankfileChallenges: defineTable({
    code: v.string(),
    levelId: v.string(),
    seed: v.string(),
    from: v.string(),
    /** a rematch or a direct challenge: the friend it waits for */
    to: v.optional(v.string()),
    at: v.number(),
  }).index('by_code', ['code']).index('by_to', ['to', 'at']).index('by_from', ['from', 'at']),
})
