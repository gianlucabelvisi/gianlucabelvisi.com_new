/**
 * Rank & File: makes the prompts of a lesson and marks the answers.
 * Positions come from chess.js, so every move shown is legal and every expected answer is the move's
 * official notation (SAN), with the right disambiguation, check and mate signs.
 */
import { Chess, type Move } from 'chess.js'
import { BOSS_LENGTH, LEGACY_LEVELS, duels, isBoss, LESSON_LENGTH, LEVELS, levelById, PRACTICE_ID, type LevelDef, type MoveSet, type Pov, type Spec } from './levels'
import { OPENINGS, TRAPS, type Line } from './lines'
import { squareIndex, squareName, type Profile } from './profile'

export type Side = 'w' | 'b'

export interface MoveShown {
  from: string
  to: string
  san: string
  /** the piece letter after promotion, lower case */
  promotion?: string
  /** where the captured piece stood (differs from `to` en passant) */
  capturedAt?: string
  /** castling: the rook's move */
  rook?: { from: string; to: string }
}

export interface Exercise {
  kind: Spec['kind']
  pov: Side
  /** position shown before the prompt (for moves: before the move) */
  fen: string
  /** the square the prompt is about: highlighted, to find, or the move's destination */
  square: string
  move?: MoveShown
  /** canonical answer, shown on a mistake */
  answer: string
  /** + and # are part of the answer */
  strictCheck: boolean
  /** what the line is, for openings and traps */
  label?: string
  /** who moves, for move prompts */
  mover?: Side
  /** the piece a name-piece / find-piece / flash prompt is about; `named` is how the prompt calls it (N, or Nf3 when there are two) */
  piece?: { letter: string; color: Side; named: string }
  /** follow: the piece's moves; mind-eye: the moves of the game, numbered */
  steps?: string[]
  /** follow: where the piece starts; flash: how long the pieces stay visible (ms) */
  start?: string
  flashMs?: number
  /** follow: every square the piece visits, for the review */
  path?: string[]
  recall?: 'previous' | 'two'
  /** a move played before the prompt starts: the pawn's double step, or the opponent's reply in a real game */
  lead?: Exercise
  score?: string
  /** what this move meant, told once it's answered (famous games) */
  story?: string
  /** how to read the square, for a first-time visitor */
  coach?: string
  /** asked again because it was missed before (lib/rankfile/review.ts) */
  again?: boolean
}

const FILES = 'abcdefgh'

/* ------------------------------------------------------------------ randomness */

/**
 * Every random choice below goes through `rand`. Normally it is Math.random; inside `seeded` it is a
 * seeded generator, so the same seed always makes the same lesson: that is what lets a friend play exactly
 * your prompts, and everyone play the same Daily challenge.
 */
let rand: () => number = Math.random

/** mulberry32: small, fast, good enough for shuffling chess prompts */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** A 32-bit hash of a string seed (FNV-1a) */
export function hashSeed(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
export function seeded<T>(seed: string, fn: () => T): T {
  const prev = rand
  rand = mulberry32(hashSeed(seed))
  try { return fn() } finally { rand = prev }
}
/** A fresh seed for a lesson, so it can be replayed by someone else */
export const newSeed = () => Math.floor(Math.random() * 2 ** 32).toString(36)

const rnd = (n: number) => Math.floor(rand() * n)
const pick = <T,>(a: readonly T[]): T => a[rnd(a.length)] // undefined for an empty list: callers treat that as "try again"
export const shuffle = <T,>(a: T[]): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
const povOf = (p: Pov): Side => (p === 'mix' ? (rand() < 0.5 ? 'w' : 'b') : p)
const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'

/* ------------------------------------------------------------------ squares */

/** Next square to ask about: avoids the last few, and in practice mode prefers the ones you get wrong or slow */
function nextSquare(recent: string[], weights?: number[]): string {
  for (let tries = 0; tries < 50; tries++) {
    let i: number
    if (weights) {
      const total = weights.reduce((a, b) => a + b, 0)
      let r = rand() * total
      i = 0
      while (i < 63 && r >= weights[i]) { r -= weights[i]; i++ }
    } else i = rnd(64)
    const sq = squareName(i)
    if (!recent.includes(sq)) return sq
  }
  return squareName(rnd(64))
}

/** How much each square needs practice: misses count three times, slow answers count, unseen squares a little */
export function squareWeakness(p: Profile): number[] {
  return Array.from({ length: 64 }, (_, i) => {
    const ok = p.sq.ok[i], bad = p.sq.bad[i], n = ok + bad
    if (!n) return 2
    const avg = p.sq.ms[i] / n
    return 1 + (bad * 3) / n * 4 + Math.max(0, avg - 2500) / 1500
  })
}

/* ------------------------------------------------------------------ positions */

type PieceCode = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
interface Placed { sq: string; t: PieceCode; c: Side }

function fenOf(pieces: Placed[], turn: Side, castling = '-', ep = '-'): string {
  const grid: string[][] = Array.from({ length: 8 }, () => Array(8).fill(''))
  for (const p of pieces) grid[8 - Number(p.sq[1])][FILES.indexOf(p.sq[0])] = p.c === 'w' ? p.t.toUpperCase() : p.t
  const rows = grid.map(row => {
    let s = '', empty = 0
    for (const c of row) { if (!c) empty++; else { if (empty) s += empty; empty = 0; s += c } }
    return s + (empty ? empty : '')
  })
  return `${rows.join('/')} ${turn} ${castling} ${ep} 0 1`
}

/** A legal-looking position, or null: both kings, apart, and the side not to move not in check */
function load(fen: string): Chess | null {
  try {
    const g = new Chess(fen)
    const other = fen.replace(/ ([wb]) /, (_, t) => ` ${t === 'w' ? 'b' : 'w'} `)
    try { if (new Chess(other, { skipValidation: true }).inCheck()) return null } catch { return null }
    return g
  } catch {
    return null
  }
}

const distance = (a: string, b: string) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a.charCodeAt(1) - b.charCodeAt(1)))
const allSquares = () => Array.from({ length: 64 }, (_, i) => squareName(i))

