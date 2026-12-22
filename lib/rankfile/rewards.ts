/**
 * Rank & File: what the unit bosses give up when beaten. Each is an avatar part that can't be worn before; the
 * art is in components/rankfile/Avatar.tsx (badge) and Figurine.tsx (3D). Won once, kept for good: it is read from
 * the stars on the boss's level in any run, so nothing extra is stored.
 */
import { bossLevel } from './levels'
import type { AvatarSpec, Profile } from './profile'

export interface Reward {
  unit: number
  part: 'g' | 'n' | 't'
  /** index into the part's list in Avatar.tsx */
  kind: number
  name: string
}

export const REWARDS: Reward[] = [
  { unit: 1, part: 'g', kind: 15, name: 'Baron’s golden monocle' },
  { unit: 2, part: 'n', kind: 15, name: 'Marshal’s epaulettes' },
  { unit: 3, part: 'n', kind: 16, name: 'Longspur rosette' },
  { unit: 4, part: 't', kind: 7, name: 'Castlewood brickwork' },
  { unit: 5, part: 'n', kind: 17, name: 'Midnight cloak' },
  { unit: 6, part: 'g', kind: 16, name: 'Gambit’s opera mask' },
  { unit: 7, part: 'n', kind: 18, name: 'Blackthorn’s ermine' },
]

export const rewardFor = (unit: number) => REWARDS.find(r => r.unit === unit)

export function won(p: Profile, r: Reward): boolean {
  const id = bossLevel(r.unit)
  return p.levels.some(l => l.stars > 0 && (l.id === id || l.id.startsWith(id + '@')))
}

/** The reward that locks this option, if the player hasn't won it */
export const lockedBy = (p: Profile, part: keyof AvatarSpec, kind: number) =>
  REWARDS.find(r => r.part === part && r.kind === kind && !won(p, r))
