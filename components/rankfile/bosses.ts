import { duels, isBoss, type LevelDef } from '../../lib/rankfile/levels'
import { DEFAULT_AVATAR } from './Avatar'

// Each wears the avatar part it gives up when beaten (lib/rankfile/rewards.ts).
const bosses = [
  { name: 'Baron Two-Step', line: 'Turn the board. Can you still find your way?', look: { p: 0, c: 6, g: 15, f: 2, n: 1, t: 1 } },
  { name: 'Marshal Rampart', line: 'Pick my soldiers out of a full army.', look: { p: 3, c: 11, f: 7, n: 15, t: 3 } },
  { name: 'Dame Longspur', line: 'Catch every move I make, in black and white.', look: { p: 1, c: 9, g: 4, n: 16, t: 6 } },
  { name: 'Lord Castlewood', line: 'Show me how a pawn becomes royalty.', look: { p: 3, c: 13, f: 3, n: 7, t: 7 } },
  { name: 'Count Midnight', line: 'One little mark separates check from mate.', look: { p: 2, c: 17, e: 5, n: 17, t: 2 } },
  { name: 'Lady Gambit', line: 'Every opening in my library hides a trap.', look: { p: 4, c: 7, g: 16, n: 6, t: 5 } },
  { name: 'King Blackthorn', line: 'One last duel. The throne is yours if you win.', look: { p: 5, c: 14, f: 3, n: 18, t: 4, e: 5 } },
]

export const bossOf = (unit: number) => bosses[unit - 1]

export function bossFor(level?: LevelDef) {
  if (!level || !isBoss(level)) return
  const boss = bosses[level.unit - 1]
  if (!boss) return
  return { ...boss, seconds: duels[level.unit - 1][1], avatar: { ...DEFAULT_AVATAR, w: 3, m: 3, e: 10, ...boss.look } }
}
export type Boss = NonNullable<ReturnType<typeof bossFor>>
