/**
 * Rank & File: a player's progress, as one plain object.
 *
 * The same object lives in localStorage (lib/rankfile/storage.ts) and in Convex (convex/rankfile.ts), and the
 * two are reconciled with `mergeProfiles`, which only ever keeps the larger of two numbers. That makes syncing
 * safe in any order and from any number of devices: merging twice changes nothing, and nothing is lost when
 * one device was offline.
 *
 * Pure TypeScript, no browser or Convex imports: the Convex functions import this file too.
 */

/** One calendar day of practice, in the player's own time zone */
export interface DayStat {
  /** YYYY-MM-DD */
  d: string
  xp: number
  /** finished lessons */
  n: number
  /** correct answers */
  ok: number
  /** all answers (timeouts count as wrong) */
  tot: number
  /** total thinking time over all answers, ms */
  ms: number
}

export interface LevelStat {
  id: string
  /** 0 = never passed, 1-3 */
  stars: number
  /** best XP in one lesson */
  best: number
  plays: number
}

/** Per-square record, 64 entries indexed by squareIndex (a1 = 0, b1 = 1 … h8 = 63) */
export interface SquareStats {
  ok: number[]
  bad: number[]
  ms: number[]
}

/** The player's avatar: an index into each list of options in components/rankfile/Avatar.tsx */
export interface AvatarSpec {
  /** piece: pawn, knight, bishop, rook, queen, king */
  p: number
  /** body colour */
  c: number
  e: number
  m: number
  /** legacy single "extra" from the first version; moved into g / f / n on load and then always 0 */
  x: number
  /** background colour */
  b: number
  /** eyebrows */
  w: number
  /** face extra: moustache, beard, freckles… */
  f: number
  /** eyewear */
  g: number
  /** neckwear */
  n: number
  /** body pattern */
  t: number
  /** trim metal: crowns, monocle, medal, chain */
  r: number
  /** background pattern */
  k: number
}

export interface Profile {
  v: 1
  xp: number
  levels: LevelStat[]
  days: DayStat[]
  sq: SquareStats
  bestStreak: number
  /** daily XP goal */
  goal: number
  updated: number
  /** times the course was finished and restarted on a faster clock (0 = first run) */
  prestige: number
  /** display name, '' until chosen */
  name: string
  /** null until the player has made one */
  avatar: AvatarSpec | null
  /** achievement ids (lib/rankfile/achievements.ts), kept forever */
  ach: string[]
  /** personal bests and counters for the modes and achievements */
  best: Bests
}

export interface Bests {
  /** longest run of right answers */
  combo: number
  /** quickest right answer, ms (0 = none yet) */
  quick: number
  /** best Blitz score */
  blitz: number
  /** most right answers in one Blitz */
  blitzOk: number
  /** Daily challenges played, and the last day one was played (YYYY-MM-DD) */
  dailies: number
  lastDaily: string
  /** challenges sent to friends */
  sent: number
  /** friends added */
  friends: number
}
export const emptyBests = (): Bests => ({ combo: 0, quick: 0, blitz: 0, blitzOk: 0, dailies: 0, lastDaily: '', sent: 0, friends: 0 })

/** What a finished lesson adds to the profile */
export interface LessonResult {
  day: string
  level: string
  xp: number
  stars: number
  ok: number
  tot: number
  ms: number
  /** [square index, answered right, ms] for every answer that was about a square */
  squares: [number, boolean, number][]
}

export const MAX_DAYS = 400
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
export const GOALS = [30, 50, 100, 200]

const zeros = () => Array.from({ length: 64 }, () => 0)

export function emptyProfile(): Profile {
  return { v: 1, xp: 0, levels: [], days: [], sq: { ok: zeros(), bad: zeros(), ms: zeros() }, bestStreak: 0, goal: 50, updated: 0, prestige: 0, name: '', avatar: null, ach: [], best: emptyBests() }
}

/** a1 = 0 … h8 = 63 */
export const squareIndex = (sq: string) => (sq.charCodeAt(1) - 49) * 8 + (sq.charCodeAt(0) - 97)
export const squareName = (i: number) => String.fromCharCode(97 + (i % 8)) + String(Math.floor(i / 8) + 1)

/** Local calendar day, YYYY-MM-DD */
export function dayKey(date = new Date()): string {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate()
  return `${y}-${m < 10 ? '0' : ''}${m}-${d < 10 ? '0' : ''}${d}`
}
/** The day before / after a YYYY-MM-DD key (noon, so daylight-saving changes can't skip a day) */
export function shiftDay(key: string, by: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d, 12)
  date.setDate(date.getDate() + by)
  return dayKey(date)
}

/** Days in a row with at least one finished lesson, ending today (or yesterday: today isn't over yet) */
export function currentStreak(p: Profile, today = dayKey()): number {
  const active = new Set(p.days.filter(d => d.n > 0).map(d => d.d))
  let day = active.has(today) ? today : shiftDay(today, -1)
  let n = 0
  while (active.has(day)) { n++; day = shiftDay(day, -1) }
  return n
}