/** Kings plus the given extra pieces on random free squares (pawns stay off the first and last ranks) */
function scatter(extra: { t: PieceCode; c: Side }[], fixed: Placed[] = []): Placed[] | null {
  const used = new Set(fixed.map(p => p.sq))
  const free = () => shuffle(allSquares().filter(s => !used.has(s)))
  const placed: Placed[] = [...fixed]
  for (const c of ['w', 'b'] as Side[]) {
    if (placed.some(p => p.t === 'k' && p.c === c)) continue
    const sq = free().find(s => !placed.some(p => p.t === 'k' && distance(p.sq, s) < 2))
    if (!sq) return null
    placed.push({ sq, t: 'k', c }); used.add(sq)
  }
  for (const e of extra) {
    const sq = free().find(s => e.t !== 'p' || (s[1] !== '1' && s[1] !== '8'))
    if (!sq) return null
    placed.push({ sq, t: e.t, c: e.c }); used.add(sq)
  }
  return placed
}

export function shown(m: Move): MoveShown {
  const out: MoveShown = { from: m.from, to: m.to, san: m.san }
  if (m.promotion) out.promotion = m.promotion
  if (m.isEnPassant()) out.capturedAt = m.to[0] + m.from[1]
  else if (m.captured) out.capturedAt = m.to
  if (m.isKingsideCastle()) out.rook = { from: 'h' + m.from[1], to: 'f' + m.from[1] }
  if (m.isQueensideCastle()) out.rook = { from: 'a' + m.from[1], to: 'd' + m.from[1] }
  return out
}

/** Try random positions until `choose` finds a move worth asking about */
function search(make: (mover: Side) => { pieces: Placed[] | null; castling?: string; ep?: string } | null, choose: (moves: Move[], g: Chess) => Move | undefined, mover: Side) {
  for (let i = 0; i < 400; i++) {
    const made = make(mover)
    if (!made || !made.pieces) continue
    const g = load(fenOf(made.pieces, mover, made.castling, made.ep))
    if (!g) continue
    const m = choose(g.moves({ verbose: true }), g)
    if (m) return { fen: g.fen(), move: m }
  }
  return null
}

