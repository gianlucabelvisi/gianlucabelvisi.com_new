import { v } from 'convex/values'

/** lib/avanti/avatar.ts `AvatarSpec`: option ids (strings), so new options can be added anywhere */
export const avantiAvatar = v.object({
  skin: v.string(), hair: v.string(), hairColor: v.string(), eyes: v.string(), mouth: v.string(),
  outfit: v.string(), outfitColor: v.string(), hat: v.string(), face: v.string(), neck: v.string(), held: v.string(),
})

/** Validator for lib/avanti/progress.ts `Progress` (its own file so schema.ts and avanti.ts can share it) */
export const avantiProgress = v.object({
  v: v.literal(2),
  ready: v.boolean(),
  name: v.string(),
  avatar: avantiAvatar,
  lang: v.union(v.literal('en'), v.literal('ru'), v.literal('es'), v.literal('fr')),
  showTr: v.boolean(),
  music: v.boolean(),
  sfx: v.boolean(),
  /** Optional: saves from before the map showed other players don't have it */
  onMap: v.optional(v.boolean()),
  xp: v.number(),
  days: v.record(v.string(), v.number()),
  ch: v.record(v.string(), v.object({ lesson: v.optional(v.boolean()), sets: v.record(v.string(), v.number()) })),
  /** Chapter ids; saves from before the second book are the first book's numbers */
  opened: v.array(v.union(v.number(), v.string())),
  updatedAt: v.number(),
  /** When progress was last reset; absent until the first reset */
  resetAt: v.optional(v.number()),
})