/** The longest run of consecutive days in the record */
export function longestStreak(p: Profile): number {
  const days = p.days.filter(d => d.n > 0).map(d => d.d).sort()
  let best = 0, run = 0, prev = ''
  for (const d of days) {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return Math.max(best, p.bestStreak)
}

export const dayStat = (p: Profile, d: string): DayStat => p.days.find(x => x.d === d) ?? { d, xp: 0, n: 0, ok: 0, tot: 0, ms: 0 }
/**
 * Prestige: each finished course can be restarted on a faster clock. Stars are kept per run, under
 * "<level>@<run>" (plain "<level>" for the first run), so merging copies never mixes runs up.
 */
export const runKey = (id: string, prestige: number) => (prestige ? `${id}@${prestige}` : id)
const CLOCK = [10, 8, 7, 6, 5]
/** Seconds per prompt at a prestige level: 10, 8, 7, 6, 5, then 4 for good */
export const secondsFor = (prestige: number) => CLOCK[prestige] ?? 4
/** XP multiplier at a prestige level: +25% per prestige */
export const xpMultiplier = (prestige: number) => 1 + prestige * 0.25

export const levelStat = (p: Profile, id: string): LevelStat => p.levels.find(l => l.id === id) ?? { id, stars: 0, best: 0, plays: 0 }

export function applyLesson(p: Profile, r: LessonResult, now = Date.now()): Profile {
  const prev = p.days.find(d => d.d === r.day)
  const day: DayStat = prev
    ? { ...prev, xp: prev.xp + r.xp, n: prev.n + 1, ok: prev.ok + r.ok, tot: prev.tot + r.tot, ms: prev.ms + r.ms }
    : { d: r.day, xp: r.xp, n: 1, ok: r.ok, tot: r.tot, ms: r.ms }
  const days = [...p.days.filter(d => d.d !== r.day), day].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-MAX_DAYS)

  const old = levelStat(p, r.level)
  const lvl: LevelStat = { id: r.level, stars: Math.max(old.stars, r.stars), best: Math.max(old.best, r.xp), plays: old.plays + 1 }
  const levels = [...p.levels.filter(l => l.id !== r.level), lvl].sort(byId)

  const sq = { ok: [...p.sq.ok], bad: [...p.sq.bad], ms: [...p.sq.ms] }
  for (const [i, right, ms] of r.squares) {
    if (i < 0 || i > 63) continue
    if (right) sq.ok[i]++
    else sq.bad[i]++
    sq.ms[i] += Math.round(ms)
  }
  const next: Profile = { ...p, xp: p.xp + r.xp, days, levels, sq, updated: now }
  next.bestStreak = Math.max(p.bestStreak, currentStreak(next, r.day))
  return next
}

/** Combine two copies of a profile: every number keeps its larger value. Order doesn't matter. */
export function mergeProfiles(a: Profile, b: Profile): Profile {
  const days = new Map<string, DayStat>()
  for (const d of [...a.days, ...b.days]) {
    const o = days.get(d.d)
    days.set(d.d, o ? { d: d.d, xp: Math.max(o.xp, d.xp), n: Math.max(o.n, d.n), ok: Math.max(o.ok, d.ok), tot: Math.max(o.tot, d.tot), ms: Math.max(o.ms, d.ms) } : d)
  }
  const levels = new Map<string, LevelStat>()
  for (const l of [...a.levels, ...b.levels]) {
    const o = levels.get(l.id)
    levels.set(l.id, o ? { id: l.id, stars: Math.max(o.stars, l.stars), best: Math.max(o.best, l.best), plays: Math.max(o.plays, l.plays) } : l)
  }
  const max = (x: number[], y: number[]) => Array.from({ length: 64 }, (_, i) => Math.max(x[i] ?? 0, y[i] ?? 0))
  return {
    v: 1,
    xp: Math.max(a.xp, b.xp),
    days: [...days.values()].sort((x, y) => (x.d < y.d ? -1 : 1)).slice(-MAX_DAYS),
    levels: [...levels.values()].sort(byId),
    sq: { ok: max(a.sq.ok, b.sq.ok), bad: max(a.sq.bad, b.sq.bad), ms: max(a.sq.ms, b.sq.ms) },
    bestStreak: Math.max(a.bestStreak, b.bestStreak),
    // the goal is a setting, not a score: the most recently edited copy wins
    goal: a.updated >= b.updated ? a.goal : b.goal,
    name: (a.updated >= b.updated ? a.name : b.name) || a.name || b.name,
    avatar: (a.updated >= b.updated ? a.avatar : b.avatar) ?? a.avatar ?? b.avatar,
    ach: [...new Set([...a.ach, ...b.ach])].sort(),
    best: mergeBests(a.best, b.best),
    updated: Math.max(a.updated, b.updated),
    prestige: Math.max(a.prestige, b.prestige),
  }
}

