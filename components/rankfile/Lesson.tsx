import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Board3D } from '../../lib/rankfile/board3d'
import { isSquare, walkthrough, mark, TAP_KINDS, type Exercise } from '../../lib/rankfile/exercises'
import { LIVES, SECONDS } from '../../lib/rankfile/levels'
import { sfx } from '../../lib/rankfile/audio'
import { buzz } from '../../lib/rankfile/haptics'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { DEFAULT_AVATAR } from './Avatar'
import Figurine from './Figurine'
import type { Boss } from './bosses'
import BoardView from './BoardView'
import Keypad from './Keypad'
import Icon, { pieceIcon } from './Icons'
import { sceneStyle } from './sceneStyle'
import styles from './RankFile.module.css'

export interface Answer {
  ex: Exercise
  typed: string | null
  ok: boolean
  ms: number
  xp: number
  /** points for the scored modes: 100 for a right answer plus up to 100 for speed */
  pts: number
  note?: string
}

/** How a game is played: a path lesson (hearts), a scored round (every prompt, for the Daily and challenges), or Blitz (a minute) */
export type LessonMode = 'lesson' | 'scored' | 'blitz'

export interface LessonOutcome {
  expired?: boolean
  mode: LessonMode
  passed: boolean
  answers: Answer[]
  xp: number
  stars: number
  bonus: number
  /** the average (ms) a flawless lesson had to beat for the third star */
  fast: number
  /** sum of points, for leaderboards */
  score: number
  /** longest run of right answers */
  maxCombo: number
  /** quickest right answer (ms), 0 if none */
  quickest: number
}

type Phase = 'setup' | 'watch' | 'answer' | 'feedback'

export const PIECE_NAMES: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' }

/** XP for one right answer: 10, plus up to 5 for speed (both scaled by the prestige multiplier) */
const answerXp = (ms: number, limit: number, mult: number) => Math.round((10 + Math.ceil((Math.max(0, limit - ms) / limit) * 5)) * mult)
/** Points for one right answer: 100, plus up to 100 for the time left */
const answerPts = (ms: number, limit: number) => 100 + Math.round((Math.max(0, limit - ms) / limit) * 100)
const BLITZ_MS = 60_000

/**
 * One game: LESSON_LENGTH prompts with three hearts (lesson), every prompt with no hearts (scored),
 * or as many as fit in a minute (blitz). The board is driven imperatively (Board3D); the rest is React state.
 */
