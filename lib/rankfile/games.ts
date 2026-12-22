/**
 * Rank & File, the Game room: famous games to read and write, and lessons made from the player's own games.
 *
 * You take one side. The other side's replies play themselves; for each of your moves you either read the notation
 * and make the move, or watch it and write it down. The last move is always yours to write.
 */
import { Chess, type Move } from 'chess.js'
import { shown, type Exercise, type Side } from './exercises'
import type { Profile } from './profile'
import { skillOf } from './review'

export interface FamousGame {
  id: string
  title: string
  white: string
  black: string
  place: string
  year: number
  side: Side
  blurb: string
  moves: string
  /** the stretches to play, as move numbers of your side (everything when absent) */
  parts?: [number, number][]
  /** your move number → what it meant */
  notes: Record<number, string>
}

export const FAMOUS: FamousGame[] = [
  {
    id: 'opera', title: 'The Opera Game', white: 'Paul Morphy', black: 'Duke of Brunswick & Count Isouard', place: 'Paris', year: 1858, side: 'w',
    blurb: 'Played from a box at the opera, against two noblemen. Every piece joins the attack.',
    moves: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
    notes: {
      7: 'One queen move, two threats: f7 and b7.', 10: 'A knight for two pawns, and the king loses its shelter.', 12: 'Castling brings the rook straight to the open file.',
      13: 'A rook for the pinned knight. The second rook takes its place at once.', 16: 'The queen herself! The knight must take.', 17: 'Mate, with the last two pieces Morphy had in play.',
    },
  },
  {
    id: 'reti', title: 'Réti’s double check', white: 'Richard Réti', black: 'Savielly Tartakower', place: 'Vienna', year: 1910, side: 'w',
    blurb: 'Eleven moves, a queen given away, and a check from two pieces at once.',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#',
    notes: { 8: 'It looks like Black simply wins a knight.', 9: 'The queen drags the king onto the open file.', 10: 'Bishop and rook check together: the king can only run.', 11: 'Mate in eleven.' },
  },
  {
    id: 'lasker', title: 'The king walk', white: 'Edward Lasker', black: 'George Thomas', place: 'London', year: 1912, side: 'w',
    blurb: 'A queen sacrifice drags the black king across the whole board, to be mated on White’s own back rank.',
    moves: 'd4 e6 Nf3 f5 Nc3 Nf6 Bg5 Be7 Bxf6 Bxf6 e4 fxe4 Nxe4 b6 Ne5 O-O Bd3 Bb7 Qh5 Qe7 Qxh7+ Kxh7 Nxf6+ Kh6 Neg4+ Kg5 h4+ Kf4 g3+ Kf3 Be2+ Kg2 Rh2+ Kg1 Kd2#',
    parts: [[6, 18]],
    notes: { 11: 'The queen goes, and the king has to come out.', 12: 'Knight and bishop check at once.', 14: 'The king keeps walking down the board.', 18: 'A king move that mates: it uncovers the rook on a1.' },
  },
  {
    id: 'evergreen', title: 'The Evergreen Game', white: 'Adolf Anderssen', black: 'Jean Dufresne', place: 'Berlin', year: 1852, side: 'w',
    blurb: 'Named for a wreath that never fades. Anderssen gives up a rook and his queen, with mate against his own king one move away.',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#',
    parts: [[13, 24]],
    notes: { 17: 'A knight to open the king’s file.', 19: 'A quiet move that hides the whole idea.', 20: 'First the rook.', 21: 'Then the queen, to pull the king out.', 22: 'Two checks at once.', 24: 'Mate with a bishop, a pawn helping.' },
  },
  {
    id: 'immortal', title: 'The Immortal Game', white: 'Adolf Anderssen', black: 'Lionel Kieseritzky', place: 'London', year: 1851, side: 'w',
    blurb: 'A friendly game between tournament rounds. White gives up a bishop, both rooks and the queen, and mates with what’s left.',
    moves: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#',
    parts: [[11, 23]],
    notes: { 11: 'A bishop is hanging. Anderssen has other plans.', 17: 'Both rooks are now up for grabs.', 19: 'A small pawn move that cuts the black queen off from her king.', 22: 'The last gift: the queen.', 23: 'Three minor pieces, and mate.' },
  },
  {
    id: 'century', title: 'The Game of the Century', white: 'Donald Byrne', black: 'Bobby Fischer', place: 'New York', year: 1956, side: 'b',
    blurb: 'Fischer was thirteen. He offers his queen, and his small pieces do the rest. You play Black.',
    moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#',
    parts: [[11, 20], [36, 41]],
    notes: {
      11: 'A knight on the edge that can’t be taken safely.', 17: 'The queen is left hanging, on purpose.', 18: 'Now the king is chased by a knight and a bishop in turns.',
      20: 'Each step of the knight collects something on the way.', 36: 'Many moves later, the net closes.', 41: 'Mate. Fischer’s rook, bishops and knight beat a queen.',
    },
  },
  {
    id: 'deepblue', title: 'Deep Blue’s last word', white: 'Deep Blue', black: 'Garry Kasparov', place: 'New York', year: 1997, side: 'w',
    blurb: 'The final game of the match in which a computer first beat a reigning world champion. It took nineteen moves.',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Ng5 Ngf6 Bd3 e6 N1f3 h6 Nxe6 Qe7 O-O fxe6 Bg6+ Kd8 Bf4 b5 a4 Bb7 Re1 Nd5 Bg3 Kc8 axb5 cxb5 Qd3 Bc6 Bf5 exf5 Rxe7 Bxe7 c4',
    parts: [[5, 19]],
    notes: { 7: 'Two knights could go to f3, so the 1 says which.', 8: 'The knight gives itself up to break the king’s cover.', 18: 'Rook takes queen.', 19: 'Kasparov resigned here.' },
  },
  {
    id: 'kasparov', title: 'Kasparov’s Immortal', white: 'Garry Kasparov', black: 'Veselin Topalov', place: 'Wijk aan Zee', year: 1999, side: 'w',
    blurb: 'Two rooks offered to hunt a king from one side of the board to the other.',
    moves: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7 Rhe1 d4 Nd5 Nbxd5 exd5 Qd6 Rxd4 cxd4 Re7+ Kb6 Qxd4+ Kxa5 b4+ Ka4 Qc3 Qxd5 Ra7 Bb7 Rxb7 Qc4 Qxf6 Kxa3 Qxa6+ Kxb4 c3+ Kxc3 Qa1+ Kd2 Qb2+ Kd1 Bf1 Rd2 Rd7 Rxd7 Bxc4',
    parts: [[24, 38]],
    notes: { 24: 'The first rook.', 25: 'And then the second one.', 27: 'The king is pulled down the board.', 36: 'A quiet bishop move at the end of the hunt.', 38: 'The queen falls, and the rest is easy.' },
  },
]