/** Repairs anything malformed (an old or hand-edited copy) instead of failing on it */
export function sanitizeProfile(raw: unknown): Profile {
  const base = emptyProfile()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<Profile>
  const num = (n: unknown, max = 1e12) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0)
  const arr = (x: unknown) => Array.from({ length: 64 }, (_, i) => num(Array.isArray(x) ? x[i] : 0))
  return {
    v: 1,
    xp: num(r.xp),
    levels: Array.isArray(r.levels)
      ? r.levels.filter(l => l && typeof l.id === 'string').slice(0, 400).map(l => ({ id: l.id.slice(0, 32), stars: num(l.stars, 3), best: num(l.best), plays: num(l.plays) }))
      : [],
    days: Array.isArray(r.days)
      ? r.days.filter(d => d && typeof d.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.d)).slice(-MAX_DAYS)
        .map(d => ({ d: d.d, xp: num(d.xp), n: num(d.n), ok: num(d.ok), tot: num(d.tot), ms: num(d.ms) }))
      : [],
    sq: { ok: arr(r.sq?.ok), bad: arr(r.sq?.bad), ms: arr(r.sq?.ms) },
    bestStreak: num(r.bestStreak, 1e5),
    goal: GOALS.includes(r.goal as number) ? (r.goal as number) : base.goal,
    updated: num(r.updated, 1e15),
    prestige: Math.floor(num(r.prestige, 50)),
    name: cleanName(r.name),
    avatar: cleanAvatar(r.avatar),
    ach: Array.isArray(r.ach) ? [...new Set(r.ach.filter((x): x is string => typeof x === 'string').map(x => x.slice(0, 32)))].slice(0, 200).sort() : [],
    best: cleanBests(r.best),
  }
}

function mergeBests(a: Bests, b: Bests): Bests {
  const quick = a.quick && b.quick ? Math.min(a.quick, b.quick) : a.quick || b.quick
  return {
    combo: Math.max(a.combo, b.combo), quick, blitz: Math.max(a.blitz, b.blitz), blitzOk: Math.max(a.blitzOk, b.blitzOk),
    dailies: Math.max(a.dailies, b.dailies), lastDaily: a.lastDaily > b.lastDaily ? a.lastDaily : b.lastDaily,
    sent: Math.max(a.sent, b.sent), friends: Math.max(a.friends, b.friends),
  }
}
function cleanBests(raw: unknown): Bests {
  const e = emptyBests()
  if (!raw || typeof raw !== 'object') return e
  const r = raw as Record<string, unknown>
  const n = (k: keyof Bests) => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? Math.max(0, Math.min(1e9, Math.floor(r[k] as number))) : 0)
  return {
    combo: n('combo'), quick: n('quick'), blitz: n('blitz'), blitzOk: n('blitzOk'), dailies: n('dailies'),
    lastDaily: typeof r.lastDaily === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.lastDaily) ? r.lastDaily : '',
    sent: n('sent'), friends: n('friends'),
  }
}

/** ISO week of a YYYY-MM-DD day, like 2026-W50: the weekly league runs Monday to Sunday */
export function isoWeek(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const dow = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - dow + 3)
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4))
  const week = 1 + Math.round(((date.getTime() - firstThursday.getTime()) / 864e5 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7)
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}
/** XP earned in the week that `day` falls in */
export function weekXp(p: Profile, day = dayKey()): number {
  const w = isoWeek(day)
  return p.days.filter(d => isoWeek(d.d) === w).reduce((s, d) => s + d.xp, 0)
}
/** Raise personal bests (never lowers them) */
export function withBests(p: Profile, b: Partial<Bests>): Profile {
  return { ...p, best: mergeBests(p.best, { ...emptyBests(), ...b }) }
}

export const MAX_NAME = 16
export { cleanAvatar }
export function cleanName(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, MAX_NAME) : ''
}
function cleanAvatar(raw: unknown): AvatarSpec | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>
  const n = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? Math.max(0, Math.min(63, Math.floor(a[k] as number))) : 0)
  const spec: AvatarSpec = { p: n('p'), c: n('c'), e: n('e'), m: n('m'), x: 0, b: n('b'), w: n('w'), f: n('f'), g: n('g'), n: n('n'), t: n('t'), r: n('r'), k: n('k') }
  // the first avatars had one "extra" slot: glasses, shades, monocle, moustache, bow tie, freckles, scarf
  const legacy = n('x')
  if (legacy && !spec.g && !spec.f && !spec.n) {
    const map: Record<number, Partial<AvatarSpec>> = { 1: { g: 1 }, 2: { g: 2 }, 3: { g: 3 }, 4: { f: 1 }, 5: { n: 1 }, 6: { f: 5 }, 7: { n: 2 } }
    Object.assign(spec, map[legacy] ?? {})
  }
  return spec
}

/** true when b holds nothing that a lacks (so there's no need to upload a) */
export function sameProfile(a: Profile, b: Profile): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
