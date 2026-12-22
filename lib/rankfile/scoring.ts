/**
 * Rank & File: is this score possible? The game runs in the browser, so scores arrive on trust; these checks,
 * used by convex/rankfileSocial.ts, turn away the ones no round could produce. A right answer is worth 100 points
 * plus up to 100 for speed on a ten-second clock (components/rankfile/Lesson.tsx answerPts).
 * Pure TypeScript: the Convex functions import it.
 */
import { isoWeek, xpMultiplier, type Profile } from './profile'

export interface Score { score: number; ok: number; tot: number; ms: number; grid: string }

/** Quicker than this on average, over right answers, and nobody read the board */
const HUMAN_MS = 250
/** Between two Blitz prompts: the feedback and the next board */
const BLITZ_GAP = 450
const ROUNDS = { daily: 10, blitz: 80, challenge: 30 }

/**
 * `timed`: played on the ten-second clock, so the points can also be checked against the time taken.
 * (A challenge made from a path lesson keeps that lesson's own clock.)
 */
export function plausible(mode: keyof typeof ROUNDS, s: Score, timed = true): boolean {
  const { score, ok, tot, ms, grid } = s
  if (![score, ok, tot, ms].every(n => Number.isInteger(n) && n >= 0)) return false
  if (!/^[01]*$/.test(grid) || grid.length !== tot || [...grid].filter(c => c === '1').length !== ok) return false
  if (mode === 'daily' ? tot !== ROUNDS.daily : tot > ROUNDS[mode]) return false
  if (score < ok * 100 || score > ok * 200) return false
  if (ms < ok * HUMAN_MS) return false
  if (mode === 'blitz' && ms + Math.max(0, tot - 1) * BLITZ_GAP > 62_000) return false
  if (timed) {
    // time spent on the right answers is at least what's left after giving every miss its full ten seconds
    const right = Math.max(0, ms - (tot - ok) * 10_000)
    if (score > ok * 201 - right / 100) return false
  }
  return true
}

/** A daily or weekly board is open while its day or week is today somewhere on Earth */
export function boardOpen(mode: 'daily' | 'blitz', key: string, now: number): boolean {
  return [-14, 0, 14].some(h => {
    const day = new Date(now + h * 3_600_000).toISOString().slice(0, 10)
    return key === (mode === 'daily' ? day : isoWeek(day))
  })
}

/** The most XP this week's recorded practice can have earned */
export function earnableXp(p: Profile, week: string): number {
  const mult = xpMultiplier(p.prestige)
  return p.days.filter(d => isoWeek(d.d) === week).reduce((sum, d) => {
    const n = Math.min(d.n, 400), ok = Math.min(d.ok, n * 80)
    return sum + Math.min(d.xp, Math.ceil((ok * 15 + n * 20) * mult) + ok + n)
  }, 0)
}