/** Move numbers of `side` in a line of plies: [number, ply index] */
const plyOf = (n: number, side: Side) => (n - 1) * 2 + (side === 'b' ? 1 : 0)

/** One prompt per chosen ply; the move before it plays first, so consecutive moves read as one game */
function prompts(moves: Move[], plies: number[], side: Side, write: (i: number, m: Move) => boolean): Exercise[] {
  const one = (m: Move, kind: Exercise['kind']): Exercise => ({
    kind, pov: side, fen: m.before, square: m.to, move: shown(m), answer: m.san, strictCheck: false, mover: m.color,
  })
  return plies.map((ply, i) => {
    const m = moves[ply]
    const before = moves[ply - 1]
    return {
      ...one(m, write(i, m) ? 'name-move' : 'play-move'),
      label: `Move ${m.before.split(' ')[5]}`,
      lead: before && one(before, 'name-move'),
    }
  })
}

const play = (sans: string[]) => { const g = new Chess(); return sans.map(s => g.move(s)) }

export function famousLesson(game: FamousGame): Exercise[] {
  const moves = play(game.moves.split(' '))
  const all = Math.ceil((moves.length - (game.side === 'b' ? 1 : 0)) / 2)
  const numbers = (game.parts ?? [[1, all]]).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))
  const list = prompts(moves, numbers.map(n => plyOf(n, game.side)), game.side, i => i % 3 === 2 || i === numbers.length - 1)
  return list.map((ex, i) => ({ ...ex, story: game.notes[numbers[i]], strictCheck: i === list.length - 1 && ex.answer.endsWith('#') }))
}

/* ------------------------------------------------------------------ your own games */

export interface OwnGame {
  /** a short hash of the moves */
  id: string
  white: string
  black: string
  /** 1-0, 0-1, ½-½ or '' */
  result: string
  date: string
  /** moves in notation, space-separated */
  moves: string
  /** which side the player had, when known */
  side: Side
}

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) }

/** Reads a PGN or a bare list of moves. Returns the game, or a sentence about what's wrong. */
export function readGame(text: string, me = ''): OwnGame | string {
  const raw = text.replace(/\r/g, '').trim()
  if (!raw) return 'Paste a game first.'
  const g = new Chess()
  try {
    g.loadPgn(raw)
  } catch {
    return 'That game couldn’t be read. Copy the PGN from the game’s share menu and paste all of it.'
  }
  const h = g.getHeaders()
  if (h.FEN || (h.Variant && h.Variant !== 'Standard')) return 'Only standard chess from the usual starting position works here.'
  const moves = g.history()
  if (moves.length < 10) return moves.length ? 'That game is too short to make a lesson from.' : 'No moves found in there.'
  const name = (s?: string) => (s && s !== '?' ? s.slice(0, 30) : '')
  const white = name(h.White), black = name(h.Black)
  const mine = me.trim().toLowerCase()
  return {
    id: hash(moves.join(' ')), white: white || 'White', black: black || 'Black',
    result: h.Result === '1/2-1/2' ? '½-½' : h.Result && h.Result !== '*' ? h.Result : '',
    date: /^\d{4}/.test(h.UTCDate ?? h.Date ?? '') ? (h.UTCDate ?? h.Date)!.replace(/\.\?\?/g, '').replaceAll('.', '-') : '',
    moves: moves.join(' '), side: mine && black.toLowerCase() === mine ? 'b' : 'w',
  }
}

