/**
 * Rank & File: talks to convex/rankfile.ts. Plain promises rather than React hooks: the game only needs to
 * read once at start and write after each lesson, and this keeps a missing or failing backend from touching
 * the UI at all (every call resolves to null on any error, and the game carries on with the local copy).
 */
import { api } from '../../convex/_generated/api'
import { convex } from '../convex'
import { sanitizeProfile, type Profile } from './profile'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline'

export const hasBackend = () => !!convex

export async function pullProfile(player: string): Promise<Profile | null | 'error'> {
  if (!convex) return 'error'
  try {
    const p = await convex.query(api.rankfile.get, { player })
    return p ? sanitizeProfile(p) : null
  } catch (e) {
    console.warn('[rank-and-file] could not load progress', e)
    return 'error'
  }
}

export async function pushProfile(player: string, profile: Profile): Promise<Profile | 'error'> {
  if (!convex) return 'error'
  try {
    return sanitizeProfile(await convex.mutation(api.rankfile.save, { player, profile }))
  } catch (e) {
    console.warn('[rank-and-file] could not save progress', e)
    return 'error'
  }
}
