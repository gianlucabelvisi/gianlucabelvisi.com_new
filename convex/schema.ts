import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { rankfileProfile } from './rankfileValidators'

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

export default defineSchema({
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
  }).index('by_player', ['player']),
  // Rank & File (convex/rankfile.ts): one progress record per anonymous player, the shape of lib/rankfile/profile.ts
  rankfilePlayers: defineTable({
    player: v.string(),
    profile: rankfileProfile,
  }).index('by_player', ['player']),
})
