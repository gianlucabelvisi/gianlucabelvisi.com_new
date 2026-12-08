import type { Chapter, Lang } from './course'
import { isLang, starsFor } from './course'
import { cleanAvatar, type AvatarSpec } from './avatar'

/**
 * Avanti's save: one object in localStorage ('avanti-progress'). Nothing goes to a server yet.
 * The profile (name, character, language) is set once on the welcome screens; `name` empty means "not set up".
 * ch[n].sets[i] is the best first-try score (0..1) of exercise set i of chapter n.
 */
export interface ChapterProgress { lesson?: boolean; sets: Record<number, number> }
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
  xp: number
  /** XP earned per local day, 'YYYY-MM-DD' */
  days: Record<string, number>
  ch: Record<number, ChapterProgress>
  /** Chapters opened ahead of order with "Open chapter" */
  opened: number[]
}

const KEY = 'avanti-progress'

export const emptyProgress = (): Progress => ({
  v: 2, ready: false, name: '', avatar: cleanAvatar(undefined), lang: 'en', showTr: false, music: true, sfx: true, xp: 0, days: {}, ch: {}, opened: [],
})

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as Omit<Partial<Progress>, 'v'> & { v?: number }
      if (p && (p.v === 1 || p.v === 2)) {
        return {
          ...emptyProgress(), ...p, v: 2,
          name: typeof p.name === 'string' ? p.name : '',
          ready: p.ready ?? !!p.name,
          avatar: cleanAvatar(p.avatar),
          lang: isLang(p.lang) ? p.lang : 'en',
          ch: p.ch ?? {}, days: p.days ?? {}, opened: p.opened ?? [],
        }
      }
    }
  } catch { /* private mode or broken data: start fresh */ }
  return emptyProgress()
}

export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* storage full or blocked */ }
}

/** Keeps who you are, forgets what you did */
export const resetProgress = (p: Progress): Progress => ({ ...emptyProgress(), ready: p.ready, name: p.name, avatar: p.avatar, lang: p.lang, music: p.music, sfx: p.sfx, showTr: p.showTr })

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
  const cp = p.ch[c.n]
  return !!cp?.lesson && c.sets.every((_, i) => cp.sets[i] != null)
}

/** 0 until every set is done, then the average of the sets' stars, rounded down */
export function chapterStars(p: Progress, c: Chapter): number {
  if (!chapterDone(p, c)) return 0
  const s = c.sets.map((_, i) => starsFor(p.ch[c.n].sets[i]))
  return Math.max(1, Math.floor(s.reduce((a, b) => a + b, 0) / s.length))
}

/** Steps finished in a chapter (lesson + sets) */
export const stepsDone = (p: Progress, c: Chapter) => (p.ch[c.n]?.lesson ? 1 : 0) + c.sets.filter((_, i) => p.ch[c.n]?.sets[i] != null).length

/** A chapter opens once the previous chapter's lesson is read, or when the learner opens it ahead */
export const isUnlocked = (p: Progress, n: number) => n === 1 || p.opened.includes(n) || !!p.ch[n - 1]?.lesson

export function addXp(p: Progress, xp: number): Progress {
  const k = dayKey()
  return { ...p, xp: p.xp + xp, days: { ...p.days, [k]: (p.days[k] ?? 0) + xp } }
}

export function finishLesson(p: Progress, n: number): Progress {
  const cp = p.ch[n] ?? { sets: {} }
  return { ...p, ch: { ...p.ch, [n]: { ...cp, lesson: true } } }
}

export function finishSet(p: Progress, n: number, i: number, score: number): Progress {
  const cp = p.ch[n] ?? { sets: {} }
  const best = Math.max(score, cp.sets[i] ?? 0)
  return { ...p, ch: { ...p.ch, [n]: { ...cp, sets: { ...cp.sets, [i]: best } } } }
}
