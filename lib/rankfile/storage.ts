import { gameStorage } from '../gameStorage'
/** Rank & File, browser side: the player code, the local copy of the profile, and small settings */
import type { OwnGame, Site } from './games'
import { emptyProfile, sanitizeProfile, type Profile } from './profile'

const KEY_PLAYER = 'rankfile:player'
const KEY_PROFILE = 'rankfile:profile'
const KEY_MUTE = 'rankfile:muted'
const KEY_MUSIC = 'rankfile:music'

function store(): typeof gameStorage | null {
  if (typeof window === 'undefined') return null
  try { return gameStorage } catch { return null }
}
const read = <T,>(k: string): T | null => { try { const v = store()?.getItem(k); return v ? (JSON.parse(v) as T) : null } catch { return null } }
const write = (k: string, v: unknown) => { try { store()?.setItem(k, JSON.stringify(v)) } catch { /* storage full or blocked */ } }

/** No 0/O or 1/I, so a code read aloud or off a phone can't be mistyped */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newCode(): string {
  const bytes = new Uint8Array(10)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('')
}
/** "K7QPX2MABC" → "K7QPX-2MABC" */
export const prettyCode = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`
/** Whatever was typed or pasted → a code, or null */
export function parseCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return c.length === 10 && [...c].every(ch => ALPHABET.includes(ch)) ? c : null
}

export function playerCode(): string {
  let id = read<string>(KEY_PLAYER)
  if (!id || !/^[A-Z0-9]{10}$/.test(id)) { id = newCode(); write(KEY_PLAYER, id) }
  return id
}
export const setPlayerCode = (c: string) => write(KEY_PLAYER, c)

export const loadProfile = (): Profile => { const p = read<unknown>(KEY_PROFILE); return p ? sanitizeProfile(p) : emptyProfile() }
export const saveProfile = (p: Profile) => write(KEY_PROFILE, p)

export const loadMuted = () => read<boolean>(KEY_MUTE) ?? false
export const saveMuted = (m: boolean) => write(KEY_MUTE, m)
/** Background music: on unless turned off */
export const loadMusic = () => read<boolean>(KEY_MUSIC) ?? true
export const saveMusic = (on: boolean) => write(KEY_MUSIC, on)

/** Player settings, kept on this device */
export interface Settings {
  pieces3D: boolean
  pieceStyleChosen: boolean
  music: boolean
  musicVol: number
  sound: boolean
  sfxVol: number
  haptics: boolean
  /** appear on the public league and score boards (friends always see you) */
  listed: boolean
}
const KEY_SETTINGS = 'rankfile:settings'
export function loadSettings(): Settings {
  const s = read<Partial<Settings>>(KEY_SETTINGS) ?? {}
  return {
    pieces3D: s.pieces3D ?? true,
    pieceStyleChosen: s.pieceStyleChosen ?? false,
    music: s.music ?? loadMusic(),
    musicVol: typeof s.musicVol === 'number' ? s.musicVol : 0.55,
    sound: s.sound ?? !loadMuted(),
    sfxVol: typeof s.sfxVol === 'number' ? s.sfxVol : 0.85,
    haptics: s.haptics ?? true,
    listed: s.listed ?? true,
  }
}
export const saveSettings = (s: Settings) => write(KEY_SETTINGS, s)

/** The public id the server gave this player code (convex/rankfileSocial.ts), cached for invite links */
export const loadPublicId = (code: string) => { const v = read<{ code: string; id: string }>('rankfile:public'); return v && v.code === code ? v.id : null }
export const savePublicId = (code: string, id: string) => write('rankfile:public', { code, id })

/** The player's imported games, and the username they were found under: this browser only */
export const loadOwnGames = () => (read<OwnGame[]>('rankfile:games') ?? []).filter(g => typeof g?.moves === 'string')
export const saveOwnGames = (g: OwnGame[]) => write('rankfile:games', g)
export const loadUsername = () => read<{ site: Site; name: string }>('rankfile:username') ?? { site: 'lichess' as Site, name: '' }
export const saveUsername = (u: { site: Site; name: string }) => write('rankfile:username', u)

/** The last missed day the player was told a freeze had covered */
export const toldFrozen = () => read<string>('rankfile:frozen') ?? ''
export const saveToldFrozen = (day: string) => write('rankfile:frozen', day)