const OFFICERS: PieceCode[] = ['n', 'b', 'r', 'q']
const other = (s: Side): Side => (s === 'w' ? 'b' : 'w')
const filler = (c: Side, n: number) => Array.from({ length: n }, () => ({ t: pick<PieceCode>(['p', 'p', 'p', 'n', 'b', 'r']), c }))
const sanHasDisambiguation = (san: string) => /^[NBRQK][a-h1-8]{1,2}x?[a-h][1-8]/.test(san.replace(/[+#]/g, '')) && san.replace(/[x+#=]/g, '').length > 3

function moveFor(set: Exclude<MoveSet, 'openings' | 'traps'>, mover: Side) {
  const them = other(mover)
  switch (set) {
    case 'quiet': {
      // one piece of a chosen kind moves; the kings only get the odd turn
      const t = pick<PieceCode>(['n', 'n', 'b', 'b', 'r', 'r', 'q', 'q', 'k'])
      return search(
        () => ({ pieces: scatter([{ t, c: mover }, ...filler(mover, rnd(2)), ...filler(them, 1 + rnd(2))]) }),
        moves => pick(moves.filter(m => m.piece === t && !m.captured && !m.isKingsideCastle() && !m.isQueensideCastle() && !sanHasDisambiguation(m.san))),
        mover,
      )
    }
    case 'pawns':
      return search(
        () => ({ pieces: scatter([{ t: 'p', c: mover }, { t: 'p', c: mover }, { t: 'p', c: mover }, ...filler(mover, 1), ...filler(them, 2)]) }),
        moves => {
          const p = moves.filter(m => m.piece === 'p' && !m.captured && !m.promotion)
          // double steps are worth seeing more often than they turn up by chance
          const doubles = p.filter(m => Math.abs(Number(m.from[1]) - Number(m.to[1])) === 2)
          return doubles.length && rand() < 0.35 ? pick(doubles) : p.length ? pick(p) : undefined
        },
        mover,
      )
    case 'captures':
      return search(
        () => ({ pieces: scatter([...filler(mover, 2 + rnd(2)), { t: pick(OFFICERS), c: mover }, ...filler(them, 3 + rnd(3))]) }),
        moves => {
          const caps = moves.filter(m => m.captured && !m.promotion && !m.isEnPassant() && !sanHasDisambiguation(m.san))
          const pawnCaps = caps.filter(m => m.piece === 'p')
          return pawnCaps.length && rand() < 0.35 ? pick(pawnCaps) : caps.length ? pick(caps) : undefined
        },
        mover,
      )
    case 'check':
      return search(
        () => ({ pieces: scatter([{ t: pick(OFFICERS), c: mover }, { t: pick(OFFICERS), c: mover }, ...filler(mover, 1 + rnd(2)), ...filler(them, 2 + rnd(3))]) }),
        moves => {
          const checks = moves.filter(m => /[+#]$/.test(m.san) && !m.promotion)
          const mates = checks.filter(m => m.san.endsWith('#'))
          return mates.length && rand() < 0.5 ? pick(mates) : checks.length ? pick(checks) : undefined
        },
        mover,
      )
    case 'disambig':
      return search(
        () => {
          const t = pick<PieceCode>(['n', 'n', 'n', 'r', 'r', 'q'])
          return { pieces: scatter([{ t, c: mover }, { t, c: mover }, ...(t === 'q' ? [{ t, c: mover }] : []), ...filler(mover, rnd(2)), ...filler(them, 1 + rnd(3))]) }
        },
        moves => {
          const d = moves.filter(m => sanHasDisambiguation(m.san))
          return d.length ? pick(d) : undefined
        },
        mover,
      )
    case 'special':
      return special(mover)
  }
}

/** Castling, promotion and en passant, each set up on purpose */
function special(mover: Side) {
  const them = other(mover)
  const home = mover === 'w' ? '1' : '8'
  const kind = pick(['O-O', 'O-O-O', 'promo', 'promo', 'ep'] as const)
  if (kind === 'O-O' || kind === 'O-O-O') {
    return search(
      () => {
        const fixed: Placed[] = [{ sq: 'e' + home, t: 'k', c: mover }, { sq: 'a' + home, t: 'r', c: mover }, { sq: 'h' + home, t: 'r', c: mover }]
        const pawnRank = mover === 'w' ? '2' : '7'
        for (const f of shuffle(['a', 'b', 'c', 'f', 'g', 'h']).slice(0, 3)) fixed.push({ sq: f + pawnRank, t: 'p', c: mover })
        const pieces = scatter([...filler(them, 2 + rnd(3))], fixed)
        // nothing of ours between king and rooks, and no enemy piece on our back rank
        if (pieces && pieces.some(p => p.sq[1] === home && 'bcdfg'.includes(p.sq[0]))) return null
        return { pieces, castling: mover === 'w' ? 'KQ' : 'kq' }
      },
      moves => moves.find(m => m.san.replace(/[+#]/g, '') === kind),
      mover,
    )
  }
  if (kind === 'promo') {
    const from7 = mover === 'w' ? '7' : '2'
    return search(
      () => {
        const f = pick([...FILES])
        const fixed: Placed[] = [{ sq: f + from7, t: 'p', c: mover }]
        const extra = [...filler(them, 2 + rnd(2)), ...filler(mover, rnd(2))]
        // sometimes there is something to capture on the way in
        const side = FILES[FILES.indexOf(f) + (rand() < 0.5 ? 1 : -1)]
        if (side && rand() < 0.4) fixed.push({ sq: side + (mover === 'w' ? '8' : '1'), t: pick<PieceCode>(['r', 'n', 'b']), c: them })
        return { pieces: scatter(extra, fixed) }
      },
      moves => {
        const promos = moves.filter(m => m.promotion)
        if (!promos.length) return undefined
        const want = rand() < 0.65 ? 'q' : pick(['n', 'r', 'b'])
        const caps = promos.filter(m => m.captured && m.promotion === want)
        return caps.length && rand() < 0.6 ? pick(caps) : promos.find(m => m.promotion === want)
      },
      mover,
    )
  }
  // en passant: an enemy pawn has just made a double step past ours
  return search(
    () => {
      const f = pick([...FILES])
      const adj = FILES[FILES.indexOf(f) + (rand() < 0.5 ? 1 : -1)]
      if (!adj) return null
      const rank = mover === 'w' ? '5' : '4'
      const epRank = mover === 'w' ? '6' : '3'
      const fixed: Placed[] = [{ sq: f + rank, t: 'p', c: mover }, { sq: adj + rank, t: 'p', c: them }]
      const behind = mover === 'w' ? ['6', '7'] : ['3', '2']
      const pieces = scatter([...filler(mover, 1 + rnd(2)), ...filler(them, 1 + rnd(2))], fixed)
      if (!pieces || pieces.some(p => p.sq[0] === adj && behind.includes(p.sq[1]))) return null
      return { pieces, ep: adj + epRank }
    },
    moves => moves.find(m => m.isEnPassant()),
    mover,
  )
}

/* ------------------------------------------------------------------ lines */

interface LineStep { fen: string; move: Move; label: string; pov: Side }

/** Consecutive moves of random lines, enough for a lesson; each line is seen from one side throughout */
function lineSteps(lines: Line[], count: number): LineStep[] {
  const out: LineStep[] = []
  const order = shuffle([...lines])
  let li = 0
  while (out.length < count) {
    const line = order[li++ % order.length]
    const pov: Side = rand() < 0.5 ? 'w' : 'b'
    const g = new Chess()
    const sans = line.moves.split(' ')
    // long openings may start a few moves in, so later moves get practice too
    const skip = sans.length > count && rand() < 0.5 ? rnd(Math.min(6, sans.length - count)) : 0
    sans.forEach((san, i) => {
      const fen = g.fen()
      const move = g.move(san)
      if (i >= skip && out.length < count) out.push({ fen, move, label: line.name, pov })
    })
  }
  return out
}

/* ------------------------------------------------------------------ pieces */

const LETTER: Record<PieceCode, string> = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' }

/** A busy middlegame-looking position: both kings and 10-18 other pieces */
function crowd(): Placed[] {
  for (let tries = 0; tries < 50; tries++) {
    const extra: { t: PieceCode; c: Side }[] = []
    for (const c of ['w', 'b'] as Side[]) {
      extra.push({ t: 'q', c }, { t: 'r', c }, { t: 'b', c }, { t: 'n', c })
      if (rand() < 0.5) extra.push({ t: 'r', c })
      if (rand() < 0.5) extra.push({ t: 'n', c })
      if (rand() < 0.35) extra.push({ t: 'b', c })
      for (let k = 2 + rnd(4); k > 0; k--) extra.push({ t: 'p', c })
    }
    const pieces = scatter(shuffle(extra).slice(0, 10 + rnd(9)))
    if (pieces) return pieces
  }
  return scatter([])!
}

/** Pick by kind first, so pawns (the most numerous) don't take over the lesson */
function pickPiece(pieces: Placed[], avoid?: PieceCode): Placed {
  const kinds = [...new Set(pieces.map(p => p.t))].filter(t => t !== avoid)
  const t = pick(kinds.length ? kinds : [...new Set(pieces.map(p => p.t))])
  return pick(pieces.filter(p => p.t === t))
}

export function pieceExercise(kind: 'name-piece' | 'find-piece', pov: Side, last?: PieceCode): Exercise {
  const pieces = crowd()
  const fen = fenOf(pieces, 'w')
  const target = pickPiece(pieces, last)
  const letter = LETTER[target.t]
  const twins = pieces.filter(p => p.t === target.t && p.c === target.c).length > 1
  // notation's own way to single one out: the letter plus its square (a pawn is just its square)
  const named = twins ? (target.t === 'p' ? target.sq : letter + target.sq) : letter
  return {
    kind, pov, fen, square: target.sq,
    answer: kind === 'name-piece' ? letter : target.sq,
    strictCheck: false,
    piece: { letter, color: target.c, named },
  }
}

/* ------------------------------------------------------------------ play, flash, follow, mind's eye */

/** A move to make on the board (no underpromotions: a tap can't choose the piece, so it's always a queen) */
function playExercise(set: 'quiet' | 'pawns' | 'captures' | 'special', pov: Pov): Exercise {
  const mover: Side = povOf(pov)
  let found = null as ReturnType<typeof moveFor>
  for (let k = 0; k < 20 && !found; k++) {
    const f = moveFor(set, mover)
    if (f && (!f.move.promotion || f.move.promotion === 'q')) found = f
  }
  found ??= moveFor('quiet', mover) ?? moveFor('quiet', mover)
  if (!found) return squareExercise('find-square', mover, [])
  const m = shown(found.move)
  return { kind: 'play-move', pov: mover, fen: found.fen, square: m.to, move: m, answer: found.move.san, strictCheck: false, mover }
}

/** A smaller crowd, and a piece that is the only one of its kind and colour, so "the white knight" is unambiguous */
export function flashExercise(pov: Side, ms: number): Exercise {
  for (let tries = 0; tries < 100; tries++) {
    const extra: { t: PieceCode; c: Side }[] = []
    for (const c of ['w', 'b'] as Side[]) {
      for (const t of shuffle<PieceCode>(['q', 'r', 'b', 'n', 'p', 'p']).slice(0, 2 + rnd(3))) extra.push({ t, c })
    }
    const pieces = scatter(extra)
    if (!pieces) continue
    const unique = pieces.filter(p => pieces.filter(o => o.t === p.t && o.c === p.c).length === 1)
    if (!unique.length) continue
    const target = pick(unique)
    return {
      kind: 'flash', pov, fen: fenOf(pieces, 'w'), square: target.sq, answer: target.sq, strictCheck: false, flashMs: ms,
      piece: { letter: LETTER[target.t], color: target.c, named: LETTER[target.t] },
    }
  }
  return squareExercise('find-square', pov, [])
}

const KNIGHT_JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const KING_STEPS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Where a lone piece can go from a square on an otherwise empty board */
function reach(t: PieceCode, sq: string): string[] {
  const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1
  const on = (x: number, y: number) => x >= 0 && x < 8 && y >= 0 && y < 8
  const name = (x: number, y: number) => FILES[x] + (y + 1)
  if (t === 'n' || t === 'k') return (t === 'n' ? KNIGHT_JUMPS : KING_STEPS).filter(([dx, dy]) => on(f + dx, r + dy)).map(([dx, dy]) => name(f + dx, r + dy))
  const dirs = t === 'r' ? ROOK_DIRS : t === 'b' ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS]
  const out: string[] = []
  for (const [dx, dy] of dirs) for (let k = 1; on(f + dx * k, r + dy * k); k++) out.push(name(f + dx * k, r + dy * k))
  return out
}

/** Three squares for a first-time visitor, each explained a little less */
export function tasterLesson(): Exercise[] {
  return [
    ['e4', 'Letters run a to h from the left. Numbers run 1 to 8 from the bottom. This is e4.'],
    ['c3', 'Third column from the left: c. Now count up from the bottom.'],
    ['g6', 'Your turn: letter first, then number.'],
  ].map(([square, coach]) => ({ ...squareExercise('name-square', 'w', []), square, answer: square, coach }))
}

const PIECE_WORD: Record<PieceCode, string> = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' }

function followExercise(pov: Side, steps: number): Exercise {
  const t = pick<PieceCode>(['n', 'n', 'n', 'b', 'r', 'q', 'k'])
  const color = pov
  let start = squareName(rnd(64))
  const path = [start]
  for (let k = 0; k < steps; k++) {
    const options = reach(t, path[path.length - 1]).filter(s => !path.includes(s))
    if (!options.length) { start = squareName(rnd(64)); path.length = 0; path.push(start); k = -1; continue }
    path.push(pick(options))
  }
  const letter = LETTER[t]
  const end = path[path.length - 1]
  return {
    kind: 'follow', pov, fen: fenOf([{ sq: path[0], t, c: color }], 'w'), square: end, answer: end, strictCheck: false,
    steps: path.slice(1).map(s => letter + s), start: path[0], path,
    piece: { letter, color, named: `${PIECE_WORD[t]} on ${path[0]}` },
  }
}

/** Number a list of plies the way a game score does: 1.e4 e5 2.Nf3 Nc6 */
function numbered(sans: string[]): string[] {
  return sans.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}.${san}` : san))
}

function mindEyeExercise(pov: Side, length?:number): Exercise {
  for (let tries = 0; tries < 40; tries++) {
    const line = pick(OPENINGS)
    const sans = line.moves.split(' ')
    const g = new Chess()
    const played: Move[] = []
    for (const san of sans.slice(0, 9)) played.push(g.move(san))
    // stop after a move that is worth asking about: a piece move or a pawn capture, not a plain push
    const good = played.map((m, i) => ({ m, i })).filter(({ m, i }) => i >= 3 && (!length || i+1===length) && (m.piece !== 'p' || m.captured) && !m.isKingsideCastle() && !m.isQueensideCastle())
    if (!good.length) continue
    // favour pieces that had already moved (you have to track them) and captures; plain developing moves less
    const weighted = good.flatMap(g => {
      const movedBefore = played.slice(0, g.i).some(p => p.to === g.m.from)
      return Array(movedBefore ? 4 : g.m.captured ? 2 : 1).fill(g)
    })
    const { m, i } = pick(weighted)
    const steps = numbered(played.slice(0, i + 1).map(x => x.san))
    return {
      kind: 'mind-eye', pov, fen: new Chess().fen(), square: m.from, answer: m.from, strictCheck: false, steps, label: line.name, mover: m.color,
      piece: { letter: LETTER[m.piece as PieceCode], color: m.color, named: m.san },
    }
  }
  return length ? mindEyeExercise(pov) : followExercise(pov, 3)
}

/** Openings to play, one move at a time, both sides */
function playLineSteps(count: number): Exercise[] {
  return lineSteps(OPENINGS, count).map(st => {
    const m = shown(st.move)
    return { kind: 'play-move', pov: st.pov, fen: st.fen, square: m.to, move: m, answer: st.move.san, strictCheck: false, label: st.label, mover: st.move.color }
  })
}

/* ------------------------------------------------------------------ lessons */

function squareExercise(kind: 'name-square' | 'find-square', pov: Side, recent: string[], weights?: number[]): Exercise {
  const square = nextSquare(recent, weights)
  return { kind, pov, fen: EMPTY_FEN, square, answer: square, strictCheck: false }
}

export function moveExercise(set: Exclude<MoveSet, 'openings' | 'traps'>, pov: Pov): Exercise {
  const side = povOf(pov)
  // in single-side levels you watch your own pieces move; mixed levels also show the opponent's moves
  const mover: Side = pov === 'mix' ? (rand() < 0.5 ? 'w' : 'b') : side
  // a set can, very rarely, find nothing in its tries: try again, then fall back to a quiet move
  let found = moveFor(set, mover)
  for (let k = 0; k < 6 && !found; k++) found = moveFor(k < 3 ? set : 'quiet', mover)
  if (!found) return squareExercise('name-square', side, [])
  const m = shown(found.move)
  return { kind: 'name-move', pov: side, fen: found.fen, square: m.to, move: m, answer: found.move.san, strictCheck: set === 'check', mover }
}

// Original challenge seeds are at most seven base-36 digits. Keep their ten-prompt replay.
function line(moves: string, play = 0, label?: string, fen?: string): Exercise[] {
  const g = new Chess(fen)
  const history: string[] = []
  return moves.split(' ').map((san, i) => {
    const before = g.fen()
    const m = g.move(san)
    const score = numbered(history).join(' ')
    history.push(m.san)
    return {
      kind: i < play ? 'play-move' : 'name-move',
      pov: 'w',
      mover: m.color,
      fen: before,
      square: m.to,
      move: shown(m),
      answer: m.san,
      strictCheck: true,
      label,
      score,
    }
  })
}

function specialDrill(i: number): Exercise {
  if (i < 2) return line(i ? 'O-O-O' : 'O-O', 1, undefined, '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1')[0]
  if (i === 2) {
    const f = pick(['a', 'b', 'c', 'f', 'g', 'h'])
    return line(
      f + '8=Q',
      1,
      undefined,
      fenOf(
        [
          { t: 'p', c: 'w', sq: f + '7' },
          { t: 'k', c: 'w', sq: 'e1' },
          { t: 'k', c: 'b', sq: 'e6' },
        ],
        'w',
      ),
    )[0]
  }
  const file = 1 + rnd(6),
    a = FILES[file],
    b = FILES[file + pick([-1, 1])]
  const [push, take] = line(
    b + '5 ' + a + 'x' + b + '6',
    2,
    undefined,
    fenOf(
      [
        { t: 'p', c: 'w', sq: a + '5' },
        { t: 'p', c: 'b', sq: b + '7' },
        { t: 'k', c: 'w', sq: 'e1' },
        { t: 'k', c: 'b', sq: 'e8' },
      ],
      'b',
    ),
  )
  return { ...take, score: '', lead: push }
}

function discover(blocked: boolean, move = 'Bc4') {
  return line(move, 0, undefined, '4k3/8/8/' + (blocked ? '4p3' : '8') + '/8/8/4B3/K3R3 w - - 0 1')[0]
}

export function walkthrough(id: string) {
  switch (id) {
    case 'castle':
      return [specialDrill(0), specialDrill(1), specialDrill(2)]
    case 'en-passant':
      return [specialDrill(3)]
    case 'discovery':
      return [discover(false), discover(true)]
    default:
      return []
  }
}

function track(two: boolean, pov: Side): Exercise {
  if (!two) {
    const q = followExercise(pov, 3)
    const square = q.path![2]
    return { ...q, recall: 'previous', square, answer: square }
  }
  const route = (rank: number) => {
    const path = [pick(['b', 'g']) + rank]
    for (let k = 0; k < 3; k++) {
      const options = reach('n', path[k]).filter((s) => Number(s[1]) <= 4 === (rank === 1))
      path.push(pick(options.filter((s) => !path.includes(s))) ?? pick(options))
    }
    return path
  }
  const w = route(1),
    b = route(8),
    color = povOf('mix')
  const path = color === 'w' ? w : b,
    square = path[3]
  return {
    kind: 'follow',
    pov,
    recall: 'two',
    path,
    square,
    answer: square,
    strictCheck: false,
    fen: fenOf(
      [
        { t: 'n', c: 'w', sq: w[0] },
        { t: 'n', c: 'b', sq: b[0] },
      ],
      'w',
    ),
    steps: w.slice(1).flatMap((sq, k) => ['White N' + sq, 'Black N' + b[k + 1]]),
    piece: { letter: 'N', color, named: color === 'w' ? 'White knight' : 'Black knight' },
  }
}

function identify(id: string, i: number, pov: Side): Exercise {
  const t = (id === 'twins' ? 'rnbp'[i % 4] : 'pnbrqk'[i % 6]) as PieceCode
  const c: Side = id === 'twins' && i < 2 ? 'w' : povOf('mix')
  const sq = squareName(rnd(48) + 8)
  const pair =
    i < 2 ? ['a1', i ? 'a8' : 'h1'] : [sq, i % 2 ? sq[0] + (9 - Number(sq[1])) : FILES[7 - FILES.indexOf(sq[0])] + sq[1]]
  const target = id === 'twins' ? pick(pair) : sq
  const pieces: Placed[] = (id === 'twins' ? pair : [sq]).map((s) => ({ sq: s, t, c }))
  for (const kind of shuffle<PieceCode>(['k', 'q', 'r', 'b', 'n', 'p']).slice(0, id === 'meet' ? 2 : 5)) {
    const pos = squareName(rnd(48) + 8)
    if (!pieces.some((p) => p.sq === pos)) pieces.push({ sq: pos, t: kind, c: kind === t ? other(c) : povOf('mix') })
  }
  const letter = LETTER[t]
  return {
    kind: id === 'meet' ? 'name-piece' : 'find-piece',
    pov,
    fen: fenOf(pieces, 'w'),
    square: target,
    answer: id === 'meet' ? letter : target,
    strictCheck: false,
    piece: { color: c, letter, named: id === 'twins' ? (t === 'p' ? '' : letter) + target : letter },
  }
}

function writing(id: string, i: number, side: Side): Exercise {
  if (id === 'pawns') return moveExercise('pawns', side)
  const pawn = id === 'pawn-takes',
    capture = pawn || id === 'captures'
  const t = (
    pawn ? 'p' : id === 'pieces' ? 'n' : id === 'minor' ? 'nb'[i % 2] : id === 'major' ? 'rqk'[i % 3] : pick(OFFICERS)
  ) as PieceCode
  const found = search(
    () => ({ pieces: scatter([...(t === 'k' ? [] : [{ t, c: side }]), ...filler(other(side), capture ? 5 : 1)]) }),
    (moves) => pick(moves.filter((m) => m.piece === t && !!m.captured === capture && !m.promotion && !/[+#]/.test(m.san))),
    side,
  )!
  const m = found.move
  return {
    kind: 'name-move',
    fen: found.fen,
    pov: side,
    mover: side,
    move: shown(m),
    square: m.to,
    answer: m.san,
    strictCheck: false,
  }
}

function course(id: string, count: number, offset = 0, legacyDiscovery = false): Exercise[] {
  const recent: string[] = []
  const opening = () => pick(OPENINGS.filter((l) => l.moves.split(' ').length >= count))
  if (id === 'openings' || id === 'play-openings') {
    const l = opening()
    return line(l.moves, id === 'openings' ? 0 : count, l.name).slice(0, count)
  }
  if (id === 'snares') {
    const l = pick(TRAPS.filter((t) => t.moves.endsWith('#') && t.moves.split(' ').length >= count))
    return line(l.moves, 0, l.name).slice(-count)
  }
  if (id === 'traps') return [...line(TRAPS[0].moves, 4, TRAPS[0].name), ...line(TRAPS[6].moves, 6, TRAPS[6].name)]
  if (id === 'master') {
    const moves = line('e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 Re1 Nd6 Nxe5 Nxe5 Rxe5+', 9).slice(-8)
    return [
      ...course('speed', 3),
      ...course('army', 2),
      ...moves,
      flashExercise('w', 2500),
      flashExercise('b', 2500),
      track(false, 'w'),
      track(true, 'w'),
      track(true, 'b'),
      mindEyeExercise('w', 7),
      mindEyeExercise('b', 9),
    ]
  }
  if (id === 'precision')
    return shuffle(
      ['special', 'which', 'check', 'discovery'].flatMap((part) =>
        course(part, part === 'which' ? 3 : 4, 0, legacyDiscovery).map((q) => ({ ...q, strictCheck: true })),
      ),
    )
  const questions = Array.from({ length: count }, (_, index): Exercise => {
    const i = index + offset
    const side: Side = i % 2 ? 'b' : 'w'
    const sets = ['pieces', 'minor', 'major', 'pawns', 'captures', 'pawn-takes']
    switch (id) {
      case 'white':
      case 'black':
      case 'flip':
      case 'point':
      case 'point-black':
      case 'point-flip':
      case 'speed':
        return squareExercise(
          id.startsWith('point') || (id === 'speed' && i % 4 >= 2) ? 'find-square' : 'name-square',
          id === 'white' || id === 'point' ? 'w' : id.includes('black') ? 'b' : side,
          recent,
        )
      case 'meet':
      case 'spot':
      case 'twins':
        return identify(id, i, side)
      case 'army': {
        const view = i % 4 < 2 ? 'w' : 'b'
        if (i % 4 !== 3) return pieceExercise(i % 2 ? 'find-piece' : 'name-piece', view)
        for (let attempt = 0; attempt < 30; attempt++) {
          const q = pieceExercise('find-piece', i % 8 === 3 ? 'b' : 'w')
          if (q.piece!.named.length > 1) return q
        }
        return identify('twins', i, view)
      }
      case 'perspective':
      case 'both':
        return writing(sets[i % 6], i, id === 'perspective' || i % 12 >= 6 ? 'b' : 'w')
      case 'play':
      case 'play-both':
      case 'play-special':
        return id === 'play-special' && i < 4
          ? specialDrill(i)
          : playExercise((['quiet', 'pawns', 'captures'] as const)[i % 3], id === 'play' ? 'w' : side)
      case 'castle':
        return specialDrill(i % 3)
      case 'en-passant':
        return specialDrill(3)
      case 'special':
        return { ...specialDrill(i % 4), kind: 'name-move', strictCheck: false }
      case 'which':
        return { ...moveExercise('disambig', 'mix'), strictCheck: true }
      case 'discovery':
        // Preserve old shared positions. On b5 or h5 the bishop itself checks e8.
        return discover(i % 2 === 0, pick(legacyDiscovery
          ? ['Bc4', 'Bb5', 'Bd3', 'Bf3', 'Bg4', 'Bh5']
          : ['Bc4', 'Bd3', 'Bf3', 'Bg4', 'Bd1', 'Bf1']))
      case 'check':
        return i % 3 === 0
          ? line(TRAPS[pick([0, 1, 2, 3, 6])].moves).at(-1)!
          : i % 3 === 1
            ? moveExercise('check', 'mix')
            : { ...writing('minor', i, side), strictCheck: true }
      case 'flash':
        return flashExercise(side, 3000)
      case 'follow':
      case 'tracks':
        return track(id === 'tracks', side)
      case 'mind':
        return mindEyeExercise(side, Math.min(9, 4 + i))
      default:
        return writing(id, i, 'w')
    }
  })
  return ['flip', 'point-flip', 'twins', 'mind', 'play-both', 'army'].includes(id) ? questions : shuffle(questions)
}

const prefix = 'course38'
const revisedChecks = 'checks38'
const courseSeed = (seed: string) => seed.startsWith(prefix) || seed.startsWith(revisedChecks)
export const lessonSeed = (id: string) =>
  (id === 'discovery' || id === 'precision' ? revisedChecks : levelById(id) ? prefix : '') + newSeed()
export function lessonLength(id: string, seed?: string) {
  if (seed && !courseSeed(seed) && LEGACY_LEVELS.some((l) => l.id === id))
    return seed.startsWith('duelgame') ? BOSS_LENGTH : LESSON_LENGTH
  const level = levelById(id)
  return level && isBoss(level) ? duels[level.unit - 1][0] : LESSON_LENGTH
}
export function makeLesson(levelId: string, profile?: Profile, unlockedIds?: string[], seed?: string): Exercise[] {
  const count = lessonLength(levelId, seed)
  // Practise independent skills only. Connected lines need their full sequence.
  // Seeded challenges keep the original generator for reproducible scores.
  if (levelId === PRACTICE_ID && !seed) {
    const pool = LEVELS.filter(l => !isBoss(l) && l.unit !== 6 && (!unlockedIds || unlockedIds.includes(l.id)))
    const weights = profile && squareWeakness(profile)
    const recent: string[] = []
    const ids = shuffle(pool.map(l => l.id))
    const sides = pool.some(l => l.id === 'black') ? ['white', 'black'] : ['white']
    const plan = shuffle([...sides, ...ids].slice(0, count))
    return Array.from({ length: count }, (_, i) => {
      const q = course(plan[i] ?? pick(plan), 1, rnd(10))[0]
      if (q.kind !== 'name-square' && q.kind !== 'find-square') return q
      const prompt = squareExercise(q.kind, q.pov, recent, weights)
      recent.push(prompt.square)
      if (recent.length > 6) recent.shift()
      return prompt
    })
  }
  const build = () =>
    levelById(levelId) && (!seed || courseSeed(seed) || !LEGACY_LEVELS.some((l) => l.id === levelId))
      ? course(levelId, count, 0, seed?.startsWith(prefix))
      : buildLesson(levelId, profile, unlockedIds, count)
  return seed === undefined ? build() : seeded(levelId + ':' + seed, build)
}

function buildLesson(levelId: string, profile: Profile | undefined, unlockedIds: string[] | undefined, count: number): Exercise[] {
  const level = LEGACY_LEVELS.find(l=>l.id===levelId)
  let mix: Spec[]
  let weights: number[] | undefined
  if (levelId === PRACTICE_ID || !level) {
    const open = LEVELS.filter(l => !unlockedIds || unlockedIds.includes(l.id))
    mix = open.flatMap(l => l.mix).filter(s => !('set' in s) || (s.set !== 'openings' && s.set !== 'traps'))
    if (!mix.length) mix = [{ kind: 'name-square', pov: 'w' }]
    // squares come up more often in practice: they are what the heatmap measures
    mix = [...mix, { kind: 'name-square', pov: 'mix' }, { kind: 'name-square', pov: 'mix' }]
    if (profile) weights = squareWeakness(profile)
  } else mix = level.mix

  if (mix.some(s => s.kind === 'play-move' && s.set === 'openings')) return playLineSteps(count)
  const lineSet = mix.find(s => s.kind === 'name-move' && (s.set === 'openings' || s.set === 'traps'))
  if (lineSet && lineSet.kind === 'name-move') {
    return lineSteps(lineSet.set === 'openings' ? OPENINGS : TRAPS, count).map(s => {
      const m = shown(s.move)
      return { kind: 'name-move', pov: s.pov, fen: s.fen, square: m.to, move: m, answer: s.move.san, strictCheck: false, label: s.label, mover: s.move.color }
    })
  }

  return shuffle(fromMix(mix, count, weights))
}

/** `count` prompts drawn from a mix: every kind at least once (if there's room), the rest by chance */
function fromMix(mix: Spec[], count: number, weights?: number[]): Exercise[] {
  const out: Exercise[] = []
  const recent: string[] = []
  for (let i = 0; i < count; i++) {
    const spec = mix[i < mix.length ? i : rnd(mix.length)]
    const ex = fromSpec(spec, recent, out[out.length - 1], weights)
    recent.push(ex.square)
    if (recent.length > 6) recent.shift()
    out.push(ex)
  }
  return out
}

function fromSpec(spec: Spec, recent: string[], prev: Exercise | undefined, weights?: number[]): Exercise {
  switch (spec.kind) {
    case 'name-move': return moveExercise(spec.set as Exclude<MoveSet, 'openings' | 'traps'>, spec.pov)
    case 'name-piece':
    case 'find-piece': return pieceExercise(spec.kind, povOf(spec.pov), prev?.piece?.letter.toLowerCase() as PieceCode | undefined)
    case 'play-move': return spec.set === 'openings' ? playLineSteps(1)[0] : playExercise(spec.set, spec.pov)
    case 'flash': return flashExercise(povOf(spec.pov), spec.ms)
    case 'follow': return followExercise(povOf(spec.pov), spec.steps)
    case 'mind-eye': return mindEyeExercise(povOf(spec.pov))
    default: return squareExercise(spec.kind, povOf(spec.pov), recent, weights)
  }
}

/* ------------------------------------------------------------------ modes */

/** The Daily challenge: the same ten prompts for everyone on a given day, a little of everything */
const DAILY_MIX: Spec[] = [
  { kind: 'name-square', pov: 'w' }, { kind: 'name-square', pov: 'b' }, { kind: 'find-square', pov: 'mix' },
  { kind: 'name-piece', pov: 'mix' }, { kind: 'find-piece', pov: 'mix' },
  { kind: 'name-move', set: 'quiet', pov: 'mix' }, { kind: 'name-move', set: 'captures', pov: 'mix' },
  { kind: 'play-move', set: 'quiet', pov: 'mix' }, { kind: 'name-move', set: 'special', pov: 'mix' }, { kind: 'flash', pov: 'mix', ms: 3000 },
]
export function dailyLesson(day: string): Exercise[] {
  return seeded(`daily:${day}`, () => shuffle(fromMix(DAILY_MIX, DAILY_MIX.length)))
}

/** Blitz: quick-fire squares and pieces, as many as fit in a minute */
const BLITZ_MIX: Spec[] = [
  { kind: 'name-square', pov: 'mix' }, { kind: 'name-square', pov: 'mix' }, { kind: 'find-square', pov: 'mix' },
  { kind: 'name-piece', pov: 'mix' }, { kind: 'find-piece', pov: 'mix' },
]
export function blitzRound(seed: string, count = 80): Exercise[] {
  return seeded(`blitz:${seed}`, () => {
    const out: Exercise[] = []
    const recent: string[] = []
    for (let i = 0; i < count; i++) {
      const ex = fromSpec(pick(BLITZ_MIX), recent, out[out.length - 1])
      recent.push(ex.square)
      if (recent.length > 6) recent.shift()
      out.push(ex)
    }
    return out
  })
}

/** A practice lesson made only of the given squares' weakest ones */
export function weakSquaresLesson(profile: Profile): Exercise[] {
  const w = squareWeakness(profile)
  // practice weighting only: nothing here needs to be repeatable
  const recent: string[] = []
  return Array.from({ length: LESSON_LENGTH }, (_, i) => {
    const ex = squareExercise(i % 3 === 2 ? 'find-square' : 'name-square', rand() < 0.5 ? 'w' : 'b', recent, w.map(x => x * x))
    recent.push(ex.square)
    if (recent.length > 6) recent.shift()
    return ex
  })
}

/* ------------------------------------------------------------------ marking */

export interface Verdict {
  ok: boolean
  /** a gentle correction on an accepted answer, e.g. a missing + */
  note?: string
}

const canon = (s: string) =>
  s.trim().replace(/\s+/g, '').replace(/0/g, 'O').replace(/o(?=-|$)/g, 'O').replace(/e\.?p\.?$/i, '').replace(/[!?]+$/, '')

/** Case-insensitive, except that a leading B (bishop) and b (b-pawn) are different moves */
function sameMove(a: string, b: string): boolean {
  if (a === b) return true
  if (a.toLowerCase() !== b.toLowerCase()) return false
  const ba = a[0] === 'B' || a[0] === 'b', bb = b[0] === 'B' || b[0] === 'b'
  if (ba || bb) return a[0] === b[0]
  return true
}

/** The kinds answered by tapping the board */
export const TAP_KINDS: Exercise['kind'][] = ['find-square', 'find-piece', 'flash', 'follow', 'mind-eye']

export function mark(ex: Exercise, input: string): Verdict {
  if (ex.kind === 'name-piece') return { ok: input.trim().toUpperCase() === ex.answer }
  if (TAP_KINDS.includes(ex.kind)) return { ok: input === ex.square }
  // play-move: the typed answer is the from and to squares, e4e5
  if (ex.kind === 'play-move') return { ok: !!ex.move && input === ex.move.from + ex.move.to }
  if (ex.kind !== 'name-move') return { ok: canon(input).toLowerCase() === ex.answer }
  let typed = canon(input)
  const answer = ex.answer
  // castling written without dashes, promotion without "="
  typed = typed.replace(/^OOO$/i, 'O-O-O').replace(/^OO$/i, 'O-O').replace(/^(O-O(?:-O)?)([+#]?)$/i, (_, c, s) => c.toUpperCase() + s)
  typed = typed.replace(/([a-h][18])([QRBNqrn])(?=[+#]?$)/, (_, sq, p) => `${sq}=${p.toUpperCase()}`)
  const bare = (s: string) => s.replace(/[+#]/g, '')
  if (sameMove(typed, answer)) return { ok: true }
  if (!sameMove(bare(typed), bare(answer))) {
    if (/^[a-h]x/.test(answer) && typed.startsWith('x')) return {ok:false,note:'Start with the file the pawn left: '+answer[0]}
    if (answer[0] === 'B' && typed[0] === 'b' && bare(typed).slice(1) === bare(answer).slice(1)) return { ok: false, note: 'Bishops are a capital B: a small b is the b-pawn' }
    if (bare(typed).replace('x', '') === bare(answer).replace('x', '')) return { ok: false, note: 'A capture needs its x' }
    return { ok: false }
  }
  // the move is right, only the check sign differs
  if (ex.strictCheck) return { ok: false, note: answer.endsWith('#') ? 'It’s mate: end with #' : answer.endsWith('+') ? 'It gives check: end with +' : 'The king is safe. Leave off the check sign.' }
  const sign = answer.endsWith('#') ? '#' : answer.endsWith('+') ? '+' : ''
  if (!sign) return { ok: true, note: 'No check here, so no +' }
  return { ok: true, note: sign === '#' ? `It’s mate, written ${answer}` : `It gives check, written ${answer}` }
}

/** What the input can still become, for the auto-submit of square prompts */
export const isSquare = (s: string) => /^[a-h][1-8]$/.test(s)
export { squareIndex }
export type { LevelDef }
