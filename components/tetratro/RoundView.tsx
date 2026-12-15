import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Round, type GameEvent, type RoundResult } from '../../lib/tetratro/engine'
import { buildRules, currentInspector, quotaName, roundExtras, type RunState } from '../../lib/tetratro/run'
import { COMRADE_BY, FX_INFO, TOOL_BY, activeRules, comradeFx, overPay, paceOf } from '../../lib/tetratro/content'
import { drawBoard, drawMini } from '../../lib/tetratro/render'
import { Motion } from '../../lib/tetratro/motion'
import { Board3D, webglAvailable } from '../../lib/tetratro/board3d'
import { boardPref, isTouch } from '../../lib/tetratro/storage'
import { playMusic, sfx } from '../../lib/tetratro/audio'
import { isPenta, type Shape } from '../../lib/tetratro/pieces'
import type { ScoreStep } from '../../lib/tetratro/types'
import type { Pose } from '../../lib/tetratro/workers'
import Worker from './Worker'
import { Tour, unseen, useTour, type TourStep } from './Tour'
import { Ledger, ScoreStage, stepValue, type TallyView } from './Tally'
import { ShapeSheet } from './Posters'
import type { AvatarSpec } from '../../lib/tetratro/avatar'
import styles from './Tetratro.module.css'

const fmt = (n: number) => n.toLocaleString('en-US')
const DAS = 160, ARR = 45
const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

/** The training shift: learn the controls by doing them, then see where Production comes from. The clock waits. */
function roundSteps(run: RunState, t: boolean): TourStep[] {
  const first = run.brigade[0] ? COMRADE_BY[run.brigade[0].id] : null
  return [
    { at: 'board', place: 'middle', wait: 'move', mark: 'r-move', text: <>Practice: no clock, no losing.<br />{t ? <><b>Swipe left or right</b> to move.</> : <><b>← →</b> to move.</>}</>, doText: t ? 'Swipe left or right.' : 'Press ← or →.' },
    { at: 'board', place: 'middle', wait: 'rotate', mark: 'r-rotate', text: t ? <><b>Tap</b> to rotate.</> : <><b>↑</b> to rotate.</>, doText: t ? 'Tap the screen.' : 'Press ↑.' },
    { at: 'board', place: 'middle', wait: 'drop', mark: 'r-drop', text: t ? <><b>Swipe down</b> to drop.</> : <><b>Space</b> to drop.</>, doText: t ? 'Swipe down.' : 'Press Space.' },
    { at: 'board', place: 'middle', wait: 'clear', mark: 'r-clear', text: <>Fill a row, wall to wall, to <b>clear</b> it.</>, doText: 'Fill a whole row.' },
    { at: 'score', wait: 'tap', mark: 'r-score', text: <>Score = <b className={styles.chipsTxt}>Bricks</b> × <b className={styles.multTxt}>Zeal</b>.<br />Clear again on the very next drop for <b>+1 Zeal</b>.</> },
    ...(first ? [{ at: 'rail', wait: 'tap', mark: 'r-rail', text: <>Your brigade. <b>{first.name.replace(/^The /, '')}</b> boosts every clear.</> }] : []),
    { at: 'quota', wait: 'tap', mark: 'r-quota', text: <>Make <b>{fmt(buildRules(run).target)}</b> before the whistle.<br /><b>Got it</b> starts the clock.</> },
  ]
}

interface Props { run: RunState; onEnd: (res: RoundResult) => void; training?: boolean; me?: { name: string; avatar: AvatarSpec | null } }

