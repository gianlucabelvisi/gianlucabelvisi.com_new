import { v } from 'convex/values'

/** lib/rankfile/profile.ts `AvatarSpec`: indices into the option lists of components/rankfile/Avatar.tsx */
export const rankfileAvatar = v.object({
  p: v.number(), c: v.number(), e: v.number(), m: v.number(), x: v.number(), b: v.number(),
  w: v.optional(v.number()), f: v.optional(v.number()), g: v.optional(v.number()), n: v.optional(v.number()),
  t: v.optional(v.number()), r: v.optional(v.number()), k: v.optional(v.number()),
})

/** Validator for lib/rankfile/profile.ts `Profile` (kept in its own file so schema.ts and rankfile.ts can share it) */
export const rankfileProfile = v.object({
  v: v.literal(1),
  xp: v.number(),
  levels: v.array(v.object({ id: v.string(), stars: v.number(), best: v.number(), plays: v.number() })),
  days: v.array(v.object({ d: v.string(), xp: v.number(), n: v.number(), ok: v.number(), tot: v.number(), ms: v.number() })),
  sq: v.object({ ok: v.array(v.number()), bad: v.array(v.number()), ms: v.array(v.number()) }),
  bestStreak: v.number(),
  goal: v.number(),
  updated: v.number(),
  /** optional: records saved before prestige existed don't have it */
  prestige: v.optional(v.number()),
  name: v.optional(v.string()),
  ach: v.optional(v.array(v.string())),
  best: v.optional(v.object({
    combo: v.number(), quick: v.number(), blitz: v.number(), blitzOk: v.number(), dailies: v.number(), lastDaily: v.string(), sent: v.number(), friends: v.number(),
  })),
  avatar: v.optional(v.union(v.null(), rankfileAvatar)),
  skills: v.optional(v.record(v.string(), v.object({ ok: v.number(), bad: v.number() }))),
  review: v.optional(v.array(v.object({ id: v.string(), box: v.number(), due: v.string(), at: v.number() }))),
})
