import { useCallback, useEffect, useRef, useState } from 'react'
import type { Board3D } from '../../lib/rankfile/board3d'
import { isSquare, mark, type Exercise } from '../../lib/rankfile/exercises'
import { LIVES, SECONDS } from '../../lib/rankfile/levels'
import { sfx } from '../../lib/rankfile/audio'
import BoardView from './BoardView'
import Keypad from './Keypad'
import Icon, { pieceIcon } from './Icons'
import styles from './RankFile.module.css'

export interface Answer {
  ex: Exercise
  typed: string | null
  ok: boolean
  ms: number
  xp: number
  note?: string
}

export interface LessonOutcome {
  passed: boolean
  answers: Answer[]
  xp: number
  stars: number
  bonus: number
  /** the average (ms) a flawless lesson had to beat for the third star */
  fast: number
}

type Phase = 'setup' | 'watch' | 'answer' | 'feedback'

const PIECE_NAMES: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' }

/** XP for one right answer: 10, plus up to 5 for speed (both scaled by the prestige multiplier) */
const answerXp = (ms: number, limit: number, mult: number) => Math.round((10 + Math.ceil((Math.max(0, limit - ms) / limit) * 5)) * mult)

/**
 * One lesson: LESSON_LENGTH prompts, three hearts, ten seconds each.
 * The board is driven imperatively (Board3D); everything else is React state.
 */
