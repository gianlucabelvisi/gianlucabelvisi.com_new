import { gameStorage } from '../gameStorage'
/**
 * Avanti: talks to convex/avanti.ts. Plain promises rather than React hooks, like lib/rankfile/sync.ts: the game
 * reads when it opens (and when the tab comes back), writes a moment after each change, and a missing or failing
 * backend never touches the UI (every call resolves to 'error' and the game carries on with its local copy).
 *
 * The player code is the only key to someone's progress: ten letters and digits, made up in the browser and kept
 * in gameStorage. Typing it on another device (Settings, or "I already play" on the welcome screen) adopts it.
 */
import { api } from '../../convex/_generated/api'
import { convex } from '../convex'
import { sanitizeProgress, type Progress } from './progress'
import { cleanAvatar, type AvatarSpec } from './avatar'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline'

const KEY = 'avanti-player'
// no 0/O or 1/I, so a code read aloud or copied by hand survives
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const hasBackend = () => !!convex

function newCode() {
  const bytes = new Uint8Array(10)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('')
}

/** This browser's code, made up on first use */
export function playerCode(): string {
  try {
    const c = gameStorage.getItem(KEY)
    if (c && /^[A-Z0-9]{10}$/.test(c)) return c
    const fresh = newCode()
    gameStorage.setItem(KEY, fresh)
    return fresh
  } catch {
    return newCode()
  }
}

export function setPlayerCode(code: string) {
  try { gameStorage.setItem(KEY, code) } catch { /* storage blocked: the code lasts until the tab closes */ }
}

/** What someone typed → a code, or null. Spaces, dashes and lower case are fine. */
export function parseCode(s: string): string | null {
  const c = s.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return /^[A-Z0-9]{10}$/.test(c) ? c : null
}

/** ABCDE-FGHJK, easier to read and type */
export const showCode = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`

export async function pullProgress(code: string): Promise<Progress | null | 'error'> {
  if (!convex) return 'error'
  try {
    const p = await convex.query(api.avanti.get, { player: code })
    return p ? sanitizeProgress(p) : null
  } catch (e) {
    console.warn('[avanti] could not load progress', e)
    return 'error'
  }
}

/** Save (merging on the server); `at` is the chapter the learner is on, where their character stands on everyone's map */
export async function pushProgress(code: string, progress: Progress, at?: string): Promise<Progress | 'error'> {
  if (!convex) return 'error'
  try {
    return sanitizeProgress(await convex.mutation(api.avanti.save, { player: code, progress, at }))
  } catch (e) {
    console.warn('[avanti] could not save progress', e)
    return 'error'
  }
}

export interface Neighbour { id: string; name: string; avatar: AvatarSpec; at: string; me: boolean }

/** The other learners on the map (at most five per city, see convex/avanti.ts `crowd`), or null when offline */
export async function pullCrowd(code: string): Promise<Neighbour[] | null> {
  if (!convex) return null
  try {
    const list = await convex.query(api.avanti.crowd, { player: code })
    return list.map(n => ({ ...n, avatar: cleanAvatar(n.avatar) }))
  } catch (e) {
    console.warn('[avanti] could not load the other players', e)
    return null
  }
}

export interface Leader { id: string; rank: number; name: string; avatar: AvatarSpec; at: string; xp: number; chapters: number; me: boolean }

/** The leaderboard (convex/avanti.ts `leaderboard`), or null when it can't be reached */
export async function pullLeaders(code: string): Promise<Leader[] | null> {
  if (!convex) return null
  try {
    const list = await convex.query(api.avanti.leaderboard, { player: code })
    return list.map(l => ({ ...l, avatar: cleanAvatar(l.avatar) }))
  } catch (e) {
    console.warn('[avanti] could not load the leaderboard', e)
    return null
  }
}
