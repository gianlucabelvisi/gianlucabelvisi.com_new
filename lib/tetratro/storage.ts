import { gameStorage } from '../gameStorage'
/** Browser-side memory: an anonymous player id for the leaderboard, the run in progress, and a local record. */
import type { RunState, Shop } from './run'

const KEY_RUN = 'tetratro:run'
const KEY_PLAYER = 'tetratro:player'
const KEY_BEST = 'tetratro:best'
const KEY_MUTE = 'tetratro:muted'
const KEY_NAME = 'tetratro:name'
const KEY_NOTICE = 'tetratro:devNotice'
/** Bump to show the work-in-progress notice again to everyone. */
const NOTICE_VERSION = 1

function store(): typeof gameStorage | null {
  if (typeof window === 'undefined') return null
  try { return gameStorage } catch { return null }
}
const read = <T,>(k: string): T | null => { try { const v = store()?.getItem(k); return v ? (JSON.parse(v) as T) : null } catch { return null } }
const write = (k: string, v: unknown) => { try { store()?.setItem(k, JSON.stringify(v)) } catch { /* storage full or blocked */ } }

export function playerId(): string {
  let id = read<string>(KEY_PLAYER)
  if (!id) { id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`; write(KEY_PLAYER, id) }
  return id
}

export interface SavedRun { run: RunState; shop: Shop | null; screen: 'order' | 'shop'; inRound: boolean }
export const saveRun = (s: SavedRun) => write(KEY_RUN, s)
export const loadRun = () => read<SavedRun>(KEY_RUN)
export const clearRun = () => { try { store()?.removeItem(KEY_RUN) } catch { /* ignore */ } }

export interface LocalBest { runs: number; wins: number; bestPlan: number; bestProduction: number; bestClear: number }
export const loadBest = (): LocalBest => read<LocalBest>(KEY_BEST) ?? { runs: 0, wins: 0, bestPlan: 0, bestProduction: 0, bestClear: 0 }
export function recordRun(run: RunState): LocalBest {
  const b = loadBest()
  const n: LocalBest = {
    runs: b.runs + 1, wins: b.wins + (run.plan > 8 ? 1 : 0), bestPlan: Math.max(b.bestPlan, run.plan),
    bestProduction: Math.max(b.bestProduction, run.totalProduction), bestClear: Math.max(b.bestClear, run.bestClear),
  }
  write(KEY_BEST, n)
  return n
}
export const loadMuted = () => read<boolean>(KEY_MUTE) ?? false
export const saveMuted = (m: boolean) => write(KEY_MUTE, m)
export const noticeSeen = () => (read<number>(KEY_NOTICE) ?? 0) >= NOTICE_VERSION
export const markNoticeSeen = () => write(KEY_NOTICE, NOTICE_VERSION)
export const loadName = () => read<string>(KEY_NAME) ?? ''
export const saveName = (n: string) => write(KEY_NAME, n)

/** Which board to draw: the three.js one (default) or the classic 2D canvas */
export function boardPref(): '3d' | '2d' {
  try { return gameStorage.getItem('tetratro:board') === '2d' ? '2d' : '3d' } catch { return '3d' }
}
export function setBoardPref(v: '3d' | '2d') {
  try { gameStorage.setItem('tetratro:board', v) } catch { /* private mode */ }
}

/** Phone or tablet: a coarse pointer, or touch without hover. The round also flips to touch on the first touch. */
export function isTouch(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return !!window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia?.('(hover: hover)').matches)
  } catch { return false }
}