/** One quota on screen: the board, the HUD with its workers, keyboard (DAS) and swipe controls. No pause button. */
export default function RoundView({ run, onEnd, training = false, me }: Props) {
  const [g] = useState(() => {
    const r = new Round({
      rules: buildRules(run), board: run.board, amnesty: run.amnesty, tools: run.tools,
      brigade: run.brigade, levels: run.levels, money: run.money, ...roundExtras(run),
    })
    r.clockFrozen = training
    return r
  })
  // the texts follow the controls in use: a touch screen shows swipes and taps (and the first touch switches them)
  const [touchMode, setTouchMode] = useState(isTouch)
  const [marks] = useState(() => (training ? unseen(roundSteps(run, false)).map(st => st.mark) : []))
  const steps = useMemo(() => roundSteps(run, touchMode).filter(st => marks.includes(st.mark)), [run, touchMode, marks])
  const tour = useTour(steps)
  // the whole tutorial stops the game: the piece hangs still until you act
  useEffect(() => { g.setStill(tour.active) }, [tour.active, g])
  const tourFire = useRef(tour.fire)
  useEffect(() => { tourFire.current = tour.fire }, [tour.fire])
  // while a tutorial card is up the whole game waits
  const tourReading = useRef(false)
  useEffect(() => { tourReading.current = tour.reading }, [tour.reading])
  // the clock starts once the tour is done (or skipped, or was never needed)
  useEffect(() => { if (!tour.active) g.startClock() }, [tour.active, g])
  const [railNote, setRailNote] = useState<{ uid: string; text: string; k: number } | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const holder3d = useRef<HTMLDivElement>(null)
  const board3d = useRef<Board3D | null>(null)
  const sized = useRef('')
  // the three.js board unless the player chose the classic one or WebGL is missing; drops to 2D if the context dies
  const [use3d, setUse3d] = useState(() => boardPref() === '3d' && webglAvailable())
  useEffect(() => {
    const host = holder3d.current
    if (!use3d || !host) return
    // a fresh canvas per mount: a canvas whose context was released can't be used again (React dev mounts twice)
    const cv = document.createElement('canvas')
    host.appendChild(cv)
    const lost = (e: Event) => { e.preventDefault(); console.warn('[tetratro] WebGL context lost, switching to the 2D board'); setUse3d(false) }
    cv.addEventListener('webglcontextlost', lost)
    let b: Board3D | null = null
    try { b = new Board3D(cv) } catch (e) { console.warn('[tetratro] 3D board unavailable', e); queueMicrotask(() => setUse3d(false)) }
    board3d.current = b
    sized.current = ''
    return () => { cv.removeEventListener('webglcontextlost', lost); b?.dispose(); board3d.current = null; cv.remove() }
  }, [use3d])
  const holdCv = useRef<HTMLCanvasElement>(null)
  const nextCv = useRef<HTMLCanvasElement>(null)
  const [tick, setTick] = useState(0)
  const [poses, setPoses] = useState<Record<string, Pose>>({})
  const [firedIds, setFiredIds] = useState<string[]>([])
  const [cs, setCs] = useState(26)
  const [last, setLast] = useState<Extract<GameEvent, { type: 'score' }> | null>(null)
  const [popups, setPopups] = useState<{ id: number; text: string; big: boolean; low?: boolean; sub?: string }[]>([])
  const [banner, setBanner] = useState<string | null>(null)
  const [shake, setShake] = useState(0)
  const [view, setView] = useState<TallyView | null>(null)
  const [tallying, setTallying] = useState(false)
  const [ledger, setLedger] = useState(false)
  const [landing, setLanding] = useState<ReturnType<Round['landing']>>(null)
  const [prices] = useState(() => g.standardScores())
  const tally = useRef<{ ev: Extract<GameEvent, { type: 'score' }>; i: number; nextAt: number; fast: boolean; holdUntil: number | null; trail: ScoreStep[] } | null>(null)
  const lastGrav = useRef(g.rules.gravity)
  const shownScore = useRef(0)
  const scoreEl = useRef<HTMLDivElement>(null)
  const scoreElTop = useRef<HTMLElement>(null)
  const [motion] = useState(() => new Motion())
  const fx = useRef({ cheer: 0, work: 0, stamp: 0, burn: 0 })
  const ended = useRef(false)
  const keys = useRef<{ dir: -1 | 0 | 1; since: number; lastRep: number }>({ dir: 0, since: 0, lastRep: 0 })
  const onEndRef = useRef(onEnd)
  useEffect(() => { onEndRef.current = onEnd }, [onEnd])

  const rules = g.rules
  const inspector = run.quota === 2 ? currentInspector(run) : null
  const [rulesNow] = useState(() => activeRules(run, run.quota === 2 ? currentInspector(run) : null))

  // music follows gravity: about 4 BPM per level
  useEffect(() => { playMusic(run.quota === 2 ? 'boss' : 'quota', (rules.gravity - 1) * 4) }, [run.quota, rules.gravity])

  // fit the board into whatever space the layout gives it (phone portrait, landscape, desktop)
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = area.current
    if (!el) return
    const fit = () => {
      const w = el.clientWidth - 14, h = el.clientHeight - 14
      setCs(Math.max(10, Math.min(38, Math.floor(Math.min(w / g.cols, h / g.rows)))))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [g, g.rows])

  const handleEvent = useCallback((ev: GameEvent) => {
    switch (ev.type) {
      case 'lock': sfx('lock'); fx.current.work = 4; break
      case 'score': {
        setLast(ev)
        const now = performance.now()
        fx.current.cheer = 7; fx.current.stamp = 4
        if (ev.taxed) {
          setView(null)
          tally.current = null
          setTallying(false)
          sfx('deny')
          setPopups(p => [...p.slice(-3), { id: now, text: 'TAXED', big: false }])
          break
        }
        sfx(ev.lines >= 4 ? 'tetris' : 'clear', ev.lines)
        // count this clear up step by step (Balatro-style) beside the board, while play goes on.
        // A new clear while the last one is still counting replaces it (the old total is already in the score)
        setTallying(true)
        setView(null)
        tally.current = { ev, i: 0, nextAt: now + 120, fast: false, holdUntil: null, trail: [] }
        break
      }
      case 'action': tourFire.current(ev.a); break
      case 'quota':
        sfx('pass')
        setBanner('QUOTA MET · KEEP GOING, OVERPRODUCTION PAYS')
        setTimeout(() => setBanner(null), 2000)
        break
      case 'clear': {
        tourFire.current('clear')
        if (ev.chain > 1) setPopups(p => [...p.slice(-3), { id: performance.now() + 1, text: `COMBO · +${ev.chain - 1} ZEAL`, big: false, low: true }])
        break
      }
      case 'amnesty': sfx('amnesty'); setBanner(g.clockFrozen ? 'PRACTICE: THE BOARD IS WIPED, TRY AGAIN' : 'AMNESTY · THE TOP 5 ROWS ARE PARDONED'); setTimeout(() => setBanner(null), 2200); break
      case 'burn': sfx('burn'); fx.current.burn = 5; break
      case 'tool': sfx('tool'); fx.current.work = 5; break
      case 'boom': sfx('boom'); setShake(s => s + 1); break
      case 'shatter': setBanner(`The Glass ${ev.shape} shattered`); setTimeout(() => setBanner(null), 1800); break
      case 'end':
        sfx(ev.passed ? 'coin' : 'top')
        if (!ended.current) {
          ended.current = true
          // let the last tally finish, then open the shift ledger
          const open = () => { if (tally.current) setTimeout(open, 150); else setTimeout(() => setLedger(true), 900) }
          open()
        }
        break
    }
  }, [g])

  // main loop
  useEffect(() => {
    let raf = 0, prev = performance.now(), acc = 0
    let previousLanding: string | undefined
    const loop = (now: number) => {
      const dt = Math.min(50, now - prev)
      prev = now
      const k = keys.current
      if (k.dir && g.state === 'play' && now - k.since > DAS && now - k.lastRep > ARR) { g.act(k.dir < 0 ? 'left' : 'right'); k.lastRep = now }
      if (tourReading.current && g.state !== 'over') g.freeze(60)
      g.update(dt)
      const forecast = g.landing()
      const signature = forecast ? [forecast.name, forecast.points, ...forecast.rows].join('/') : ''
      if (signature !== previousLanding) {
        previousLanding = signature
        setLanding(forecast)
      }
      g.events.splice(0).forEach(ev => { motion.event(ev, g.rows); handleEvent(ev) })
      if (g.cur) motion.follow(g.pieceNo, g.cur.x, g.cur.y, g.fallFrac(), dt)
      const gv = g.gravityNow()
      if (gv > lastGrav.current && g.state === 'play' && !g.frozen) {
        lastGrav.current = gv
        sfx('tick')
        setPopups(p => [...p.slice(-3), { id: now + 2, text: `GRAVITY ${gv}`, big: false, low: true }])
      }
      motion.tick(dt)
      const b3 = board3d.current
      if (b3) {
        const key = `${g.cols}x${g.rows}@${cs}`
        if (sized.current !== key) { sized.current = key; b3.resize(g.cols, g.rows, cs) }
        b3.render(g, motion, dt)
      }
      const c = b3 ? null : canvas.current
      if (c) {
        const ctx = c.getContext('2d')
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = g.cols * cs, H = g.rows * cs
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px' }
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          drawBoard(ctx, g, cs, motion)
        }
      }
      // the tally: a clear's score is built step by step beside the board (the game never stops for it)
      const t = tally.current
      if (t) {
        if (t.holdUntil !== null) {
          if (now >= t.holdUntil) {
            tally.current = null; setTallying(false)
          }
        } else if (now >= t.nextAt) {
          if (t.i < t.ev.steps.length) {
            const st = t.ev.steps[t.i]
            t.trail.push(st)
            setView({ name: t.ev.name, chips: st.chips ?? 0, mult: st.mult ?? 0, step: st, trail: [...t.trail.slice(0, -1)], total: null, perfect: t.ev.perfect, k: now })
            if (st.uid) {
              const ids = [st.uid]; setFiredIds(ids); setTimeout(() => setFiredIds(cur => (cur === ids ? [] : cur)), 650)
              const note = { uid: st.uid, text: stepValue(st), k: now }
              setRailNote(note); setTimeout(() => setRailNote(cur => (cur === note ? null : cur)), 1100)
            }
            if (st.bane) sfx('deny'); else if (st.kind === 'mul') sfx('mult'); else sfx('step', t.i)
            t.i++
            // readable but brisk, since the game keeps running: comrades and multipliers get the longest beats
            t.nextAt = now + (st.kind === 'mul' ? 800 : st.uid ? 650 : st.kind === 'base' ? 450 : 320)
          } else {
            const ev = t.ev
            setView({ name: ev.name, chips: ev.chips, mult: ev.mult, step: null, trail: t.trail, total: ev.score, perfect: ev.perfect, k: now })
            sfx('coin')
            const big = ev.lines >= 4 || ev.perfect || ev.score >= g.rules.target * 0.3
            if (big) setShake(s => s + 1)
            t.holdUntil = now + 1600
          }
        }
      }
      const target = g.score
      shownScore.current += (target - shownScore.current) * Math.min(1, dt / 140)
      if (Math.abs(target - shownScore.current) < 0.5) shownScore.current = target
      const txt = fmt(Math.round(shownScore.current))
      if (scoreEl.current) scoreEl.current.textContent = txt
      if (scoreElTop.current) scoreElTop.current.textContent = txt
      const h = holdCv.current?.getContext('2d')
      if (h) { h.clearRect(0, 0, 120, 72); if (g.hold) drawMini(h, g.hold, 60, 36, 15, cellOf) }
      const n = nextCv.current?.getContext('2d')
      if (n) {
        n.clearRect(0, 0, 120, 380)
        if (g.rules.previewHidden) {
          n.save(); n.translate(60, 110); n.rotate(-0.35); n.strokeStyle = '#e2382f'; n.lineWidth = 3; n.strokeRect(-54, -18, 108, 36)
          n.fillStyle = '#e2382f'; n.font = "900 16px 'Arial Black', Impact, sans-serif"; n.textAlign = 'center'; n.textBaseline = 'middle'; n.fillText('CENSORED', 0, 1); n.restore()
        } else g.visibleQueue().forEach((s, i) => drawMini(n, s, 60, 32 + i * 60, i === 0 ? 15 : 12, cellOf))
      }
      acc += dt
      if (acc > 170) {
        acc = 0
        setTick(t => t + 1)
        const f = fx.current
        const stack = g.stackHeight()
        const poseFor = (role: string): Pose => {
          if (g.state === 'countdown') return role === 'binoc' || role === 'stamp' ? 'idle' : 'sleep'
          if (g.state === 'over') return g.result?.passed ? 'up' : 'sad'
          if (f.cheer > 0) return 'up'
          if (stack >= g.rows - 6 && role !== 'stamp') return 'panic'
          if ((role === 'brick' || role === 'hammer') && f.work > 0) return 'work'
          if ((role === 'stamp' || role === 'coin') && f.stamp > 0) return 'work'
          if (role === 'torch' && f.burn > 0) return 'work'
          if (role === 'shovel') return 'work'
          return 'idle'
        }
        setPoses(Object.fromEntries(['stamp', 'flag', 'brick', 'hammer', 'torch', 'coin', 'shovel', 'box', 'binoc'].map(r => [r, poseFor(r)])))
        f.cheer = Math.max(0, f.cheer - 1); f.work = Math.max(0, f.work - 1); f.stamp = Math.max(0, f.stamp - 1); f.burn = Math.max(0, f.burn - 1)
      }
      raf = requestAnimationFrame(loop)
    }
    const cellOf = (s: Shape) => ({ s, up: g.rules.collector ? undefined : g.rules.upgrades[s], paint: g.rules.paints[s], grey: g.rules.monolith || undefined })
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [g, cs, handleEvent, motion])

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault()
      if (e.repeat) return
      const now = performance.now()
      switch (k) {
        case 'ArrowLeft': case 'a': case 'A': g.act('left'); keys.current = { dir: -1, since: now, lastRep: now }; sfx('move'); break
        case 'ArrowRight': case 'd': case 'D': g.act('right'); keys.current = { dir: 1, since: now, lastRep: now }; sfx('move'); break
        case 'ArrowUp': case 'x': case 'X': case 'w': case 'W': g.act('rotcw'); sfx('rot'); break
        case 'z': case 'Z': case 'Control': g.act('rotccw'); sfx('rot'); break
        case 'ArrowDown': case 's': case 'S': g.setSoft(true); break
        case ' ': g.act('hard'); break
        case 'c': case 'C': case 'Shift': g.act('hold'); break
        case 'b': case 'B': g.act('burn'); break
        case '1': case '2': case '3': g.act(`tool:${Number(k) - 1}`); break
      }
    }
    const up = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && keys.current.dir < 0) keys.current.dir = 0
      if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && keys.current.dir > 0) keys.current.dir = 0
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') g.setSoft(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [g])

  // swipes: drag to move, tap to rotate, flick down to drop, flick up to hold
  const swipe = useRef<{ id: number; sx: number; sy: number; lx: number; ly: number; t0: number; moved: boolean } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && !touchMode) setTouchMode(true)
    if ((e.target as HTMLElement).closest('button')) return
    if (e.pointerType === 'mouse') return
    swipe.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, t0: performance.now(), moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const s = swipe.current
    if (!s || s.id !== e.pointerId || g.state !== 'play') return
    const step = Math.max(18, cs * 0.9)
    while (e.clientX - s.lx > step) { g.act('right'); s.lx += step; s.moved = true }
    while (s.lx - e.clientX > step) { g.act('left'); s.lx -= step; s.moved = true }
    if (performance.now() - s.t0 > 180) while (e.clientY - s.ly > step) { g.setSoft(true); g.update(0); s.ly += step; s.moved = true }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current
    if (!s || s.id !== e.pointerId) return
    swipe.current = null
    g.setSoft(false)
    const dt = performance.now() - s.t0, dx = e.clientX - s.sx, dy = e.clientY - s.sy
    if (g.state !== 'play') return
    if (dt < 260 && dy > 50 && Math.abs(dy) > Math.abs(dx)) g.act('hard')
    else if (dt < 260 && dy < -50 && Math.abs(dy) > Math.abs(dx)) g.act('hold')
    else if (!s.moved && Math.abs(dx) < 10 && Math.abs(dy) < 10) { g.act('rotcw'); sfx('rot') }
  }

  const poseFor = (role: string): Pose => poses[role] ?? 'idle'
  const stokerT = Math.floor(tick * Math.min(rules.gravity, 10) / 4)
  const late = g.state === 'play' && !g.clockFrozen && g.timeLeft <= 10000
  const clockTxt = g.clockFrozen && g.state !== 'over' ? 'waits' : clock(g.timeLeft)
  // A near-full row is a lead, not a promise that the current shape will fit.
  const reach = g.cur && isPenta(g.cur.s) ? 5 : 4
  const chase = g.chain > 0 && rules.ghost && !rules.censorShape && g.clock >= g.blackoutUntil &&
    g.cur?.s !== 'BOMB' && g.board.some(row => row.filter(cell => !cell).length <= reach)
  const shown = g.score
  const progress = Math.min(1, shown / rules.target)
  const overPct = shown > rules.target ? Math.round((shown / rules.target - 1) * 100) : 0

  return (
    <div className={styles.round} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      <div className={styles.hudTop}>
        <div className={styles.htQuota} data-tour="quota">
          <span className={styles.kickerDark}>Plan {run.plan} · {['Small', 'Big', 'Inspector'][run.quota]}</span>
          <b>{fmt(rules.target)}</b>
        </div>
        <div className={styles.htProd} data-tour="score">
          <span className={styles.kicker}>{shown >= rules.target ? 'Quota met' : fmt(rules.target - shown) + ' to go'}</span>
          <b ref={scoreElTop}>0</b>
          <div className={`${styles.progress} ${overPct ? styles.progressOver : ''}`}><i style={{ width: `${progress * 100}%` }} /></div>
        </div>
        <div className={`${styles.htStat} ${late ? styles.statWarn : ''}`} data-tour="clock"><span className={styles.kicker}>Clock</span><b>{clockTxt}</b></div>
        <div className={styles.htStat}><span className={styles.kicker}>Grav</span><b>{g.gravityNow()}</b></div>
      </div>
      <aside className={styles.hudL}>
        <div className={styles.quotaCard} data-tour="quota">
          <div className={styles.kickerDark}>Plan {run.plan} · {quotaName(run)} · НОРМА</div>
          <div className={styles.qcLabel}>Produce at least</div>
          <div className={styles.qcTarget}>{fmt(rules.target)}</div>
          <div className={styles.qcSmall}>{inspector ? <><b>{inspector.name}</b>: {inspector.text}</> : <>Reward <b>{[3, 4, 5][run.quota]}к</b> + up to 6к for overproduction</>}</div>
          <Worker role="stamp" pose={poseFor('stamp')} t={tick} hat="peak" shirt="#4b4f7a" size={44} className={styles.wkQuota} />
        </div>
        <div className={styles.box}>
          <div className={styles.kicker}>{shown >= rules.target ? 'Quota met' : fmt(rules.target - shown) + ' to go'}</div>
          <div ref={scoreEl} className={styles.scoreBig}>0</div>
          <div className={`${styles.progress} ${overPct ? styles.progressOver : ''}`}><i style={{ width: `${progress * 100}%` }} /></div>
          {overPct > 0 && !tallying && <div className={styles.overLine}>+{overPct}% overproduction · +{overPay(shown, rules.target)}к</div>}
          {me?.avatar ? <Worker role={me.avatar.item} avatar={me.avatar} pose={poseFor('flag')} t={tick} size={40} className={styles.wkTR} /> : <Worker role="flag" pose={poseFor('flag')} t={tick} hat="kerchief" shirt="r" size={40} className={styles.wkTR} />}
        </div>
        <div className={styles.box} data-tour="score">
          {last?.taxed && !view ? <div className={styles.clearName}>{last.name.toUpperCase()} · TAXED</div> : null}
          {view ? <ScoreStage view={view} brigade={run.brigade} variant="panel" /> : !last?.taxed && <p className={styles.ssIdle}>Leave a column open for a vertical I.<br />Four rows at once pay <b>{fmt(prices[3])}</b> before bonuses.</p>}
        </div>
        <div className={styles.stats}>
          <div className={`${styles.stat} ${late ? styles.statWarn : ''}`} data-tour="clock"><span className={styles.kicker}>Clock</span><b>{clockTxt}</b><Worker role="hammer" pose={poseFor('hammer')} t={tick} hat="c" shirt="#5bbf6a" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Burns</span><b>{g.burns}</b><Worker role="torch" pose={poseFor('torch')} t={tick} hat="ush" shirt="#f08a3c" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Kopeki</span><b className={styles.money}>{run.money}к</b><Worker role="coin" pose={poseFor('coin')} t={tick} hat="peak" shirt="#2c2f4a" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Gravity</span><b>{g.gravityNow()}</b><Worker role="shovel" pose={poseFor('shovel')} t={stokerT} hat="ush" shirt="#6a5f8a" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Amnesty</span><b>{g.amnesty}</b></div>
          <div className={styles.stat}><span className={styles.kicker}>Board</span><b>{g.cols}×{g.rows}</b></div>
        </div>
        {rulesNow.length > 0 && (
          <div className={styles.box}>
            <div className={styles.kicker}>Rules this shift</div>
            <ul className={styles.rulesList}>
              {rulesNow.map((r, i) => <li key={i} className={r.bad ? styles.ruleBad : styles.ruleGood}><b>{r.who}</b> {r.text}</li>)}
            </ul>
          </div>
        )}
      </aside>

      <div className={styles.stageArea} ref={area} data-tour="board">
        <div className={`${styles.stage} ${shake ? styles.shake : ''}`}
          onAnimationEnd={e => { if (e.target === e.currentTarget) setShake(0) }}>
          {use3d ? <div ref={holder3d} className={styles.holder3d} /> : <canvas ref={canvas} />}
          {landing?.rows.map(row => <div key={row} className={styles.payRow} style={{ top: 5 + row * cs, height: cs }} />)}
          {g.state === 'countdown' && <div className={styles.countdown}>{Math.max(1, Math.ceil(g.countdown / 800))}</div>}
          {banner && <div className={styles.banner}>{banner}</div>}
          {popups.map(p => (
            <div key={p.id} className={`${styles.popup} ${p.big ? styles.popupBig : ''} ${p.low ? styles.popupLow : ''}`} onAnimationEnd={() => setPopups(ps => ps.filter(x => x.id !== p.id))}>
              {p.text}{p.sub && <small>{p.sub}</small>}
            </div>
          ))}
          {g.state === 'over' && g.result && !tallying && !ledger && (
            <div className={styles.overlay}>
              <h3 className={g.result.passed ? styles.gold : styles.red}>{g.result.reason === 'topout' ? 'Topped out' : g.result.passed ? 'Whistle! Quota met' : 'Whistle. Quota missed'}</h3>
              <p>{fmt(g.score)} / {fmt(rules.target)}{g.result.passed && g.score > rules.target ? ` · +${Math.round((g.score / rules.target - 1) * 100)}%` : ''}</p>
            </div>
          )}
        </div>
      </div>
      <div className={styles.bar}>
        <div className={styles.dispatch}>
          {landing ? (
            <div className={styles.ready}>
              <b>{landing.name}</b>
              <span>{landing.points ? `${fmt(landing.points)} base` : 'Taxed · 0'}{g.chain && landing.points ? ` · +${g.chain} Zeal` : ''}</span>
            </div>
          ) : last && tallying && (view?.total == null || !chase) ? (
            <div className={styles.paid}>
              <b>{last.name} +{fmt(last.score)}</b>
              <span>{view?.step ? <><small>{view.step.label}</small>{stepValue(view.step)}</> : <>{fmt(last.chips)} × {last.mult}</>}</span>
            </div>
          ) : chase ? (
            <div className={styles.streak}>Clear this drop for <b>+{g.chain} Zeal</b></div>
          ) : (
            <div className={styles.rates} aria-label="Standard rows and points before bonuses">
              <small>Rows<br />Base</small>
              {prices.map((points, i) => <span key={i}>{i + 1}<b>{fmt(points)}</b></span>)}
            </div>
          )}
        </div>
        {run.brigade.length > 0 && (
          <div className={styles.rail} data-tour="rail" aria-label="Brigade, in firing order">
            <span className={styles.railLabel}>Fires<br />→</span>
            {run.brigade.map((c, i) => {
              const d = COMRADE_BY[c.id]
              const fx = comradeFx(c.id)
              return (
                <div key={c.uid} className={`${styles.railTile} ${styles['rt_' + fx]} ${firedIds.includes(c.uid) ? styles.railFired : ''}`} title={`${d.name}: ${d.boon}`}>
                  <b className={styles.railNo}>{i + 1}</b>
                  <Worker role={d.role} outfit={d.outfit} pose={firedIds.includes(c.uid) ? 'up' : 'idle'} t={tick} size={30} />
                  <span>{d.name.replace('The ', '')}</span>
                  <small>{FX_INFO[fx].name}{paceOf(c) > 0 ? ` · Pace +${paceOf(c)}` : ''}</small>
                  {railNote?.uid === c.uid && <em key={railNote.k} className={styles.railNote}>{railNote.text}</em>}
                </div>
              )
            })}
          </div>
        )}
        <div className={styles.touchBar}>
          <button className={styles.btnGhost} onPointerDown={e => { e.preventDefault(); g.act('burn') }}>Burn · {g.burns}</button>
          {rules.hold && <button className={styles.btnGhost} onPointerDown={e => { e.preventDefault(); g.act('hold') }}>Hold</button>}
          {g.tools.map((t, i) => <button key={i} className={styles.btnGhost} onPointerDown={e => { e.preventDefault(); g.act(`tool:${i}`) }}>{TOOL_BY[t].name}</button>)}
        </div>
        <p className={styles.keys}>
          <span className={styles.desktopOnly}>←→ move · ↑/X rotate · Z counter · ↓ soft · Space drop · {rules.hold && 'C hold · '}B burn · 1 2 3 tools</span>
          <span className={styles.phoneOnly}>Swipe ←/→ to move · tap to rotate · swipe ↓ to drop{rules.hold && ' · swipe ↑ to hold'}</span>
        </p>
      </div>

      <aside className={styles.hudR}>
        <div className={styles.mini}>
          <span className={styles.kicker}>Hold</span>
          {!rules.hold && <span className={styles.hudLocked}>{run.quota === 2 && run.vouchers.includes('hold') ? 'Frozen by the Inspector' : 'Locked · buy the Hold Permit'}</span>}
          <canvas ref={holdCv} width={120} height={72} style={{ width: 90, height: 54 }} />
          <Worker role="box" pose={poseFor('box')} t={tick} hat="c" shirt="#8a5a3c" size={26} className={styles.wkBL} />
        </div>
        <div className={styles.mini}>
          <span className={styles.kicker}>{rules.previewHidden ? 'Next · censored' : rules.previewLie ? 'Next · unverified' : 'Next'}</span>
          <canvas ref={nextCv} width={120} height={380} style={{ width: 90, height: 285 }} className={styles.nextCanvas} />
          <Worker role="binoc" pose={poseFor('binoc')} t={tick} hat="peak" shirt="#3d6fd9" size={26} className={styles.wkBR} blind={rules.previewHidden} emote={rules.previewLie && tick % 12 < 5 ? '?' : null} />
        </div>
        <div className={styles.mini}>
          <span className={styles.kicker}>Toolbelt</span>
          {g.tools.length ? g.tools.map((t, i) => (
            <button key={i} className={styles.toolBtn} onPointerDown={e => { e.preventDefault(); g.act(`tool:${i}`) }} title={TOOL_BY[t].text}>
              <b>{i + 1}</b> {TOOL_BY[t].name}
            </button>
          )) : <span className={styles.dim}>Empty</span>}
        </div>
        <div className={styles.mini}>
          <span className={styles.kicker}>Posters</span>
          <ShapeSheet run={run} rules={rules} compact />
        </div>
      </aside>
      {g.state !== 'over' && !ledger && <Tour step={tour.step} n={tour.i} total={steps.length} doing={tour.doing} onNext={() => { tourReading.current = false; g.thaw(); tour.ok() }} onSkip={() => { tourReading.current = false; g.thaw(); tour.skip() }} />}
      {ledger && g.result && (
        <Ledger ledger={g.result.ledger} brigade={run.brigade} clears={g.result.clears} score={g.result.score} target={rules.target}
          passed={g.result.passed} reason={g.result.reason} me={me} onDone={() => { if (g.result) onEndRef.current(g.result) }} />
      )}
    </div>
  )
}
