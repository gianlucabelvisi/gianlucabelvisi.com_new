import { api } from '../convex/_generated/api'
import type { Doc } from '../convex/_generated/dataModel'
import { convex } from './convex'
import { gameStorage as cache, selectStorage } from './gameStorage'

const keys = {
  avanti: ['avanti-player', 'avanti-progress', 'avanti-misses', 'avanti-route', 'avanti-at'],
  'rank-and-file': ['rankfile:player', 'rankfile:profile', 'rankfile:public', 'rankfile:games', 'rankfile:username'],
  tetratro: ['tetratro:player', 'tetratro:run', 'tetratro:best', 'tetratro:name', 'tetratro:avatar'],
}
export type Game = keyof typeof keys
export const games = Object.keys(keys) as Game[]
export function recentGames() {
  try {
    return games.filter(game => keys[game].slice(1, 3).some(k => cache.getItem(k)))
  } catch { return [] }
}

function playerId(game: Game) {
  const raw = cache.getItem(keys[game][0])
  if (!raw) return null
  return game === 'avanti' ? raw : JSON.parse(raw) as string
}

export function connectGames(user: string, rows: Doc<'gameAccounts'>[], warn: () => void) {
  selectStorage(user)
  const revisions = new Map<Game, number>()
  const blocked = new Set<Game>()
  let queue = Promise.resolve()
  function save(game: Game, imported?: Map<string, string | null>) {
    const player = playerId(game)
    if (!player || blocked.has(game)) return
    const checkpoint = game === 'tetratro'
      ? JSON.stringify(keys.tetratro.slice(1).map(k => cache.getItem(k))) : undefined
    queue = queue.then(async () => {
      if (blocked.has(game)) return
      const revision = revisions.get(game) ?? 0
      const ok = await convex!.mutation(api.accounts.save, { user, game, player, checkpoint, revision })
      if (!ok) {
        blocked.add(game)
        warn()
      } else {
        revisions.set(game, revision + 1)
        // Keep the original until Convex acknowledges it. Another tab may
        // have played as a guest while the request was in flight.
        if (imported && [...imported].every(([k, value]) => localStorage.getItem(k) === value)) {
          for (const key of imported.keys()) localStorage.removeItem(key)
        }
      }
    }).catch(warn)
  }

  for (const game of games) {
    const row = rows.find(r => r.game === game)
    const [id, ...fields] = keys[game]
    // Move guest saves only into an empty account slot. A second device's
    // unrelated guest game stays available after signing out.
    if (!row) {
      if (!cache.getItem(id) && localStorage.getItem(id)) {
        for (const key of [...fields, id]) {
          const value = localStorage.getItem(key)
          if (value !== null) cache.setItem(key, value)
        }
        save(game, new Map(keys[game].map(k => [k, localStorage.getItem(k)])))
        continue
      }
      save(game)
      continue
    }
    revisions.set(game, row.revision)
    if (!row.player) {
      for (const key of keys[game]) cache.removeItem(key)
      continue
    }
    if (playerId(game) !== row.player) {
      for (const key of fields) cache.removeItem(key)
    }
    cache.setItem(id, game === 'avanti' ? row.player : JSON.stringify(row.player))
    if (game === 'tetratro' && row.checkpoint) {
      const values = JSON.parse(row.checkpoint)
      if (!Array.isArray(values) || values.length !== fields.length) throw Error('Invalid checkpoint')
      fields.forEach((key, i) => {
        if (typeof values[i] === 'string') cache.setItem(key, values[i])
        else cache.removeItem(key)
      })
    }
  }
  selectStorage(user, key => {
    const game = games.find(g => keys[g].includes(key))
    if (game && (game === 'tetratro' || key === keys[game][0])) save(game)
  })
  return Array.from(new Set([...rows.filter(r=>r.player).sort((a,b) => b.played - a.played).map(r => r.game), ...recentGames()]))
}

export function clearGameCache(game: Game, user?: string) {
  const prefix = user ? 'games:' + user + ':' : ''
  for (const key of keys[game]) localStorage.removeItem(prefix + key)
}
