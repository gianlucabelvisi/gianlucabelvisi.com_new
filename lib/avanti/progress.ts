import { gameStorage } from '../gameStorage'
import type { Chapter, Lang } from './course'
import { ORDER, POS, isLang, starsFor } from './course'
import { cleanAvatar, type AvatarSpec } from './avatar'

/**
 * Avanti's save: one object in localStorage ('avanti-progress'), mirrored to Convex (convex/avanti.ts) under an
 * anonymous player code when a backend is configured (lib/avanti/sync.ts).
 * The profile (name, character, language, switches) is set once on the welcome screens; `ready` says that's done.
 * ch[id].sets[i] is the best first-try score (0..1) of exercise set i of the chapter with that id (lib/avanti/course.ts:
 * ids are permanent, positions are not, so reordering the course never moves anyone's progress).
 *
 * Two copies (two devices, or this browser and the server) are combined with mergeProgress: progress only ever
 * grows (best scores, union of what's done), and the profile fields come from whichever copy changed them last
 * (`updatedAt`, bumped by touch() whenever the learner edits the profile or a setting).
 * This module is also imported by the Convex function, so it must stay free of browser-only code at the top level.
 */
export interface ChapterProgress { lesson?: boolean; sets: Record<string, number> }
export interface Progress {
  v: 2
  /** The welcome screens are done (language, name, character) */
  ready: boolean
  name: string
  avatar: AvatarSpec
  lang: Lang
  showTr: boolean
  music: boolean
  sfx: boolean
  /** Show this learner's character on everyone's map (convex/avanti.ts `crowd`) */
  onMap: boolean
  xp: number
  /** XP earned per local day, 'YYYY-MM-DD' */
  days: Record<string, number>
  ch: Record<string, ChapterProgress>
  /** Chapters opened ahead of order with "Open chapter" (ids; old saves have the first book's numbers) */
  opened: string[]
  /** When the profile or a setting last changed (ms); decides which copy's profile wins a merge */
  updatedAt: number
  /** When progress was last reset (ms); older copies on the server or other devices don't bring it back */
  resetAt?: number
}

const KEY = 'avanti-progress'

export const emptyProgress = (): Progress => ({
  v: 2, ready: false, name: '', avatar: cleanAvatar(undefined), lang: 'en', showTr: false, music: true, sfx: true, onMap: true,
  xp: 0, days: {}, ch: {}, opened: [], updatedAt: 0,
})

const num = (x: unknown, lo: number, hi: number, dflt = 0) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : dflt)
const bool = (x: unknown, dflt: boolean) => (typeof x === 'boolean' ? x : dflt)
const sumDays = (d: Record<string, number>) => Object.values(d).reduce((a, b) => a + b, 0)
/** Unique chapter ids in course order */
const byPos = (ids: string[]) => [...new Set(ids)].sort((a, b) => POS[a] - POS[b])

