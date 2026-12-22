/**
 * Rank & File: talks to convex/rankfile.ts. Plain promises rather than React hooks: the game only needs to
 * read once at start and write after each lesson, and this keeps a missing or failing backend from touching
 * the UI at all (every call resolves to null on any error, and the game carries on with the local copy).
 */
import { api } from '../../convex/_generated/api'
import { convex } from '../convex'
import type { FunctionReturnType } from 'convex/server'
import { cleanAvatar, sanitizeProfile, type AvatarSpec, type Profile } from './profile'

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

/* ------------------------------------------------------------------ social (convex/rankfileSocial.ts) */


export type Card = NonNullable<FunctionReturnType<typeof api.rankfileSocial.card>>
export type League = FunctionReturnType<typeof api.rankfileSocial.league>
export type Ranked = League['top'][number]
export type Board = FunctionReturnType<typeof api.rankfileSocial.scores>
export type BoardRow = Board['top'][number]
export type Challenge = NonNullable<FunctionReturnType<typeof api.rankfileSocial.challenge>>
export type ScoreMode = 'daily' | 'blitz' | 'challenge'

/** Runs a Convex call; any failure (no backend, offline, functions not deployed yet) becomes null */
async function safe<T>(what: string, fn: () => Promise<T>): Promise<T | null> {
  if (!convex) return null
  try { return await fn() } catch (e) { console.warn(`[rank-and-file] ${what} failed`, e); return null }
}

export interface CardData { name: string; avatar: AvatarSpec | null; prestige: number; xp: number; streak: number; week: string; weekXp: number; listed: boolean }

export const hello = (player: string, c: CardData) => safe('hello', async () => (await convex!.mutation(api.rankfileSocial.hello, { player, ...c })).publicId)
export const fetchCard = (publicId: string) => safe('card', () => convex!.query(api.rankfileSocial.card, { publicId }))
export const fetchLeague = (week: string, player: string) => safe('league', () => convex!.query(api.rankfileSocial.league, { week, player }))
export const fetchFriends = (player: string, week: string) => safe('friends', () => convex!.query(api.rankfileSocial.friends, { player, week }))
export const addFriend = (player: string, friend: string) => safe('addFriend', () => convex!.mutation(api.rankfileSocial.addFriend, { player, friend }))
export const removeFriend = (player: string, friend: string) => safe('removeFriend', () => convex!.mutation(api.rankfileSocial.removeFriend, { player, friend }))
export interface ScoreData { score: number; ok: number; tot: number; ms: number; grid: string }
export const submitScore = (player: string, mode: ScoreMode, key: string, s: ScoreData) =>
  safe('submitScore', () => convex!.mutation(api.rankfileSocial.submitScore, { player, mode, key, ...s }))
export const fetchScores = (mode: ScoreMode, key: string, player: string, friendsOnly = false) =>
  safe('scores', () => convex!.query(api.rankfileSocial.scores, { mode, key, player, friendsOnly }))
/** `to`: a friend's public id, to put the round in their inbox as well */
export const createChallenge = (player: string, levelId: string, seed: string, s: ScoreData, to?: string) =>
  safe('createChallenge', async () => (await convex!.mutation(api.rankfileSocial.createChallenge, { player, levelId, seed, to, ...s })).code)
export type Inbox = FunctionReturnType<typeof api.rankfileSocial.inbox>
export const fetchInbox = (player: string) => safe('inbox', () => convex!.query(api.rankfileSocial.inbox, { player }))
export const fetchChallenge = (code: string) => safe('challenge', () => convex!.query(api.rankfileSocial.challenge, { code }))

export type MapPlayer = { publicId: string; level: number; name: string; avatar: AvatarSpec }
export const fetchMapPlayers = (viewer: string) => safe('mapPlayers', async () => {
  const people = await convex!.query(api.rankfileSocial.mapPlayers, { viewer })
  return people.flatMap(person => {
    const avatar = cleanAvatar(person.avatar)
    return avatar ? [{ ...person, avatar }] : []
  })
})
export const fetchWorld = (cursor: string | null) => safe('world', () => convex!.query(api.rankfileSocial.world, { cursor }))
