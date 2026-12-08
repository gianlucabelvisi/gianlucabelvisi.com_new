/**
 * Avanti: talks to convex/avanti.ts. Plain promises rather than React hooks, like lib/rankfile/sync.ts: the game
 * reads when it opens (and when the tab comes back), writes a moment after each change, and a missing or failing
 * backend never touches the UI (every call resolves to 'error' and the game carries on with its local copy).
 *
 * The player code is the only key to someone's progress: ten letters and digits, made up in the browser and kept
 * in localStorage. Typing it on another device (Settings, or "I already play" on the welcome screen) adopts it.
 */
import { api } from '../../convex/_generated/api'
import { convex } from '../convex'
import { sanitizeProgress, type Progress } from './progress'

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
    const c = localStorage.getItem(KEY)
    if (c && /^[A-Z0-9]{10}$/.test(c)) return c
    const fresh = newCode()
    localStorage.setItem(KEY, fresh)
    return fresh
  } catch {
    return newCode()
  }
}

export function setPlayerCode(code: string) {
  try { localStorage.setItem(KEY, code) } catch { /* storage blocked: the code lasts until the tab closes */ }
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

export async function pushProgress(code: string, progress: Progress): Promise<Progress | 'error'> {
  if (!convex) return 'error'
  try {
    return sanitizeProgress(await convex.mutation(api.avanti.save, { player: code, progress }))
  } catch (e) {
    console.warn('[avanti] could not save progress', e)
    return 'error'
  }
}
