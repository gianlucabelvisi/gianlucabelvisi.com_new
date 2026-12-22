/**
 * Rank & File: practice that remembers. Two records, both in the profile:
 *  - `skills`: right and wrong answers per kind of notation, which Practice leans on;
 *  - `review`: the exact prompts that were missed. Each comes back the next day, then after 3, 7 and 16 days as it
 *    is answered right, and starts again if it isn't.
 */
import { Chess } from 'chess.js'
import { flashExercise, isSquare, makeLesson, mark, moveExercise, pieceExercise, shown, shuffle, type Exercise, type Side } from './exercises'
import { LESSON_LENGTH, PRACTICE_ID, type MoveSet } from './levels'
import { REVIEW_DONE, shiftDay, tidyReview, type Profile, type ReviewItem } from './profile'

export type Skill = 'moves' | 'pawns' | 'takes' | 'pawntakes' | 'which' | 'castle' | 'promote' | 'enpassant' | 'check' | 'pieces' | 'memory'
export const SKILLS: Record<Skill, { name: string; example: string }> = {
  pieces: { name: 'Piece letters', example: 'N' },
  moves: { name: 'Piece moves', example: 'Nf3' },
  pawns: { name: 'Pawn pushes', example: 'e4' },
  takes: { name: 'Piece captures', example: 'Bxe5' },
  pawntakes: { name: 'Pawn captures', example: 'exd5' },
  which: { name: 'Telling twins apart', example: 'Nbd2' },
  castle: { name: 'Castling', example: 'O-O' },
  promote: { name: 'Promotion', example: 'e8=Q' },
  enpassant: { name: 'En passant', example: 'exd6' },
  check: { name: 'Check and mate signs', example: '+ #' },
  memory: { name: 'Blindfold', example: '?' },
}