const OWN_LENGTH = 12

/** The moves of your side most worth reading and writing: the ones with something in them, and the kinds you get wrong */
export function ownLesson(game: OwnGame, profile: Profile): Exercise[] {
  const moves = play(game.moves.split(' '))
  const worth = (m: Move) => {
    const skill = skillOf({ kind: 'name-move', move: shown(m) } as Exercise)
    const seen = skill ? profile.skills[skill] : undefined
    const base = { moves: 1, pawns: 0.4, takes: 2, pawntakes: 2, which: 4, castle: 2.5, promote: 4, enpassant: 5, check: 0, pieces: 0, memory: 0 }[skill ?? 'moves']
    return base + (/[+#]/.test(m.san) ? 1 : 0) + (seen ? (seen.bad / (seen.ok + seen.bad + 2)) * 5 : 0)
  }
  const chosen = moves.map((m, ply) => ({ m, ply })).filter(x => x.m.color === game.side)
    .map(x => ({ ...x, w: worth(x.m) + Math.random() * 0.8 })).sort((a, b) => b.w - a.w).slice(0, OWN_LENGTH)
    .map(x => x.ply).sort((a, b) => a - b)
  // a tap can only promote to a queen, so other promotions are written
  return prompts(moves, chosen, game.side, (i, m) => i % 2 === 1 || (!!m.promotion && m.promotion !== 'q'))
}

/* ------------------------------------------------------------------ fetching from Lichess and Chess.com */

export type Site = 'lichess' | 'chesscom'
const fail = (status: number, name: string) => (status === 404 ? `No player called “${name}” there.` : status === 429 ? 'That site asked us to slow down. Try again in a minute.' : 'That site didn’t answer. Try again, or paste the game.')

/** A Lichess game link → its PGN; null when the text isn't a link */
export function lichessId(text: string): string | null {
  return text.trim().match(/^(?:https?:\/\/)?(?:www\.)?lichess\.org\/([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:[/?#]\S*)?$/)?.[1] ?? null
}
export async function fetchLichessGame(id: string): Promise<OwnGame | string> {
  try {
    const r = await fetch(`https://lichess.org/game/export/${id}?clocks=false&evals=false`, { headers: { Accept: 'application/x-chess-pgn' } })
    return r.ok ? readGame(await r.text()) : 'Lichess doesn’t have a game at that link.'
  } catch {
    return 'Lichess didn’t answer. Try again, or paste the game.'
  }
}

/** The player's latest standard games, newest first, straight from the site's public API */
export async function fetchGames(site: Site, rawName: string): Promise<OwnGame[] | string> {
  const name = rawName.trim()
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(name)) return 'That doesn’t look like a username.'
  const usable = (pgns: string[]) => pgns.map(p => readGame(p, name)).filter((g): g is OwnGame => typeof g !== 'string').slice(0, 8)
  try {
    let pgns: string[] = []
    if (site === 'lichess') {
      const r = await fetch(`https://lichess.org/api/games/user/${name}?max=12&clocks=false&evals=false&opening=false&perfType=bullet,blitz,rapid,classical,correspondence`, { headers: { Accept: 'application/x-chess-pgn' } })
      if (!r.ok) return fail(r.status, name)
      pgns = (await r.text()).split(/\n\n(?=\[Event )/)
    } else {
      const base = `https://api.chess.com/pub/player/${name.toLowerCase()}/games/archives`
      const r = await fetch(base)
      if (!r.ok) return fail(r.status, name)
      const { archives } = await r.json() as { archives: string[] }
      for (const month of archives.slice(-3).reverse()) {
        if (pgns.length >= 8 || !month.startsWith('https://api.chess.com/')) break
        const m = await fetch(month)
        if (!m.ok) continue
        const { games } = await m.json() as { games: { pgn?: string; rules: string }[] }
        pgns.push(...games.filter(x => x.rules === 'chess' && x.pgn).reverse().slice(0, 12).map(x => x.pgn!))
      }
    }
    const games = usable(pgns)
    return games.length ? games : 'No standard games found for that player.'
  } catch {
    return 'That site didn’t answer. Try again, or paste the game.'
  }
}
