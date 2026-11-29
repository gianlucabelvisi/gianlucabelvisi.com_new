import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Round, type GameEvent, type RoundResult } from '../../lib/tetratro/engine'
import { buildRules, currentInspector, quotaName, target, type RunState } from '../../lib/tetratro/run'
import { COMRADE_BY, TOOL_BY, paceOf } from '../../lib/tetratro/content'
import { drawBoard, drawMini } from '../../lib/tetratro/render'
import { playMusic, sfx } from '../../lib/tetratro/audio'
import type { Shape } from '../../lib/tetratro/pieces'
import type { Pose } from '../../lib/tetratro/workers'
import Worker from './Worker'
import styles from './Tetratro.module.css'

const fmt = (n: number) => n.toLocaleString('en-US')
const DAS = 160, ARR = 45

interface Props { run: RunState; onEnd: (res: RoundResult) => void }

/** One quota on screen: the board, the HUD with its workers, keyboard (DAS) and swipe controls. No pause button. */
export default function RoundView({ run, onEnd }: Props) {
  const [g] = useState(() => new Round({
    rules: buildRules(run), board: run.board, amnesty: run.amnesty, tools: run.tools,
    brigade: run.brigade, levels: run.levels, money: run.money,
  }))
  const canvas = useRef<HTMLCanvasElement>(null)
  const holdCv = useRef<HTMLCanvasElement>(null)
  const nextCv = useRef<HTMLCanvasElement>(null)
  const [tick, setTick] = useState(0)
  const [poses, setPoses] = useState<Record<string, Pose>>({})
  const [firedIds, setFiredIds] = useState<string[]>([])
  const [cs, setCs] = useState(26)
  const [last, setLast] = useState<Extract<GameEvent, { type: 'score' }> | null>(null)
  const [bump, setBump] = useState(0)
  const [popups, setPopups] = useState<{ id: number; text: string; big: boolean }[]>([])
  const [banner, setBanner] = useState<string | null>(null)
  const [shake, setShake] = useState(0)
  const fx = useRef({ cheer: 0, work: 0, stamp: 0, burn: 0 })
  const ended = useRef(false)
  const keys = useRef<{ dir: -1 | 0 | 1; since: number; lastRep: number }>({ dir: 0, since: 0, lastRep: 0 })
  const onEndRef = useRef(onEnd)
  useEffect(() => { onEndRef.current = onEnd }, [onEnd])

  const rules = g.rules
  const inspector = run.quota === 2 ? currentInspector(run) : null

  // music follows gravity: about 4 BPM per level
  useEffect(() => { playMusic(run.quota === 2 ? 'boss' : 'quota', (rules.gravity - 1) * 4) }, [run.quota, rules.gravity])

  // cell size from the viewport
  useEffect(() => {
    const fit = () => {
      const phone = window.innerWidth < 760
      const byH = (window.innerHeight - (phone ? 236 : 120)) / g.rows
      const byW = phone ? (window.innerWidth - 32 - 70) / g.cols : 40
      setCs(Math.max(12, Math.min(34, Math.floor(Math.min(byH, byW)))))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [g, g.rows])

  const handleEvent = useCallback((ev: GameEvent) => {
    switch (ev.type) {
      case 'lock': sfx('lock'); fx.current.work = 4; break
      case 'score': {
        setLast(ev)
        setBump(b => b + 1)
        const now = performance.now()
        setFiredIds(ev.fired)
        setTimeout(() => setFiredIds(ids => (ids === ev.fired ? [] : ids)), 700)
        fx.current.cheer = 7; fx.current.stamp = 4
        if (ev.taxed) { sfx('deny'); setPopups(p => [...p.slice(-3), { id: now, text: 'TAXED', big: false }]); break }
        sfx(ev.lines >= 4 ? 'tetris' : 'clear', ev.lines)
        if (ev.mult >= 6) setTimeout(() => sfx('mult'), 160)
        setPopups(p => [...p.slice(-3), { id: now, text: `+${fmt(ev.score)}`, big: ev.lines >= 4 || ev.score >= g.rules.target * 0.3 }])
        if (ev.lines >= 4 || ev.perfect || ev.score >= g.rules.target * 0.3) setShake(s => s + 1)
        break
      }
      case 'amnesty': sfx('amnesty'); setBanner('AMNESTY · THE CEILING RISES 5 ROWS'); setTimeout(() => setBanner(null), 2200); break
      case 'burn': sfx('burn'); fx.current.burn = 5; break
      case 'tool': sfx('tool'); fx.current.work = 5; break
      case 'boom': sfx('boom'); setShake(s => s + 1); break
      case 'shatter': setBanner(`The Glass ${ev.shape} shattered`); setTimeout(() => setBanner(null), 1800); break
      case 'end':
        sfx(ev.passed ? 'pass' : 'top')
        if (!ended.current) {
          ended.current = true
          setTimeout(() => { if (g.result) onEndRef.current(g.result) }, ev.passed ? 1400 : 2200)
        }
        break
    }
  }, [g])

  // main loop
  useEffect(() => {
    let raf = 0, prev = performance.now(), acc = 0
    const loop = (now: number) => {
      const dt = Math.min(50, now - prev)
      prev = now
      const k = keys.current
      if (k.dir && g.state === 'play' && now - k.since > DAS && now - k.lastRep > ARR) { g.act(k.dir < 0 ? 'left' : 'right'); k.lastRep = now }
      g.update(dt)
      g.events.splice(0).forEach(handleEvent)
      const c = canvas.current
      if (c) {
        const ctx = c.getContext('2d')
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = g.cols * cs, H = g.rows * cs
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px' }
        if (ctx) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawBoard(ctx, g, cs) }
      }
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
  }, [g, cs, handleEvent])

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
  const left = g.budget - g.used
  const progress = Math.min(1, g.score / rules.target)

  return (
    <div className={styles.round}>
      <aside className={styles.hudL}>
        <div className={styles.quotaCard}>
          <div className={styles.kickerDark}>Plan {run.plan} · {quotaName(run)} · НОРМА</div>
          <div className={styles.qcLabel}>Produce at least</div>
          <div className={styles.qcTarget}>{fmt(target(run))}</div>
          <div className={styles.qcSmall}>{inspector ? <><b>{inspector.name}</b>: {inspector.text}</> : <>Reward <b>{[3, 4, 5][run.quota]}к</b></>}</div>
          <Worker role="stamp" pose={poseFor('stamp')} t={tick} hat="peak" shirt="#4b4f7a" size={44} className={styles.wkQuota} />
        </div>
        <div className={styles.box}>
          <div className={styles.kicker}>Production</div>
          <div key={`s${bump}`} className={`${styles.scoreBig} ${bump ? styles.bump : ''}`}>{fmt(g.score)}</div>
          <div className={styles.progress}><i style={{ width: `${progress * 100}%` }} /></div>
          <Worker role="flag" pose={poseFor('flag')} t={tick} hat="kerchief" shirt="r" size={40} className={styles.wkTR} />
        </div>
        <div className={styles.box}>
          <Worker role="brick" pose={poseFor('brick')} t={tick} hat="c" shirt="#3d6fd9" size={28} className={styles.wkTL} />
          <div className={styles.clearName}>{last ? (last.taxed ? `${last.name.toUpperCase()} · TAXED` : last.name.toUpperCase() + (last.perfect ? ' · PERFECT' : '')) : ' '}</div>
          <div className={styles.cm}>
            <div key={`c${bump}`} className={`${styles.cmC} ${bump ? styles.bump : ''}`}>{last ? fmt(last.chips) : 0}</div>
            <div className={styles.cmX}>×</div>
            <div key={`m${bump}`} className={`${styles.cmM} ${bump ? styles.bump : ''}`}>{last ? last.mult : 0}</div>
          </div>
          <div className={styles.trace}>
            {last ? last.steps.slice(-7).map((s, i) => <div key={i}><span>{s.label}</span><span>{s.value}</span></div>) : <div><span>Clear lines to produce</span></div>}
          </div>
        </div>
        <div className={styles.stats}>
          <div className={`${styles.stat} ${left <= 5 ? styles.statWarn : ''}`}><span className={styles.kicker}>Pieces</span><b>{left}</b><Worker role="hammer" pose={poseFor('hammer')} t={tick} hat="c" shirt="#5bbf6a" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Burns</span><b>{g.burns}</b><Worker role="torch" pose={poseFor('torch')} t={tick} hat="ush" shirt="#f08a3c" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Kopeki</span><b className={styles.money}>{run.money}к</b><Worker role="coin" pose={poseFor('coin')} t={tick} hat="peak" shirt="#2c2f4a" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Gravity</span><b>{rules.gravity}</b><Worker role="shovel" pose={poseFor('shovel')} t={stokerT} hat="ush" shirt="#6a5f8a" size={26} className={styles.wkBR} /></div>
          <div className={styles.stat}><span className={styles.kicker}>Amnesty</span><b>{g.amnesty}</b></div>
          <div className={styles.stat}><span className={styles.kicker}>Board</span><b>{g.cols}×{g.rows}</b></div>
        </div>
      </aside>

      <div className={styles.stageCol}>
        <div
          key={`sh${shake}`}
          className={`${styles.stage} ${shake ? styles.shake : ''}`}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        >
          <canvas ref={canvas} />
          {g.state === 'countdown' && <div className={styles.countdown}>{Math.max(1, Math.ceil(g.countdown / 800))}</div>}
          {banner && <div className={styles.banner}>{banner}</div>}
          {popups.map(p => <div key={p.id} className={`${styles.popup} ${p.big ? styles.popupBig : ''}`} onAnimationEnd={() => setPopups(ps => ps.filter(x => x.id !== p.id))}>{p.text}</div>)}
          {g.state === 'over' && g.result && (
            <div className={styles.overlay}>
              <h3 className={g.result.passed ? styles.gold : styles.red}>{g.result.passed ? 'Quota met' : g.result.reason === 'topout' ? 'Topped out' : 'Quota missed'}</h3>
              <p>{fmt(g.score)} / {fmt(rules.target)}</p>
            </div>
          )}
        </div>
        <div className={styles.touchBar}>
          <button className={styles.btnGhost} onPointerDown={e => { e.preventDefault(); g.act('burn') }}>Burn ({g.burns})</button>
          {g.tools.map((t, i) => <button key={i} className={styles.btnGhost} onPointerDown={e => { e.preventDefault(); g.act(`tool:${i}`) }}>{TOOL_BY[t].name}</button>)}
        </div>
        <p className={styles.keys}>
          <span className={styles.desktopOnly}>←→ move · ↑/X rotate · Z counter · ↓ soft · Space drop · C hold · B burn · 1 2 3 tools</span>
          <span className={styles.phoneOnly}>Drag to move · tap to rotate · flick down to drop · flick up to hold</span>
        </p>
      </div>

      <aside className={styles.hudR}>
        <div className={styles.mini}>
          <span className={styles.kicker}>Hold{!rules.hold ? ' · frozen' : ''}</span>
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
          <span className={styles.kicker}>Brigade</span>
          {run.brigade.length ? run.brigade.map(c => (
            <div key={c.uid} className={`${styles.brigadeRow} ${firedIds.includes(c.uid) ? styles.brigadeFired : ''}`}>
              <span>{COMRADE_BY[c.id].name.replace('The ', '')}</span>
              {paceOf(c) > 0 && <small>+{paceOf(c)}</small>}
            </div>
          )) : <span className={styles.dim}>Nobody yet</span>}
        </div>
      </aside>
    </div>
  )
}