const bare = (s: string) => s.replace(/[+#]/g, '')

/** What a prompt tests, or null for plain squares (they have their own record, profile.sq) */
export function skillOf(ex: Exercise): Skill | null {
  if (ex.kind === 'name-piece' || ex.kind === 'find-piece') return 'pieces'
  if (ex.kind === 'flash' || ex.kind === 'follow' || ex.kind === 'mind-eye') return 'memory'
  if (!ex.move) return null
  const san = bare(ex.move.san)
  if (san.startsWith('O')) return 'castle'
  if (ex.move.promotion) return 'promote'
  if (/^[a-h]/.test(san)) return !san.includes('x') ? 'pawns' : ex.move.capturedAt !== ex.move.to ? 'enpassant' : 'pawntakes'
  if (san.replace('x', '').length > 3) return 'which'
  return san.includes('x') ? 'takes' : 'moves'
}

/** The move was right and only its + or # was missing or wrong */
const signSlip = (ex: Exercise, typed: string | null) =>
  !!typed && ex.kind === 'name-move' && ex.strictCheck && mark({ ...ex, strictCheck: false }, typed).ok

/* ------------------------------------------------------------------ prompts as text, so they can be asked again */

const KEPT: Exercise['kind'][] = ['name-move', 'play-move', 'name-piece', 'find-piece']

export function reviewId(ex: Exercise): string | null {
  if (!KEPT.includes(ex.kind)) return null
  const what = ex.move ? ex.move.from + ex.move.to + (ex.move.promotion ?? '') : ex.square
  // the move counters at the end of a FEN don't change the question
  const id = [ex.kind, ex.pov, ex.strictCheck ? 's' : '', what, ex.fen.split(' ').slice(0, 4).join(' ')].join('|')
  return id.length <= 140 ? id : null
}

/** Null for a record that no longer makes sense */
export function fromReviewId(id: string): Exercise | null {
  const [kind, pov, strict, what, position] = id.split('|')
  if (!KEPT.includes(kind as Exercise['kind']) || !position || !isSquare(what?.slice(0, 2))) return null
  const base = { kind: kind as Exercise['kind'], pov: (pov === 'b' ? 'b' : 'w') as Side, fen: `${position} 0 1`, strictCheck: strict === 's', again: true }
  try {
    if (kind === 'name-move' || kind === 'play-move') {
      const m = new Chess(base.fen).move({ from: what.slice(0, 2), to: what.slice(2, 4), promotion: what[4] })
      return { ...base, square: m.to, move: shown(m), answer: m.san, mover: m.color }
    }
    const pieces = new Chess(base.fen, { skipValidation: true })
    const p = pieces.get(what as Parameters<typeof pieces.get>[0])
    if (!p) return null
    const letter = p.type.toUpperCase()
    const twins = pieces.board().flat().filter(o => o?.type === p.type && o.color === p.color).length > 1
    return {
      ...base, square: what, answer: kind === 'name-piece' ? letter : what,
      piece: { letter, color: p.color, named: twins ? (p.type === 'p' ? what : letter + what) : letter },
    }
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------ recording answers */

/** Days until a prompt returns after its 1st, 2nd and 3rd right answer in a row */
const GAPS = [3, 7, 16]

export function learnFrom(p: Profile, answers: { ex: Exercise; typed: string | null; ok: boolean }[], day: string, now = Date.now()): Profile {
  const skills = { ...p.skills }
  const count = (k: Skill, ok: boolean) => {
    const s = skills[k] ?? { ok: 0, bad: 0 }
    skills[k] = { ok: s.ok + Number(ok), bad: s.bad + Number(!ok) }
  }
  const review = new Map(p.review.map(r => [r.id, r]))
  for (const { ex, typed, ok } of answers) {
    const slip = !ok && signSlip(ex, typed)
    const skill = skillOf(ex)
    if (skill) count(skill, ok || slip)
    if (ex.kind === 'name-move' && ex.strictCheck && (ok || slip)) count('check', ok)

    const id = reviewId(ex)
    const had = id ? review.get(id) : undefined
    if (!id) continue
    if (!ok) review.set(id, { id, box: 0, due: shiftDay(day, 1), at: now })
    // answering early (the same prompt met by chance) doesn't move it on
    else if (had && had.box < REVIEW_DONE && had.due <= day) review.set(id, { id, box: had.box + 1, due: shiftDay(day, GAPS[had.box] ?? 0), at: now })
  }
  return { ...p, skills, review: tidyReview([...review.values()]) }
}

export const dueReviews = (p: Profile, day: string): ReviewItem[] =>
  p.review.filter(r => r.box < REVIEW_DONE && r.due <= day).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.at - b.at))

/** Skills worth more practice, the shakiest first */
export function weakSkills(p: Profile): Skill[] {
  const need = (k: Skill) => { const s = p.skills[k]; return !s || s.ok + s.bad < 4 ? 0 : (s.bad + 0.5) / (s.ok + s.bad + 2) }
  return (Object.keys(SKILLS) as Skill[]).filter(k => need(k) > 0.15).sort((a, b) => need(b) - need(a))
}

/* ------------------------------------------------------------------ the practice lesson */

const SETS: Partial<Record<Skill, Exclude<MoveSet, 'openings' | 'traps'>>> = {
  moves: 'quiet', pawns: 'pawns', takes: 'captures', pawntakes: 'captures', which: 'disambig', castle: 'special', promote: 'special', enpassant: 'special', check: 'check',
}
function drill(skill: Skill): Exercise {
  if (skill === 'pieces') return pieceExercise(Math.random() < 0.5 ? 'name-piece' : 'find-piece', 'w')
  if (skill === 'memory') return flashExercise('w', 3000)
  let ex = moveExercise(SETS[skill]!, 'mix')
  // captures and special moves each cover several skills: keep going until the right one turns up
  for (let k = 0; k < 20 && skill !== 'check' && skillOf(ex) !== skill; k++) ex = moveExercise(SETS[skill]!, 'mix')
  return ex
}

/** Ten prompts: up to five that are due again, a few from your weakest skills, and the usual mix of what's unlocked */
export function practiceLesson(p: Profile, unlockedIds: string[], day: string): Exercise[] {
  const again = dueReviews(p, day).map(r => fromReviewId(r.id)).filter((e): e is Exercise => !!e).slice(0, 5)
  const weak = weakSkills(p).slice(0, 3)
  const drills = weak.length ? Array.from({ length: Math.min(3, LESSON_LENGTH - again.length) }, (_, i) => drill(weak[i % weak.length])) : []
  const usual = makeLesson(PRACTICE_ID, p, unlockedIds).slice(0, LESSON_LENGTH - again.length - drills.length)
  return shuffle([...again, ...drills, ...usual])
}
