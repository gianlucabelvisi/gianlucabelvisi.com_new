/**
 * Rank & File: makes the prompts of a lesson and marks the answers.
 * Positions come from chess.js, so every move shown is legal and every expected answer is the move's
 * official notation (SAN), with the right disambiguation, check and mate signs.
 */
import { Chess, type Move } from 'chess.js'
import { LESSON_LENGTH, LEVELS, levelById, PRACTICE_ID, type LevelDef, type MoveSet, type Pov, type Spec } from './levels'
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
  /** the piece a name-piece / find-piece prompt is about; `named` is how the prompt calls it (N, or Nf3 when there are two) */
  piece?: { letter: string; color: Side; named: string }
}

const FILES = 'abcdefgh'
const rnd = (n: number) => Math.floor(Math.random() * n)
const pick = <T,>(a: readonly T[]): T => a[rnd(a.length)] // undefined for an empty list: callers treat that as "try again"
const shuffle = <T,>(a: T[]): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
const povOf = (p: Pov): Side => (p === 'mix' ? (Math.random() < 0.5 ? 'w' : 'b') : p)
const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'

/* ------------------------------------------------------------------ squares */

/** Next square to ask about: avoids the last few, and in practice mode prefers the ones you get wrong or slow */
function nextSquare(recent: string[], weights?: number[]): string {
  for (let tries = 0; tries < 50; tries++) {
    let i: number
    if (weights) {
      const total = weights.reduce((a, b) => a + b, 0)
      let r = Math.random() * total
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

function shown(m: Move): MoveShown {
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
          return doubles.length && Math.random() < 0.35 ? pick(doubles) : p.length ? pick(p) : undefined
        },
        mover,
      )
    case 'captures':
      return search(
        () => ({ pieces: scatter([...filler(mover, 2 + rnd(2)), { t: pick(OFFICERS), c: mover }, ...filler(them, 3 + rnd(3))]) }),
        moves => {
          const caps = moves.filter(m => m.captured && !m.promotion && !m.isEnPassant() && !sanHasDisambiguation(m.san))
          const pawnCaps = caps.filter(m => m.piece === 'p')
          return pawnCaps.length && Math.random() < 0.35 ? pick(pawnCaps) : caps.length ? pick(caps) : undefined
        },
        mover,
      )
    case 'check':
      return search(
        () => ({ pieces: scatter([{ t: pick(OFFICERS), c: mover }, { t: pick(OFFICERS), c: mover }, ...filler(mover, 1 + rnd(2)), ...filler(them, 2 + rnd(3))]) }),
        moves => {
          const checks = moves.filter(m => /[+#]$/.test(m.san) && !m.promotion)
          const mates = checks.filter(m => m.san.endsWith('#'))
          return mates.length && Math.random() < 0.5 ? pick(mates) : checks.length ? pick(checks) : undefined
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
        const side = FILES[FILES.indexOf(f) + (Math.random() < 0.5 ? 1 : -1)]
        if (side && Math.random() < 0.4) fixed.push({ sq: side + (mover === 'w' ? '8' : '1'), t: pick<PieceCode>(['r', 'n', 'b']), c: them })
        return { pieces: scatter(extra, fixed) }
      },
      moves => {
        const promos = moves.filter(m => m.promotion)
        if (!promos.length) return undefined
        const want = Math.random() < 0.65 ? 'q' : pick(['n', 'r', 'b'])
        const caps = promos.filter(m => m.captured && m.promotion === want)
        return caps.length && Math.random() < 0.6 ? pick(caps) : promos.find(m => m.promotion === want)
      },
      mover,
    )
  }
  // en passant: an enemy pawn has just made a double step past ours
  return search(
    () => {
      const f = pick([...FILES])
      const adj = FILES[FILES.indexOf(f) + (Math.random() < 0.5 ? 1 : -1)]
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
    const pov: Side = Math.random() < 0.5 ? 'w' : 'b'
    const g = new Chess()
    const sans = line.moves.split(' ')
    // long openings may start a few moves in, so later moves get practice too
    const skip = sans.length > count && Math.random() < 0.5 ? rnd(Math.min(6, sans.length - count)) : 0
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
      if (Math.random() < 0.5) extra.push({ t: 'r', c })
      if (Math.random() < 0.5) extra.push({ t: 'n', c })
      if (Math.random() < 0.35) extra.push({ t: 'b', c })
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

function pieceExercise(kind: 'name-piece' | 'find-piece', pov: Side, last?: PieceCode): Exercise {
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

/* ------------------------------------------------------------------ lessons */

function squareExercise(kind: 'name-square' | 'find-square', pov: Side, recent: string[], weights?: number[]): Exercise {
  const square = nextSquare(recent, weights)
  return { kind, pov, fen: EMPTY_FEN, square, answer: square, strictCheck: false }
}

function moveExercise(set: Exclude<MoveSet, 'openings' | 'traps'>, pov: Pov): Exercise {
  const side = povOf(pov)
  // in single-side levels you watch your own pieces move; mixed levels also show the opponent's moves
  const mover: Side = pov === 'mix' ? (Math.random() < 0.5 ? 'w' : 'b') : side
  const found = moveFor(set, mover) ?? moveFor('quiet', mover)!
  const m = shown(found.move)
  return { kind: 'name-move', pov: side, fen: found.fen, square: m.to, move: m, answer: found.move.san, strictCheck: set === 'check', mover }
}

/** The prompts of one lesson. `profile` steers practice towards weak squares. */
export function makeLesson(levelId: string, profile?: Profile, unlockedIds?: string[]): Exercise[] {
  const level = levelById(levelId)
  let mix: Spec[]
  let weights: number[] | undefined
  if (levelId === PRACTICE_ID || !level) {
    const open = LEVELS.filter(l => !unlockedIds || unlockedIds.includes(l.id))
    mix = open.flatMap(l => l.mix).filter(s => !('set' in s) || (s.set !== 'openings' && s.set !== 'traps'))
    // squares come up more often in practice: they are what the heatmap measures
    mix = [...mix, { kind: 'name-square', pov: 'mix' }, { kind: 'name-square', pov: 'mix' }]
    if (profile) weights = squareWeakness(profile)
  } else mix = level.mix

  const lineSet = mix.find(s => s.kind === 'name-move' && (s.set === 'openings' || s.set === 'traps'))
  if (lineSet && lineSet.kind === 'name-move') {
    return lineSteps(lineSet.set === 'openings' ? OPENINGS : TRAPS, LESSON_LENGTH).map(s => {
      const m = shown(s.move)
      return { kind: 'name-move', pov: s.pov, fen: s.fen, square: m.to, move: m, answer: s.move.san, strictCheck: false, label: s.label, mover: s.move.color }
    })
  }

  const out: Exercise[] = []
  const recent: string[] = []
  for (let i = 0; i < LESSON_LENGTH; i++) {
    // every kind in the mix shows up at least once, the rest is chance
    const spec = mix[i < mix.length ? i : rnd(mix.length)]
    let ex: Exercise
    if (spec.kind === 'name-move') ex = moveExercise(spec.set as Exclude<MoveSet, 'openings' | 'traps'>, spec.pov)
    else if (spec.kind === 'name-piece' || spec.kind === 'find-piece') {
      const prev = out[out.length - 1]?.piece?.letter.toLowerCase() as PieceCode | undefined
      ex = pieceExercise(spec.kind, povOf(spec.pov), prev)
    } else ex = squareExercise(spec.kind, povOf(spec.pov), recent, weights)
    recent.push(ex.square)
    if (recent.length > 6) recent.shift()
    out.push(ex)
  }
  return shuffle(out)
}

/** A practice lesson made only of the given squares' weakest ones */
export function weakSquaresLesson(profile: Profile): Exercise[] {
  const w = squareWeakness(profile)
  const recent: string[] = []
  return Array.from({ length: LESSON_LENGTH }, (_, i) => {
    const ex = squareExercise(i % 3 === 2 ? 'find-square' : 'name-square', Math.random() < 0.5 ? 'w' : 'b', recent, w.map(x => x * x))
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

export function mark(ex: Exercise, input: string): Verdict {
  if (ex.kind === 'name-piece') return { ok: input.trim().toUpperCase() === ex.answer }
  if (ex.kind !== 'name-move') return { ok: canon(input).toLowerCase() === ex.answer }
  let typed = canon(input)
  const answer = ex.answer
  // castling written without dashes, promotion without "="
  typed = typed.replace(/^OOO$/i, 'O-O-O').replace(/^OO$/i, 'O-O').replace(/^(O-O(?:-O)?)([+#]?)$/i, (_, c, s) => c.toUpperCase() + s)
  typed = typed.replace(/([a-h][18])([QRBNqrn])(?=[+#]?$)/, (_, sq, p) => `${sq}=${p.toUpperCase()}`)
  const bare = (s: string) => s.replace(/[+#]/g, '')
  if (sameMove(typed, answer)) return { ok: true }
  if (!sameMove(bare(typed), bare(answer))) {
    if (answer[0] === 'B' && typed[0] === 'b' && bare(typed).slice(1) === bare(answer).slice(1)) return { ok: false, note: 'Bishops are a capital B: a small b is the b-pawn' }
    if (bare(typed).replace('x', '') === bare(answer).replace('x', '')) return { ok: false, note: 'A capture needs its x' }
    return { ok: false }
  }
  // the move is right, only the check sign differs
  if (ex.strictCheck) return { ok: false, note: answer.endsWith('#') ? 'It’s mate: end with #' : 'It gives check: end with +' }
  const sign = answer.endsWith('#') ? '#' : answer.endsWith('+') ? '+' : ''
  if (!sign) return { ok: true, note: 'No check here, so no +' }
  return { ok: true, note: sign === '#' ? `It’s mate, written ${answer}` : `It gives check, written ${answer}` }
}

/** What the input can still become, for the auto-submit of square prompts */
export const isSquare = (s: string) => /^[a-h][1-8]$/.test(s)
export { squareIndex }
export type { LevelDef }