export default function Lesson({ title, exercises, fast, color, seconds = SECONDS, xpMult = 1, onDone, onQuit }: {
  title: string
  exercises: Exercise[]
  /** average ms under which a flawless lesson earns three stars */
  fast: number
  /** seconds per prompt (shorter after each prestige) */
  seconds?: number
  xpMult?: number
  color: string
  onDone: (o: LessonOutcome) => void
  onQuit: () => void
}) {
  const LIMIT = seconds * 1000
  const board = useRef<Board3D | null>(null)
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>('setup')
  const [input, setInput] = useState('')
  const [lives, setLives] = useState(LIVES)
  const [left, setLeft] = useState(LIMIT)
  const [combo, setCombo] = useState(0)
  const [feedback, setFeedback] = useState<Answer | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const started = useRef(0)
  const lastTick = useRef(99)
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [boardReady, setBoardReady] = useState(false)

  const ex = exercises[i] as Exercise | undefined

  /* ---------------- show a prompt: set up the board (and play the move); resolves when the clock should start */
  const stage = useCallback(async (e: Exercise, alive: () => boolean, onWatch: () => void) => {
    const b = board.current
    lastTick.current = 99
    if (!b) return
    b.clearMarks()
    b.glow(null)
    b.setPickable(false)
    b.setPov(e.pov)
    b.setPosition(e.fen)
    const tapping = e.kind === 'find-square' || e.kind === 'find-piece'
    b.setView(e.kind === 'find-square' ? 'pick' : e.kind === 'find-piece' ? 'pieces' : 'play')
    if (e.kind === 'name-move' && e.move) {
      // a beat to look at the position, the moving piece's square lit, then an unhurried move
      await new Promise(r => setTimeout(r, 650))
      if (!alive()) return
      onWatch()
      b.mark(e.move.from, 'from')
      await new Promise(r => setTimeout(r, 550))
      if (!alive()) return
      sfx('move')
      await b.playMove(e.move)
      b.mark(e.move.to, 'to')
    } else {
      await new Promise(r => setTimeout(r, tapping ? 450 : 250))
      if (!alive()) return
      if (e.kind === 'name-square') b.glow(e.square)
      if (e.kind === 'name-piece') b.glow(e.square, { arrow: true })
      if (tapping) b.setPickable(true)
    }
  }, [])

  useEffect(() => {
    if (!boardReady || !ex) return
    let live = true
    stage(ex, () => live, () => setPhase('watch')).then(() => {
      if (!live) return
      started.current = performance.now()
      setPhase('answer')
    })
    return () => { live = false }
  }, [i, boardReady, ex, stage])

  /* ---------------- the clock */
  const submitRef = useRef<(typed: string | null) => void>(() => {})
  useEffect(() => {
    if (phase !== 'answer') return
    let raf = 0
    const tick = () => {
      const l = Math.max(0, LIMIT - (performance.now() - started.current))
      setLeft(l)
      const s = Math.ceil(l / 1000)
      if (s <= 3 && s < lastTick.current && l > 0) { lastTick.current = s; sfx('tick') }
      if (l <= 0) { submitRef.current(null); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, LIMIT])

  /* ---------------- answering */
  const finish = useCallback((all: Answer[], livesLeft: number) => {
    const passed = livesLeft > 0
    const mistakes = all.filter(a => !a.ok).length
    const avg = all.reduce((s, a) => s + a.ms, 0) / Math.max(1, all.length)
    const stars = !passed ? 0 : mistakes === 0 && avg <= fast ? 3 : mistakes <= 1 ? 2 : 1
    const bonus = passed ? Math.round((10 + (mistakes === 0 ? 10 : 0)) * xpMult) : 0
    const xp = all.reduce((s, a) => s + a.xp, 0) + bonus
    sfx(passed ? 'win' : 'lose')
    onDone({ passed, answers: all, xp, stars, bonus, fast })
  }, [fast, onDone, xpMult])

  // the running tally, also kept in refs so the auto-advance timer reads current values
  const livesRef = useRef(LIVES)
  const answersRef = useRef<Answer[]>([])
  const done = useRef(false)

  const next = useCallback(() => {
    if (advanceTimer.current) { clearTimeout(advanceTimer.current); advanceTimer.current = null }
    if (done.current) return
    if (livesRef.current <= 0 || i + 1 >= exercises.length) { done.current = true; finish(answersRef.current, livesRef.current) }
    else {
      setInput('')
      setFeedback(null)
      setLeft(LIMIT)
      setPhase('setup')
      setI(i + 1)
    }
  }, [exercises.length, finish, i, LIMIT])

  const submit = useCallback((typed: string | null) => {
    if (!ex || phase !== 'answer') return
    const ms = Math.min(LIMIT, performance.now() - started.current)
    const b = board.current
    let ok = false
    let note: string | undefined
    if (typed !== null) {
      if (ex.kind === 'find-square' || ex.kind === 'find-piece') ok = typed === ex.square
      else { const v = mark(ex, typed); ok = v.ok; note = v.note }
    }
    const a: Answer = { ex, typed, ok, ms, xp: ok ? answerXp(ms, LIMIT, xpMult) : 0, note }
    setPhase('feedback')
    setFeedback(a)
    answersRef.current = [...answersRef.current, a]
    b?.setPickable(false)
    if (ok) {
      const c = combo + 1
      setCombo(c)
      sfx('ok', c)
      if (c > 0 && c % 5 === 0) setTimeout(() => sfx('combo'), 160)
      b?.burst(ex.square)
      if (ex.kind !== 'name-move') { b?.glow(null); b?.mark(ex.square, 'ok') }
      advanceTimer.current = setTimeout(next, note ? 1700 : 700)
    } else {
      setCombo(0)
      sfx('bad')
      b?.shake()
      if ((ex.kind === 'find-square' || ex.kind === 'find-piece') && typed) b?.mark(typed, 'bad')
      b?.glow(null)
      b?.mark(ex.square, 'hint')
      livesRef.current -= 1
      setLives(livesRef.current)
      advanceTimer.current = setTimeout(next, 2600)
    }
  }, [combo, ex, next, phase, LIMIT, xpMult])
  useEffect(() => { submitRef.current = submit }, [submit])
  useEffect(() => () => { if (advanceTimer.current) clearTimeout(advanceTimer.current) }, [])

  /* ---------------- typing */
  const squareMode = ex?.kind === 'name-square'
  const pieceMode = ex?.kind === 'name-piece'
  const tapMode = ex?.kind === 'find-square' || ex?.kind === 'find-piece'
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
  }, [confirmQuit, input, pieceMode, press, squareMode])

  const onPick = useCallback((sq: string) => { if (tapMode) { sfx('tap'); submit(sq) } }, [tapMode, submit])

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
  const progress = (i + (phase === 'feedback' ? 1 : 0)) / exercises.length
  const secs = Math.ceil(left / 1000)
  const who = ex?.mover === 'b' ? 'Black' : 'White'

  return (
    <div className={styles.lesson} style={{ ['--unit' as string]: color }}>
      <div className={styles.lessonTop}>
        <button className={styles.iconBtn} aria-label="Quit lesson" onClick={() => setConfirmQuit(true)}><Icon name="close" /></button>
        <div className={styles.progress} role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={title}>
          <div style={{ width: `${progress * 100}%` }} />
        </div>
        <div className={styles.hearts} aria-label={`${lives} hearts left`}>
          {Array.from({ length: LIVES }, (_, k) => <Icon key={k} name="heart" className={k < lives ? styles.heart : styles.heartGone} />)}
        </div>
      </div>

      <div className={styles.lessonBody}>
        <div className={styles.stage}>
          <BoardView onReady={b => { board.current = b; setBoardReady(true) }} onPick={onPick} />
          {combo >= 3 && <div className={styles.combo} key={combo}><Icon name="flame" /> {combo} in a row</div>}
        </div>

        <div className={styles.panel}>
          <div className={styles.panelTop}>
            <div className={styles.timer} data-low={secs <= 3 && phase === 'answer' ? '1' : undefined}>
              <div className={styles.timerBar}><div style={{ transform: `scaleX(${phase === 'watch' || phase === 'setup' ? 1 : left / LIMIT})` }} /></div>
              <span className={styles.timerNum}>{phase === 'answer' ? secs : phase === 'feedback' ? '' : '…'}</span>
            </div>
          </div>

          <div className={styles.prompt}>
            {ex?.kind === 'name-square' && <><p className={styles.kicker}>Which square is glowing?</p><h2>Type its name</h2></>}
            {ex?.kind === 'find-square' && <><p className={styles.kicker}>Tap this square</p><h2 className={styles.bigSquare}>{ex.square}</h2></>}
            {ex?.kind === 'name-piece' && <><p className={styles.kicker}>Which piece is under the arrow?</p><h2>Press its letter</h2></>}
            {ex?.kind === 'find-piece' && ex.piece && (
              <>
                <p className={styles.kicker}>Tap {ex.piece.color === 'w' ? 'White' : 'Black'}’s {PIECE_NAMES[ex.piece.letter]}{ex.piece.named.length > 1 ? ' on ' + ex.square : ''}</p>
                <h2 className={styles.bigPiece}>
                  <span className={`${styles.pieceChip} ${ex.piece.color === 'b' ? styles.pieceChipDark : ''}`}><Icon name={pieceIcon(ex.piece.letter)} /></span>
                  <code>{ex.piece.named}</code>
                </h2>
              </>
            )}
            {ex?.kind === 'name-move' && (
              <>
                <p className={styles.kicker}>{ex.label ? ex.label : `${who} moved`}{ex.strictCheck ? ' · with + or #' : ''}</p>
                <div className={styles.promptRow}>
                  <h2>{phase === 'watch' || phase === 'setup' ? 'Watch the move…' : 'Name the move'}</h2>
                  {phase === 'answer' && <button className={styles.linkBtn} onClick={replay}><Icon name="replay" /> Replay</button>}
                </div>
              </>
            )}
          </div>

          {ex && !tapMode && (
            <div className={`${styles.answer} ${feedback ? (feedback.ok ? styles.answerOk : styles.answerBad) : ''}`} aria-live="polite">
              {input || (phase === 'feedback' && feedback?.typed === null ? <Icon name="clock" /> : <span className={styles.placeholder}>{squareMode ? 'e4' : pieceMode ? 'N' : 'Nf3'}</span>)}
              {phase === 'answer' && <span className={styles.caret} />}
            </div>
          )}

          {ex && !tapMode && <Keypad mode={squareMode ? 'square' : pieceMode ? 'piece' : 'move'} onKey={press} disabled={phase !== 'answer'} canSubmit={!!input} />}
          {tapMode && !feedback && <p className={styles.tapHint}><Icon name="hand" /> Press on the board, slide to adjust, let go to choose.</p>}
          {feedback && (
            // a sheet over the bottom of the panel: it covers the keys instead of pushing the board around
            <div className={`${styles.feedback} ${feedback.ok ? styles.feedbackOk : styles.feedbackBad}`} onClick={next} role="status">
              <span className={styles.feedbackIcon}><Icon name={feedback.ok ? 'check' : feedback.typed === null ? 'clock' : 'cross'} /></span>
              <div className={styles.feedbackText}>
                {feedback.ok ? (
                  <><b>{['Nice!', 'Correct!', 'Spot on!', 'Yes!', 'Sharp!'][i % 5]} <span className={styles.feedbackXp}>+{feedback.xp} XP</span></b>{feedback.note && <p>{feedback.note}</p>}</>
                ) : (
                  <>
                    <b>{feedback.typed === null ? 'Time’s up' : 'Not quite'}</b>
                    {(feedback.ex.kind === 'find-square' || feedback.ex.kind === 'find-piece')
                      ? <p>{feedback.typed ? <>You tapped <code>{feedback.typed}</code>. </> : null}It’s the green square, <code>{feedback.ex.square}</code></p>
                      : feedback.ex.kind === 'name-piece'
                        ? <p>It’s the {PIECE_NAMES[feedback.ex.answer]}: <code>{feedback.ex.answer}</code></p>
                        : <p>It’s <code>{feedback.ex.answer}</code>{feedback.note ? `. ${feedback.note}` : ''}</p>}
                  </>
                )}
              </div>
              {!feedback.ok && <button className={styles.feedbackNext} onClick={e => { e.stopPropagation(); next() }}>Continue</button>}
            </div>
          )}
        </div>
      </div>

      {confirmQuit && (
        <div className={styles.modalWrap} onClick={() => setConfirmQuit(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <h3>Quit this lesson?</h3>
            <p className={styles.dim}>You’ll lose the progress of this lesson. It won’t count for your streak.</p>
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
