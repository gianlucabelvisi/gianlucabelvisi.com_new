import { randomAvatar, type AvatarSpec } from './avatar'
import { UNITS, type Lang } from './course'

/**
 * The locals: made-up characters who live on the map, two or three in every city, so the journey never feels empty
 * even when no other learner is about. They stay where they are (they're not learning, they live there), chat with
 * whoever is next to them, wave you goodbye and welcome you like everyone else. Their looks are generated from a
 * fixed seed, so each one is the same person on every visit and every device.
 */
export interface Local { id: string; name: string; avatar: AvatarSpec; at: string }

const NAMES = [
  'Nonna Rosa', 'Giuseppe', 'Chiara', 'Zio Luigi', 'Francesca', 'Matteo', 'Signora Pina', 'Antonio', 'Sofia', 'Lorenzo',
  'Martina', 'Don Pietro', 'Elena', 'Salvatore', 'Beatrice', 'Alessandro', 'Valentina', 'Enzo', 'Carla', 'Davide',
  'Federica', 'Nonno Gino', 'Paola', 'Tommaso', 'Lucia', 'Riccardo', 'Silvia', 'Bruno', 'Teresa', 'Franco',
  'Giovanna', 'Marcello', 'Rita', 'Vittorio', 'Ilaria', 'Pasquale', 'Agnese', 'Carmine', 'Ornella', 'Fabio',
]
const LANGS: Lang[] = ['en', 'ru', 'es', 'fr']

function seeded(seed: number) {
  let h = seed >>> 0
  return () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) / 16777216 }
}

export const LOCALS: Local[] = (() => {
  const out: Local[] = []
  let k = 0
  UNITS.forEach((u, ui) => {
    const rnd = seeded(7919 * (ui + 1))
    const count = 2 + (ui % 3 === 0 ? 1 : 0)
    // two of them usually share a chapter, so there's a conversation to walk into
    const first = u.ids[Math.floor(rnd() * u.ids.length)]
    for (let i = 0; i < count; i++) {
      const at = i === 1 ? first : u.ids[Math.floor(rnd() * u.ids.length)]
      const name = NAMES[k % NAMES.length]
      out.push({ id: `local-${ui}-${i}`, name, at, avatar: randomAvatar(LANGS[k % LANGS.length], seeded(104729 * (k + 3))) })
      k++
    }
  })
  return out
})()