/** Anything (old saves, the server, a hand-edited localStorage) → a valid Progress with exactly the known fields */
export function sanitizeProgress(raw: unknown): Progress {
  const e = emptyProgress()
  if (!raw || typeof raw !== 'object') return e
  const p = raw as Record<string, unknown>
  if (p.v !== 1 && p.v !== 2) return e
  const days: Record<string, number> = {}
  if (p.days && typeof p.days === 'object') {
    for (const [k, val] of Object.entries(p.days as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) days[k] = Math.round(num(val, 0, 100000))
  }
  const ch: Record<string, ChapterProgress> = {}
  if (p.ch && typeof p.ch === 'object') {
    for (const [k, val] of Object.entries(p.ch as Record<string, unknown>)) {
      if (!(k in POS) || !val || typeof val !== 'object') continue
      const c = val as { lesson?: unknown; sets?: unknown }
      const sets: Record<string, number> = {}
      if (c.sets && typeof c.sets === 'object') {
        for (const [i, s] of Object.entries(c.sets as Record<string, unknown>)) if (/^\d$/.test(i) && typeof s === 'number') sets[i] = num(s, 0, 1)
      }
      const cp: ChapterProgress = { sets }
      if (c.lesson === true) cp.lesson = true
      ch[k] = cp
    }
  }
  const opened = Array.isArray(p.opened) ? byPos(p.opened.map(x => String(x)).filter(id => id in POS)) : []
  const name = typeof p.name === 'string' ? p.name.slice(0, 18) : ''
  const resetAt = Math.round(num(p.resetAt, 0, 1e15))
  return {
    v: 2,
    ready: bool(p.ready, !!name),
    name,
    avatar: cleanAvatar(p.avatar as Partial<AvatarSpec> | undefined),
    lang: isLang(p.lang) ? p.lang : 'en',
    showTr: bool(p.showTr, false),
    music: bool(p.music, true),
    sfx: bool(p.sfx, true),
    onMap: bool(p.onMap, true),
    xp: Object.keys(days).length ? sumDays(days) : Math.round(num(p.xp, 0, 1e7)),
    days,
    ch,
    opened,
    updatedAt: Math.round(num(p.updatedAt, 0, 1e15)),
    ...(resetAt ? { resetAt } : {}),
  }
}

/** Two copies → one: progress is the union / best of both, the profile comes from the copy changed last */
export function mergeProgress(a: Progress, b: Progress): Progress {
  // a reset wins over progress from before it
  const resetAt = Math.max(a.resetAt ?? 0, b.resetAt ?? 0)
  // A reset also clears the profile. Never revive a pre-reset name or ready flag.
  if ((a.resetAt ?? 0) < resetAt) return b
  if ((b.resetAt ?? 0) < resetAt) return a
  const newer = b.updatedAt > a.updatedAt || (b.updatedAt === a.updatedAt && b.ready && !a.ready) ? b : a
  const days: Record<string, number> = { ...a.days }
  for (const [k, x] of Object.entries(b.days)) days[k] = Math.max(days[k] ?? 0, x)
  const ch: Record<string, ChapterProgress> = {}
  for (const k of new Set([...Object.keys(a.ch), ...Object.keys(b.ch)])) {
    const ca = a.ch[k] ?? { sets: {} }, cb = b.ch[k] ?? { sets: {} }
    const sets: Record<string, number> = { ...ca.sets }
    for (const [i, s] of Object.entries(cb.sets)) sets[i] = Math.max(sets[i] ?? 0, s)
    const cp: ChapterProgress = { sets }
    if (ca.lesson || cb.lesson) cp.lesson = true
    ch[k] = cp
  }
  return {
    v: 2,
    ready: a.ready || b.ready,
    name: newer.name || a.name || b.name,
    avatar: newer.avatar,
    lang: newer.lang,
    showTr: newer.showTr,
    music: newer.music,
    sfx: newer.sfx,
    onMap: newer.onMap,
    xp: Math.max(sumDays(days), Object.keys(days).length ? 0 : Math.max(a.xp, b.xp)),
    days,
    ch,
    opened: byPos([...a.opened, ...b.opened]),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    ...(resetAt ? { resetAt } : {}),
  }
}

/** Order-independent JSON, to tell whether a merge changed anything */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map(k => `${JSON.stringify(k)}:${stable((x as Record<string, unknown>)[k])}`).join(',')}}`
  return JSON.stringify(x)
}
export const sameProgress = (a: Progress, b: Progress) => stable(a) === stable(b)

/** Mark a profile or settings change, so it wins over older copies on other devices */
export const touch = (p: Progress): Progress => ({ ...p, updatedAt: Math.max(Date.now(), p.updatedAt + 1) })

export function loadProgress(): Progress {
  try {
    const raw = gameStorage.getItem(KEY)
    if (raw) return sanitizeProgress(JSON.parse(raw))
  } catch { /* private mode or broken data: start fresh */ }
  return emptyProgress()
}

export function saveProgress(p: Progress) {
  try { gameStorage.setItem(KEY, JSON.stringify(p)) } catch { /* storage full or blocked */ }
}

/** Start over with only the interface preferences. */
export const resetProgress = (p: Progress): Progress =>
  touch({ ...emptyProgress(), lang: p.lang, music: p.music, sfx: p.sfx, onMap: p.onMap, showTr: p.showTr, updatedAt: p.updatedAt, resetAt: Math.max(Date.now(), (p.resetAt ?? 0) + 1) })

export function dayKey(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Consecutive days with XP, counting back from today (or from yesterday if today is still empty) */
export function streak(p: Progress): number {
  const d = new Date()
  if (!p.days[dayKey(d)]) d.setDate(d.getDate() - 1)
  let n = 0
  while (p.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1) }
  return n
}

export const chapterDone = (p: Progress, c: Chapter) => {
  const cp = p.ch[c.id]
  return !!cp?.lesson && c.sets.every((_, i) => cp.sets[i] != null)
}

/** 0 until every set is done, then the average of the sets' stars, rounded down */
export function chapterStars(p: Progress, c: Chapter): number {
  if (!chapterDone(p, c)) return 0
  const s = c.sets.map((_, i) => starsFor(p.ch[c.id].sets[i]))
  return Math.max(1, Math.floor(s.reduce((a, b) => a + b, 0) / s.length))
}

/** Steps finished in a chapter (lesson + sets) */
export const stepsDone = (p: Progress, c: Chapter) => (p.ch[c.id]?.lesson ? 1 : 0) + c.sets.filter((_, i) => p.ch[c.id]?.sets[i] != null).length

/** Position of the furthest chapter whose lesson has been read (0 for none) */
export const frontier = (p: Progress) => Object.entries(p.ch).reduce((m, [id, cp]) => (cp.lesson ? Math.max(m, POS[id] ?? 0) : m), 0)

/**
 * Every chapter is open: the course suggests an order (the map's "Avanti!" and the walk), but a learner can start
 * anywhere, any time. Kept as a function so the map and the sheets keep asking, should locks ever come back.
 */
export const isUnlocked = (_p: Progress, _id: string) => true

/**
 * The chapter to continue: the first unfinished chapter that comes right after a finished one (so a chapter added
 * further back, in a stretch the learner has already covered, waits as an open tile instead of pulling them back to
 * the start); for a new learner, the first chapter.
 */
export function currentChapter(p: Progress, done: (id: string) => boolean): string {
  const next = ORDER.find((id, i) => i > 0 && !done(id) && done(ORDER[i - 1]))
  return next ?? ORDER.find(id => !done(id)) ?? ORDER[ORDER.length - 1]
}

export function addXp(p: Progress, xp: number): Progress {
  const k = dayKey()
  return { ...p, xp: p.xp + xp, days: { ...p.days, [k]: (p.days[k] ?? 0) + xp } }
}

export function finishLesson(p: Progress, id: string): Progress {
  const cp = p.ch[id] ?? { sets: {} }
  return { ...p, ch: { ...p.ch, [id]: { ...cp, lesson: true } } }
}

export function finishSet(p: Progress, id: string, i: number, score: number): Progress {
  const cp = p.ch[id] ?? { sets: {} }
  const best = Math.max(score, cp.sets[i] ?? 0)
  return { ...p, ch: { ...p.ch, [id]: { ...cp, sets: { ...cp.sets, [i]: best } } } }
}
