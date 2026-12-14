import { LEVELS, UNITS } from './levels'
import type { AvatarSpec } from './profile'
import type { MapPlayer } from './sync'

type Visitor = MapPlayer & { bot: boolean }

// Local residents stay at their own milestones across visits. They never have
// server accounts, scores or social actions.
const cast: [string, number, number, number, number][] = [
  // Name, piece, stain, eyewear, neckwear
  ['Pip', 0, 6, 1, 2], ['Clover', 1, 7, 0, 1], ['Basil', 2, 13, 3, 5],
  ['Maple', 3, 9, 0, 11], ['Goldie', 4, 5, 0, 6],
  ['Scout', 0, 3, 7, 4], ['Copper', 1, 6, 4, 9], ['Flint', 3, 12, 0, 14],
  ['Poppy', 4, 2, 0, 6], ['Barley', 0, 5, 1, 11], ['Milo', 1, 13, 0, 2], ['Olive', 2, 16, 3, 1],
  ['Fern', 3, 7, 0, 9], ['Acorn', 0, 13, 1, 10], ['Briar', 5, 16, 0, 5],
  ['Nova', 2, 8, 0, 13], ['Cosmo', 1, 11, 7, 9], ['Luna', 4, 17, 0, 6],
  ['Quill', 2, 0, 1, 1], ['Atlas', 3, 11, 3, 7], ['Fable', 4, 15, 0, 13],
  ['Velvet', 1, 14, 4, 7], ['Pearl', 0, 18, 0, 6], ['Ruby', 4, 14, 1, 14], ['Regis', 5, 1, 3, 10],
  ['Oak', 0, 1, 1, 0],
  ['Hazel', 1, 2, 1, 1],
  ['Moss', 2, 3, 1, 2],
  ['Cedar', 3, 4, 1, 3],
  ['Birch', 4, 5, 1, 4],
  ['Rose', 5, 6, 1, 5],
  ['Ember', 0, 7, 1, 6],
  ['Aspen', 1, 8, 1, 7],
  ['Sprig', 2, 9, 1, 8],
  ['Ivy', 3, 10, 1, 9],
  ['Sable', 4, 11, 1, 0],
  ['Dawn', 5, 12, 1, 1],
  ['Ash', 0, 13, 1, 2],
]
const residents: Visitor[] = cast.map(([name, p, c, g, n], i) => {
  const avatar: AvatarSpec = {
    p, c, g, n, x: 0, b: [4, 12, 9, 5][i % 4], k: 4, w: 1, f: i % 3 ? 0 : 5,
    e: [1, 2, 3, 0, 10][i % 5], m: [0, 1, 3, 6][i % 4], t: i % 7, r: i % 6,
  }
  return { publicId: 'bot-' + name, name, avatar, level: i + 1, bot: true }
})

export function mapVisitors(players: MapPlayer[], viewer: string | null): Visitor[] {
  return UNITS.flatMap(unit => {
    const stops = new Set(LEVELS.filter(l => l.unit === unit.n).map(l => l.n))
    const group: Visitor[] = players
      .filter(p => p.publicId !== viewer && stops.has(p.level))
      .slice(0, 6).map(p => ({ ...p, bot: false }))
    for (const guest of group) stops.delete(guest.level)
    return group.concat(residents.filter(r => stops.has(r.level)).slice(0, 6 - group.length))
  })
}