export default function Lesson({ courseId, boss, pieces3D, askPieceStyle, onPieceStyle, avatar, world, title, exercises, fast, color, seconds = SECONDS, xpMult = 1, mode = 'lesson', relaxed = false, badge, onDone, onQuit }: {
  pieces3D: boolean
  askPieceStyle: boolean
  onPieceStyle: (pieces3D: boolean) => void
  avatar: AvatarSpec | null
  world: number
  title: string
  exercises: Exercise[]
  /** average ms under which a flawless lesson earns three stars */
  fast: number
  /** seconds per prompt (shorter after each prestige) */
  seconds?: number
  xpMult?: number
  color: string
  mode?: LessonMode
  /** no clock and no hearts on show: a visitor's first squares */
  relaxed?: boolean
  /** a label in the top bar, e.g. "Daily #12" */
  courseId?: string
  boss?: Boss
  badge?: string
  onDone: (o: LessonOutcome) => void
  onQuit: () => void
}) {
  const LIMIT = seconds * 1000
  const blitz = mode === 'blitz'
  const board = useRef<Board3D | null>(null)
  const [rounds, setRounds] = useState<boolean[]>([])
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>('setup')
  const [input, setInput] = useState('')
  const [lives, setLives] = useState(LIVES)
  const duel = !!boss
  const budget = boss ? boss.seconds * 1000 : LIMIT
  const bank = useRef(budget)
  const [left, setLeft] = useState(budget)
  const [step, setStep] = useState(0)
  const [guides] = useState(() => walkthrough(courseId ?? ''))
  const [guideIndex, setGuideIndex] = useState(0)
  const guide = guides[guideIndex] as Exercise | undefined
  const [ready, setReady] = useState(false)
  const [combo, setCombo] = useState(0)
  const [feedback, setFeedback] = useState<Answer | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [memorise, setMemorise] = useState(0)
  const [score, setScore] = useState(0)
  const [blitzLeft, setBlitzLeft] = useState(BLITZ_MS)
  const started = useRef(0)
  const blitzStart = useRef(0)
  const lastTick = useRef(99)
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [boardReady, setBoardReady] = useState(false)

  const ex = exercises[i] as Exercise | undefined
  const hasPieces = !!ex && /[prnbqk]/i.test(ex.fen.split(' ')[0])
  const choosing = askPieceStyle && hasPieces
  const [preview3D, setPreview3D] = useState(pieces3D)
  const tapMode = !!ex && (TAP_KINDS.includes(ex.kind) || ex.kind === 'play-move')

  /* ---------------- show a prompt: set up the board (and play the move); resolves when the clock should start */
  const stage = useCallback(async (e: Exercise, alive: () => boolean, onWatch: () => void) => {
    const b = board.current
    lastTick.current = 99
    if (!b) return
    const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
    b.clearMarks()
    b.glow(null)
    b.lift(null)
    b.setPickable(false)
    const turning = b.setPov(e.pov)
    b.setPosition(e.lead?.fen ?? e.fen)
    b.setView(e.kind === 'find-square' ? 'pick' : e.kind === 'name-square' ? 'play' : 'pieces')
    if (turning) {
      await wait(720)
      if (!alive()) return
    }
    if (e.lead?.move) {
      await wait(600)
      if (!alive()) return
      sfx(e.lead.move.capturedAt ? 'capture' : 'move')
      await b.playMove(e.lead.move)
      if (!alive()) return
      b.mark(e.lead.move.from,'from')
      b.mark(e.lead.move.to,'to')
      await wait(500)
      if (!alive()) return
      if (e.kind === 'name-move') b.clearMarks()
    }
    if (e.recall && e.steps) {
      onWatch()
      await wait(1200)
      for (let k=1;k<=e.steps.length;k++) {
        if (!alive()) return
        setStep(k)
        await wait(1200)
      }
      if (!alive()) return
      await b.vanish()
      if (alive()) b.setPickable(true)
      return
    }
    if (e.kind === 'name-move' && e.move) {
      // a beat to look at the position, the moving piece's square lit, then an unhurried move
      await wait(blitz ? 300 : 650)
      if (!alive()) return
      onWatch()
      b.mark(e.move.from, 'from')
      await wait(blitz ? 250 : 550)
      if (!alive()) return
      sfx(e.move.capturedAt ? 'capture' : 'move')
      await b.playMove(e.move)
      b.mark(e.move.to, 'to')
      return
    }
    if (e.kind === 'flash') {
      // look, then the pieces vanish
      await wait(250)
      if (!alive()) return
      onWatch()
      const until = performance.now() + (e.flashMs ?? 3000)
      await new Promise<void>(res => {
        const tick = () => {
          if (!alive()) return res()
          const l = until - performance.now()
          setMemorise(Math.max(0, l))
          if (l <= 0) res(); else requestAnimationFrame(tick)
        }
        tick()
      })
      if (!alive()) return
      sfx('vanish')
      await b.vanish()
      b.setPickable(true)
      return
    }
    await wait(TAP_KINDS.includes(e.kind) || e.kind === 'play-move' ? (blitz ? 200 : 450) : (blitz ? 120 : 250))
    if (!alive()) return
    if (e.kind === 'name-square' || e.kind === 'name-piece') b.glow(e.square)
    if (TAP_KINDS.includes(e.kind) || e.kind === 'play-move') b.setPickable(true)
  }, [blitz])

  useEffect(() => {
    if (!boardReady || !ex) return
    if (choosing) {
      // Don't reveal a timed memory puzzle while the player is comparing styles.
      board.current?.setView('pieces')
      board.current?.setPickable(false)
      board.current?.setPosition('r3k2r/pp2qppp/2nb4/8/8/2NB4/PP2QPPP/R3K2R w - - 0 1')
      return
    }
    let live = true
    const prompt: Exercise = guide ? {...guide,kind:'name-move'} : ex
    const show = async () => {
      await Promise.resolve()
      if (!live) return
      await stage(prompt, () => live, () => setPhase('watch'))
      if (guide) { if (live) setReady(true); return }
      if (!live) return
      started.current = performance.now()
      if (blitz && !blitzStart.current) blitzStart.current = performance.now()
      setPhase('answer')
    }
    void show()
    return () => { live = false }
  }, [i, boardReady, ex, stage, blitz, choosing, guide])

  /* ---------------- the clocks */
  const submitRef = useRef<(typed: string | null) => void>(() => {})
  const finishRef = useRef<() => void>(() => {})
  useEffect(() => {
    if (phase !== 'answer') return
    let raf = 0
    const tick = () => {
      const l = Math.max(0, bank.current - (performance.now() - started.current))
      setLeft(l)
      const s = Math.ceil(l / 1000)
      if (!blitz && s <= 3 && s < lastTick.current && l > 0) { lastTick.current = s; sfx('tick') }
      if (l <= 0) { submitRef.current(null); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, blitz])

  // Blitz: one minute for everything, ticking down through prompts and feedback alike
  const blitzTick = useRef(99)
  useEffect(() => {
    if (!blitz) return
    let raf = 0
    const tick = () => {
      if (blitzStart.current) {
        const l = Math.max(0, BLITZ_MS - (performance.now() - blitzStart.current))
        setBlitzLeft(l)
        const s = Math.ceil(l / 1000)
        if (s <= 5 && s < blitzTick.current && l > 0) { blitzTick.current = s; sfx('tick') }
        if (l <= 0) { finishRef.current(); return }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [blitz])

  /* ---------------- answering */
  // the running tally, also kept in refs so timers read current values
  const livesRef = useRef(LIVES)
  const answersRef = useRef<Answer[]>([])
  const comboRef = useRef(0)
  const maxComboRef = useRef(0)
  const done = useRef(false)

  const finish = useCallback(() => {
    if (done.current) return
    done.current = true
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    const all = answersRef.current
    const livesLeft = livesRef.current
    const expired = duel && bank.current <= 0
    const passed = mode !== 'lesson' || (livesLeft > 0 && !expired)
    const mistakes = all.filter(a => !a.ok).length
    const avg = all.reduce((s, a) => s + a.ms, 0) / Math.max(1, all.length)
    const stars = mode !== 'lesson' || !passed ? 0 : mistakes === 0 && avg <= fast ? 3 : mistakes <= 1 ? 2 : 1
    const right = all.filter(a => a.ok)
    const bonus = mode === 'lesson'
      ? (passed ? Math.round((10 + (mistakes === 0 ? 10 : 0)) * xpMult) : 0)
      : mode === 'scored' ? Math.round(20 * xpMult) : 0
    // Blitz pays a flat 4 XP a right answer: fast prompts shouldn't out-earn the course
    const xp = mode === 'blitz' ? Math.round((right.length * 4 + 10) * xpMult) : all.reduce((s, a) => s + a.xp, 0) + bonus
    const score = all.reduce((s, a) => s + a.pts, 0)
    const quickest = right.length ? Math.round(Math.min(...right.map(a => a.ms))) : 0
    sfx(passed && (mode !== 'lesson' || stars > 0) ? 'win' : 'lose')
    buzz(passed ? 'win' : 'bad')
    onDone({ expired, mode, passed, answers: all, xp, stars, bonus, fast, score, maxCombo: maxComboRef.current, quickest })
  }, [duel, fast, mode, onDone, xpMult])
  useEffect(() => { finishRef.current = finish }, [finish])

  const next = useCallback(() => {
    if (advanceTimer.current) { clearTimeout(advanceTimer.current); advanceTimer.current = null }
    if (done.current) return
    const outOfLives = mode === 'lesson' && livesRef.current <= 0
    if (bank.current <= 0 || outOfLives || i + 1 >= exercises.length) { finish(); return }
    setInput('')
    setFeedback(null)
    setSelected(null)
    setLeft(bank.current)
    setStep(0)
    setPhase('setup')
    setI(i + 1)
  }, [exercises.length, finish, i, mode])

  const submit = useCallback((typed: string | null) => {
    if (!ex || phase !== 'answer' || done.current) return
    if (answersRef.current.length > i) return
    const ms = Math.min(bank.current, performance.now() - started.current)
    if (boss) {
      bank.current -= ms
      setLeft(bank.current)
      if (bank.current <= 0) typed = null
    }
    const b = board.current
    let ok = false
    let note: string | undefined
    if (typed !== null) { const v = mark(ex, typed); ok = v.ok; note = v.note }
    const a: Answer = { ex, typed, ok, ms, xp: ok ? answerXp(ms, LIMIT, xpMult) : 0, pts: ok ? answerPts(ms, LIMIT) : 0, note }
    setPhase('feedback')
    setFeedback(a)
    if (boss) setRounds(answers => [...answers, ok])
    setSelected(null)
    answersRef.current = [...answersRef.current, a]
    setScore(s => s + a.pts)
    b?.setPickable(false)
    b?.lift(null)
    if (ok) {
      comboRef.current += 1
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current)
      const c = comboRef.current
      setCombo(c)
      sfx('ok', c)
      buzz('ok')
      if (c > 0 && c % 5 === 0) setTimeout(() => sfx('combo'), 160)
      if (ex.kind === 'play-move' && ex.move) {
        b?.unmark(ex.move.from)
        sfx(ex.move.capturedAt ? 'capture' : 'move')
        void b?.playMove(ex.move, 520).then(() => b?.burst(ex.square))
      } else b?.burst(ex.square)
      if (ex.kind === 'follow' && ex.path) ex.path.filter(s=>s!==ex.square).forEach(sq => b?.mark(sq, 'trail'))
      b?.glow(null)
      b?.mark(ex.square, 'ok')
      advanceTimer.current = setTimeout(next, blitz ? 380 : ex.story ? 5200 : note ? 1900 : 1500)
    } else {
      comboRef.current = 0
      setCombo(0)
      sfx('bad')
      buzz('bad')
      b?.glow(null)
      if (ex.kind === 'flash') b?.setPosition(ex.fen)
      if (ex.kind === 'follow' && ex.path) ex.path.filter(s=>s!==ex.square).forEach(sq => b?.mark(sq, 'trail'))
      if (ex.kind === 'play-move' && ex.move) {
        // show the right move being made
        b?.clearMarks()
        b?.mark(ex.move.from, 'hint')
        const mv = ex.move
        if (typed && typed.slice(2) !== mv.to) b?.mark(typed.slice(2), 'bad')
        setTimeout(() => { sfx('move'); void b?.playMove(mv, 700).then(() => b?.mark(mv.to, 'hint')) }, 350)
      } else {
        if (typed && (TAP_KINDS.includes(ex.kind) || ex.kind === 'name-square') && isSquare(typed)) {
          b?.mark(typed, 'bad')
        }
        b?.mark(ex.square, 'hint')
      }
      if (mode === 'lesson') { livesRef.current -= 1; setLives(livesRef.current) }
      advanceTimer.current = setTimeout(next, blitz ? 1200 : ex.story ? 6500 : 2800)
    }
  }, [boss, blitz, ex, mode, next, phase, LIMIT, xpMult, i])
  useEffect(() => { submitRef.current = submit }, [submit])
  useEffect(() => () => { if (advanceTimer.current) clearTimeout(advanceTimer.current) }, [])

  /* ---------------- tapping the board */
  const onPick = useCallback((sq: string) => {
    if (!ex || phase !== 'answer') return
    const b = board.current
    if (ex.kind !== 'play-move') { if (TAP_KINDS.includes(ex.kind)) { sfx('tap'); buzz('tap'); submit(sq) } return }
    // play-move: first tap picks one of your pieces up, the second puts it down
    const mine = b?.pieceAt(sq)?.color === ex.mover
    if (!selected) {
      if (!mine) { sfx('tap'); return }
      sfx('select'); buzz('tap')
      setSelected(sq)
      b?.lift(sq)
      b?.mark(sq, 'select')
      return
    }
    if (sq === selected) { b?.lift(null); b?.unmark(sq); setSelected(null); return }
    if (mine) {
      sfx('select')
      b?.unmark(selected)
      b?.lift(sq)
      b?.mark(sq, 'select')
      setSelected(sq)
      return
    }
    submit(selected + sq)
  }, [ex, phase, selected, submit])

  /* ---------------- typing */
  // Reserve space for the largest keypad in this round so feedback and mixed prompts never shift the board.
  const layout = useMemo(() => {
    if (exercises.some(q => q.kind === 'name-move')) return 'move'
    if (exercises.some(q => q.kind === 'name-square' || q.kind === 'name-piece')) return 'keys'
    return 'tap'
  }, [exercises])
  const squareMode = ex?.kind === 'name-square'
  const pieceMode = ex?.kind === 'name-piece'
  const press = useCallback((key: string) => {
    if (phase === 'feedback') { if (key === 'Enter') next(); return }
    if (phase !== 'answer' || !ex || tapMode) return
    if (pieceMode) {
      const k = key.toUpperCase()
      if (!/^[KQRBNP]$/.test(k)) return
      sfx('tap')
      setInput(k)
      submit(k)
      return
    }
    if (key === 'Enter') { if (input) submit(input); return }
    if (key === 'Backspace') { setInput(s => s.slice(0, -1)); return }
    sfx('tap')
    if (squareMode) {
      const k = key.toLowerCase()
      let s = input
      if (/^[a-h]$/.test(k)) s = k
      else if (/^[1-8]$/.test(k) && s.length === 1) s = s + k
      else return
      setInput(s)
      if (isSquare(s)) submit(s)
      return
    }
    if (key === 'O-O' || key === 'O-O-O') { setInput(key); return }
    if (input.length >= 8) return
    setInput(s => s + key)
  }, [ex, input, next, phase, pieceMode, squareMode, submit, tapMode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || confirmQuit) return
      if (e.key === 'Escape') { setConfirmQuit(true); return }
      if (guide || choosing || (e.key === 'Enter' && e.target instanceof Element && e.target.closest('.' + styles.eraseSquare)) || (e.key === 'Enter' && e.target instanceof Element && e.target.closest('[data-piece-style]'))) return
      let k = e.key
      if (k === 'Enter' || k === 'Backspace') { e.preventDefault(); press(k); return }
      if (k.length !== 1) return
      if (!squareMode && !pieceMode) {
        // piece letters may be typed in lower case, except b (that's a file): Shift+B for a bishop
        if (/^[kqrn]$/.test(k) && !input) k = k.toUpperCase()
        else if (k === 'o' || k === '0') k = 'O'
        else if (k === 'X') k = 'x'
        if (!/^[a-hKQRBNx1-8=+#O-]$/.test(k)) return
      }
      e.preventDefault()
      press(k)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [guide, choosing, confirmQuit, input, pieceMode, press, squareMode])

  const replay = async () => {
    const b = board.current
    if (!b || !ex?.move || phase !== 'answer') return
    b.clearMarks()
    b.setPosition(ex.fen)
    await b.playMove(ex.move)
    b.mark(ex.move.from, 'from')
    b.mark(ex.move.to, 'to')
  }

  /* ---------------- view */
  const progress = blitz ? blitzLeft / BLITZ_MS : (i + (phase === 'feedback' ? 1 : 0)) / exercises.length
  const secs = Math.ceil(left / 1000)
  const reaction = !feedback ? undefined : feedback.ok ? 'cheer' : 'slump'
  const rival = useMemo(() => !boss || !feedback ? boss?.avatar : feedback.ok
    ? {...boss.avatar,e:4,w:4,m:7} : {...boss.avatar,e:2,w:2,m:6}, [boss,feedback])
  const player = useMemo(() => {
    const base = avatar ?? DEFAULT_AVATAR
    if (reaction === 'cheer') return { ...base, e: 2, w: 2, m: 6 }
    if (reaction === 'slump') return { ...base, e: 4, w: 4, m: 7 }
    return base
  }, [avatar, reaction])
  const who = ex?.mover === 'b' ? 'Black' : 'White'
  const pieceChip = (letter: string, color: 'w' | 'b') => (
    <span className={`${styles.pieceChip} ${color === 'b' ? styles.pieceChipDark : ''}`}><Icon name={pieceIcon(letter)} /></span>
  )

  return (
    <div className={styles.lesson} style={{ ['--unit' as string]: color, ...sceneStyle(world) }}>
      <div className={styles.lessonTop}>
        <button className={styles.iconBtn} aria-label="Quit" onClick={() => setConfirmQuit(true)}><Icon name="close" /></button>
        {hasPieces && !choosing && <button className={styles.pieceSwitch} data-piece-style=""
          aria-label={`Switch to ${pieces3D ? '2D' : '3D'} pieces`}
          onClick={event => {
            onPieceStyle(!pieces3D)
            if (event.detail) event.currentTarget.blur()
          }}>
          <Icon name="flip" /> {pieces3D ? '2D' : '3D'}
        </button>}
        {boss ? <div className={styles.duel}>
          <div className={styles.opponent} data-hit={feedback?.ok}><Figurine spec={rival ?? boss.avatar} reaction={!feedback ? undefined : feedback.ok ? 'slump' : 'cheer'} /></div>
          <div>
            <b><Icon name="crown" /> {boss.name}{courseId==='master' && <small> · {i<5?'Board':i<13?'Game':'Memory'}</small>}</b>
            <div className={styles.seals} role="progressbar" aria-label="Duel rounds" aria-valuenow={rounds.length} aria-valuemax={exercises.length}>
              {exercises.map((_, k) => <span key={k} data-won={rounds[k]} />)}
            </div>
          </div>
        </div> : <div className={`${styles.progress} ${blitz ? styles.progressBlitz : ''}`} role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={title}
          data-low={blitz && blitzLeft < 10_000 ? '1' : undefined}>
          <div style={{ width: `${progress * 100}%` }} />
        </div>}
        {relaxed ? null : mode === 'lesson' ? (
          <div className={styles.hearts} aria-label={`${lives} hearts left`}>
            {Array.from({ length: LIVES }, (_, k) => <Icon key={k} name="heart" className={k < lives ? styles.heart : styles.heartGone} />)}
          </div>
        ) : (
          <div className={styles.scoreChip} aria-label={`${score} points`}>
            {blitz && <span className={styles.blitzClock} role="timer" data-low={blitzLeft <= 10000 || undefined}><Icon name="timer" /> {Math.ceil(blitzLeft / 1000)}</span>}
            <b key={score}>{score.toLocaleString('en-GB')}</b><small>pts</small>
          </div>
        )}
      </div>

      <div className={styles.lessonBody} data-layout={layout}>
        <div className={styles.stage} data-outcome={feedback ? (feedback.ok ? "right" : "wrong") : undefined}>
          <BoardView pieces3D={choosing ? preview3D : pieces3D} onReady={b => { board.current = b; setBoardReady(true) }} onPick={onPick} />
          {badge && <div className={styles.stageBadge}>{badge}</div>}
          {combo >= 3 && <div className={styles.combo} key={combo}><Icon name="flame" /> {combo} in a row</div>}
          {ex?.kind === 'flash' && phase === 'watch' && (
            <div className={styles.memorise}>
              <span>Memorise!</span>
              <div><div style={{ transform: `scaleX(${memorise / (ex.flashMs ?? 3000)})` }} /></div>
            </div>
          )}
        </div>

        {choosing ? (
          <section className={`${styles.panel} ${styles.pieceChoice}`} aria-labelledby="piece-choice">
            <h2 id="piece-choice">Which pieces do you prefer?</h2>
            <div className={styles.pieceChoices} role="group" aria-label="Preview pieces">
              {[true, false].map(style => (
                <button key={String(style)} aria-pressed={preview3D === style} onClick={() => setPreview3D(style)}>
                  <Icon name={style ? 'knight' : 'rook'} />
                  {style ? '3D · Carved' : '2D · Flat'}
                </button>
              ))}
            </div>
            <p className={styles.dim}>Try both on the board. You can switch anytime during play.</p>
            <button className={styles.btn} onClick={() => onPieceStyle(preview3D)}>Play with {preview3D ? '3D' : '2D'} pieces</button>
          </section>
        ) : guide ? <section className={styles.panel}>
          <p className={styles.kicker}>Walkthrough · {guideIndex+1} of {guides.length} · Untimed</p>
          <h2>{guide.answer}</h2>
          <p>{courseId==='discovery' ? guideIndex ? 'The pawn on e5 blocks the rook. No check.' : 'The bishop clears the e-file. The rook checks the king.'
            : guide.lead ? 'Capture on the empty square the pawn just crossed.'
            : guide.move?.rook ? 'The king moves two squares. The rook crosses over automatically.'
            : 'The pawn reaches the last rank and becomes a queen.'}</p>
          <button className={styles.btn} disabled={!ready} onClick={()=>{setReady(false); setPhase('setup'); setGuideIndex(n=>n+1)}}>{guideIndex+1===guides.length?'Start practice':'Next example'}</button>
        </section> : <div className={styles.panel}>
          <div className={styles.prompt}>
            <div className={styles.panelTop}>
              {ex && <span className={styles.viewpoint} data-side={ex.pov}>
                <Icon name={ex.pov === 'w' ? 'king' : 'kingDark'} /> {ex.pov === 'w' ? 'White' : 'Black'}’s view
              </span>}
              <span className={styles.companion} data-reaction={reaction}>
                <Figurine spec={player} reaction={reaction} />
              </span>
              {!blitz && !relaxed && <span className={styles.clockRing} data-duel={duel} role="timer" data-low={secs <= 3 && phase === 'answer' || undefined}
                style={{ ['--remaining' as string]: `${left / budget * 100}%` }}>
                <b>{boss ? Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0') : phase === 'answer' ? secs+'s' : phase === 'feedback' ? (feedback?.ok ? '✓' : feedback?.typed === null ? '0s' : '×') : '…'}</b>
              </span>}
            </div>
            {ex?.again && <p className={styles.again}><Icon name="replay" /> You missed this one before</p>}
            {ex?.score && courseId==='openings' && <p className={styles.dim}>{ex.score}</p>}
            {ex?.kind === 'name-square' && <><p className={styles.kicker}>Which square is glowing?</p><h2>Type its name</h2>{ex.coach && <p>{ex.coach}</p>}</>}
            {ex?.kind === 'find-square' && <><p className={styles.kicker}>Tap this square</p><h2 className={styles.bigSquare}>{ex.square}</h2></>}
            {ex?.kind === 'name-piece' && <><p className={styles.kicker}>Which piece is on the gold square?</p><h2>Press its letter</h2></>}
            {ex?.kind === 'find-piece' && ex.piece && (
              <>
                <p className={styles.kicker}>Tap {ex.piece.color === 'w' ? 'White' : 'Black'}’s {PIECE_NAMES[ex.piece.letter]}{ex.piece.named.length > 1 ? ' on ' + ex.square : ''}</p>
                <h2 className={styles.bigPiece}>{pieceChip(ex.piece.letter, ex.piece.color)}<code>{ex.piece.named}</code></h2>
              </>
            )}
            {ex?.kind === 'name-move' && (
              <>
                <p className={styles.kicker}>{ex.label ? ex.label : `${who} moved`}{ex.strictCheck ? ' · + or # if needed' : ''}</p>
                <div className={styles.promptRow}>
                  <h2>{phase === 'watch' || phase === 'setup' ? 'Watch the move…' : 'Name the move'}</h2>
                  {!boss && phase === 'answer' && <button className={styles.linkBtn} onClick={replay}><Icon name="replay" /> Replay</button>}
                </div>
              </>
            )}
            {ex?.kind === 'play-move' && (
              <>
                <p className={styles.kicker}>{ex.label ? `${ex.label} · ` : ''}{who} to move</p>
                <div className={styles.promptRow}>
                  <h2 className={styles.bigPiece}><code className={styles.bigSan}>{ex.answer.replace(/[+#]$/, '')}</code></h2>
                  <span className={styles.dim}>{selected ? 'Now tap where it goes' : 'Tap the piece to move'}</span>
                </div>
              </>
            )}
            {ex?.kind === 'flash' && ex.piece && (
              phase === 'watch' || phase === 'setup'
                ? <><p className={styles.kicker}>Look closely</p><h2>Remember the board</h2></>
                : <><p className={styles.kicker}>Where was it?</p><h2 className={styles.bigPiece}>{pieceChip(ex.piece.letter, ex.piece.color)}<span className={styles.flashAsk}>{ex.piece.color === 'w' ? 'White' : 'Black'}’s {PIECE_NAMES[ex.piece.letter]}</span></h2></>
            )}
            {ex?.recall && <><p className={styles.kicker}>{ex.recall==='two'?'Two tracks':'Follow the piece'}</p>
              <h2>{phase==='watch'||phase==='setup' ? ex.steps?.[step-1] ?? 'Remember the start' : ex.recall==='two' ? 'Where did the '+ex.piece?.named+' finish?' : 'Where was it before the last move?'}</h2></>}
            {!ex?.recall && ex?.kind === 'follow' && ex.piece && ex.steps && (
              <>
                <p className={styles.kicker}>{ex.piece.named} · where is it now?</p>
                <div className={styles.steps}>
                  {ex.steps.map((st, k) => <span key={k}><code>{st}</code>{k < ex.steps!.length - 1 && <Icon name="back" className={styles.stepArrow} />}</span>)}
                </div>
              </>
            )}
            {ex?.kind === 'mind-eye' && ex.steps && (
              <>
                <p className={styles.kicker}>{ex.label} · where did the last piece come from?</p>
                <div className={styles.steps}>
                  {ex.steps.map((st, k) => <code key={k} className={k === ex.steps!.length - 1 ? styles.stepLast : undefined}>{st}</code>)}
                </div>
              </>
            )}
          </div>

          {ex && !tapMode && (
            <div className={`${styles.answer} ${feedback ? (feedback.ok ? styles.answerOk : styles.answerBad) : ''}`} aria-live="polite">
              {feedback?.typed === null ? <Icon name="clock" /> : input || (<span className={styles.placeholder}>{squareMode ? 'e4' : pieceMode ? 'N' : 'Nf3'}</span>)}
              {phase === 'answer' && <span className={styles.caret} />}
              {squareMode && (
                <button className={styles.eraseSquare} type="button" aria-label="Delete"
                  disabled={phase !== 'answer' || !input} onClick={() => press('Backspace')}>
                  <Icon name="backspace" size="1.35rem" />
                </button>
              )}
            </div>
          )}

          <div className={styles.keyArea} data-feedback={feedback ? 'shown' : undefined}>
            {ex && !tapMode && <Keypad mode={squareMode ? 'square' : pieceMode ? 'piece' : 'move'} onKey={press} disabled={phase !== 'answer'} canSubmit={!!input} />}
            {tapMode && ex?.kind !== 'play-move' && phase !== 'watch' && <p className={styles.tapHint}><Icon name="hand" /> Press on the board, slide to adjust, let go to choose.</p>}
            {feedback && (
              <div className={`${styles.feedback} ${feedback.ok ? styles.feedbackGood : styles.feedbackBad}`} onClick={next}>
                <span className={styles.feedbackIcon}><Icon name={feedback.ok ? 'check' : feedback.typed === null ? 'clock' : 'cross'} /></span>
                <div className={styles.feedbackText} role="status">
                  <b>{feedback.ok ? (combo >= 3 ? `${combo} in a row!` : 'Correct!') : feedback.typed === null ? 'Time’s up' : 'Not quite'}</b>
                  <p>{feedback.ok ? <><code>{feedback.ex.answer}</code> +{mode === 'lesson' ? feedback.xp + ' XP' : feedback.pts + ' pts'}</> : explain(feedback)}</p>
                  {feedback.ok && feedback.note && <p>{feedback.note}</p>}
                  {feedback.ex.story && <p>{feedback.ex.story}</p>}
                </div>
                {!blitz && <button className={styles.feedbackNext} onClick={e => { e.stopPropagation(); next() }}>Continue</button>}
              </div>
            )}
          </div>
        </div>}
      </div>

      {confirmQuit && (
        <div className={styles.modalWrap} onClick={() => setConfirmQuit(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <h3>Quit?</h3>
            <p className={styles.dim}>{relaxed ? 'Only a couple of squares to go.' : mode === 'lesson' ? 'You’ll lose this lesson’s progress, and it won’t count towards your streak.' : 'This round won’t be scored.'}</p>
            <div className={styles.row}>
              <button className={styles.btn} onClick={() => setConfirmQuit(false)}>Keep going</button>
              <button className={styles.btnGhost} onClick={onQuit}>Quit</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** The correction for a wrong answer, in words */
function explain(a: Answer): React.ReactNode {
  const ex = a.ex
  const tapped = a.typed && ex.kind !== 'play-move' && TAP_KINDS.includes(ex.kind) ? <>You tapped <code>{a.typed}</code>. </> : null
  switch (ex.kind) {
    case 'find-square':
    case 'find-piece': return <>{tapped}It’s the green square, <code>{ex.square}</code></>
    case 'name-piece': return <>It’s the {PIECE_NAMES[ex.answer]}: <code>{ex.answer}</code></>
    case 'flash': return <>{tapped}It stood on <code>{ex.square}</code></>
    case 'follow': return <>{tapped}It went <code>{ex.path?.join(' → ')}</code></>
    case 'mind-eye': return <>{tapped}<code>{ex.piece?.named}</code> came from <code>{ex.square}</code></>
    case 'play-move': return ex.move ? <><code>{ex.answer}</code> is <code>{ex.move.from}</code> to <code>{ex.move.to}</code>: watch</> : null
    default: return <>It’s <code>{ex.answer}</code>{a.note ? `. ${a.note}` : ''}</>
  }
}
