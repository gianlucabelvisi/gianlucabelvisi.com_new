import { gameStorage } from '../gameStorage'
/**
 * Your comrade: an avatar in the same 16×16 pixel style as the brigade. A small spec (skin, hair, hat,
 * clothes, extras, what you carry) stored as JSON locally and, when the backend is there, in Convex
 * next to your name.
 */
import type { WorkerRole } from './content'

export const SKINS = ['#f6d3b3', '#e8b48a', '#c98f68', '#9c6b47', '#6b4630'] as const
export const HAIRS = ['short', 'long', 'bun', 'curly', 'mohawk', 'bald'] as const
export const HAIR_COLORS = ['#2a1d14', '#5a3a22', '#8a5a3c', '#d9a63a', '#b4553a', '#9aa0b8', '#efe5cf'] as const
export const HATS = ['none', 'c', 'peak', 'ush', 'kerchief', 'helmet', 'lamp', 'bowler', 'straw', 'scarf', 'soldier', 'beanie', 'space'] as const
export const SHIRTS = ['r', '#3d6fd9', '#5bbf6a', '#6a5f8a', '#f08a3c', '#2c2f4a', '#b4553a', '#d3d8e2', '#3f6b3a', '#f2a7c3', '#565a74', '#c9951f'] as const
export const PANTS = ['B', '#2c2f4a', '#3f6b3a', '#565a74', '#4a3a2c', '#d3d8e2'] as const
export const EXTRAS = ['glasses', 'monocle', 'beard', 'headphones', 'tie', 'sash', 'armband', 'apron', 'vest', 'headband', 'pioneer', 'stripes', 'plaid', 'coat', 'skirt'] as const
export const ITEMS: WorkerRole[] = ['none', 'hammer', 'flag', 'brick', 'stamp', 'coin', 'shovel', 'torch', 'binoc', 'box']

export const HAT_NAME: Record<string, string> = {
  none: 'No hat', c: 'Cap', peak: 'Peaked cap', ush: 'Ushanka', kerchief: 'Kerchief', helmet: 'Hard hat', lamp: 'Miner’s lamp',
  bowler: 'Bowler', straw: 'Straw hat', scarf: 'Headscarf', soldier: 'Pilotka', beanie: 'Beanie', space: 'Space helmet',
}
export const ITEM_NAME: Record<string, string> = {
  none: 'Nothing', hammer: 'Hammer', flag: 'Red flag', brick: 'Brick', stamp: 'Rubber stamp', coin: 'Kopek', shovel: 'Shovel', torch: 'Torch', binoc: 'Binoculars', box: 'Crate',
}

export interface AvatarSpec {
  skin: number
  hair: (typeof HAIRS)[number]
  hairColor: number
  hat: string
  shirt: string
  pants: string
  bib: boolean
  extras: string[]
  item: WorkerRole
}

export const DEFAULT_AVATAR: AvatarSpec = { skin: 1, hair: 'short', hairColor: 1, hat: 'ush', shirt: 'r', pants: 'B', bib: true, extras: [], item: 'hammer' }

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
export function randomAvatar(): AvatarSpec {
  const extras = EXTRAS.filter(() => Math.random() < 0.12)
  return {
    skin: Math.floor(Math.random() * SKINS.length), hair: pick(HAIRS), hairColor: Math.floor(Math.random() * HAIR_COLORS.length),
    hat: pick(HATS), shirt: pick(SHIRTS), pants: pick(PANTS), bib: Math.random() < 0.5, extras: [...extras].slice(0, 3), item: pick(ITEMS),
  }
}

/** Parse and clean a stored spec: anything unknown falls back to the default, so a bad save can't break drawing */
export function parseAvatar(raw: string | null | undefined): AvatarSpec | null {
  if (!raw) return null
  try {
    const o = JSON.parse(raw) as Partial<AvatarSpec>
    const inList = <T,>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)
    const idx = (v: unknown, n: number, d: number) => (typeof v === 'number' && v >= 0 && v < n ? Math.floor(v) : d)
    return {
      skin: idx(o.skin, SKINS.length, DEFAULT_AVATAR.skin),
      hair: inList(o.hair, HAIRS, DEFAULT_AVATAR.hair),
      hairColor: idx(o.hairColor, HAIR_COLORS.length, DEFAULT_AVATAR.hairColor),
      hat: inList(o.hat, HATS as readonly string[], DEFAULT_AVATAR.hat),
      shirt: inList(o.shirt, SHIRTS as readonly string[], DEFAULT_AVATAR.shirt),
      pants: inList(o.pants, PANTS as readonly string[], DEFAULT_AVATAR.pants),
      bib: typeof o.bib === 'boolean' ? o.bib : DEFAULT_AVATAR.bib,
      extras: Array.isArray(o.extras) ? o.extras.filter(e => (EXTRAS as readonly string[]).includes(e)).slice(0, 6) : [],
      item: inList(o.item, ITEMS, DEFAULT_AVATAR.item),
    }
  } catch { return null }
}
export const encodeAvatar = (a: AvatarSpec) => JSON.stringify(a)

const KEY = 'tetratro:avatar'
export function loadAvatar(): AvatarSpec | null {
  try { return parseAvatar(gameStorage.getItem(KEY)) } catch { return null }
}
export function saveAvatar(a: AvatarSpec) {
  try { gameStorage.setItem(KEY, encodeAvatar(a)) } catch { /* private mode */ }
}
