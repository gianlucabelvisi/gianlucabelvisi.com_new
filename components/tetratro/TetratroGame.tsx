import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  buildRules, continueEndless, currentInspector, finishQuota, makeShop, newRun, quotaName, skipQuota, startQuota, target, totalPace,
  type QuotaReport, type RunState, type Shop as ShopState,
} from '../../lib/tetratro/run'
import { MINISTRIES, TOOL_BY, baseGravity, quotaTarget, type TicketDef } from '../../lib/tetratro/content'
import type { RoundResult } from '../../lib/tetratro/engine'
import { playMusic, setMuted, sfx, stopMusic } from '../../lib/tetratro/audio'
import { clearRun, loadMuted, loadRun, recordRun, saveMuted, saveRun, type SavedRun } from '../../lib/tetratro/storage'
import RoundView from './RoundView'
import Shop from './Shop'
import Worker from './Worker'
import { Leaderboard, PlayerRecord, SubmitRun } from './Leaderboard'
import { Handbook, TipCard, resetTips, setTutorial, tipSeen, tutorialOn, type TipId } from './Onboarding'
import styles from './Tetratro.module.css'

type Screen = 'title' | 'order' | 'round' | 'payday' | 'shop' | 'over' | 'victory'
const fmt = (n: number) => n.toLocaleString('en-US')

/**
 * Tetratro: the whole game. A small state machine over screens; the run lives in React state and is saved
 * to localStorage between quotas. Leaving during a quota counts as abandoning the shift (no pause, as in Tetris).
 */
export default function TetratroGame() {
  // Read the browser's memory once (this component only renders on the client)
  const [boot] = useState(() => ({ saved: loadRun(), muted: loadMuted() }))
  const wasInRound = !!boot.saved?.inRound
  const [screen, setScreen] = useState<Screen>(wasInRound ? 'over' : 'title')
  const [run, setRun] = useState<RunState | null>(wasInRound ? boot.saved!.run : null)
  const [shop, setShop] = useState<ShopState | null>(null)
  const [report, setReport] = useState<QuotaReport | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [ticket, setTicket] = useState<TicketDef | null>(null)
  const [saved, setSaved] = useState<SavedRun | null>(wasInRound ? null : boot.saved)
  const [abandoned, setAbandoned] = useState(wasInRound)
  const [muted, setMutedState] = useState(boot.muted)
  const [roundKey, setRoundKey] = useState(0)
  // tips queue up: several first-time things can happen on the same screen
  const [tips, setTips] = useState<TipId[]>([])
  const [handbook, setHandbook] = useState(false)
  const [clockAfterTip, setClockAfterTip] = useState(false)
  const [tutorial, setTutorialState] = useState(tutorialOn)
  const maybeTips = useCallback((ids: TipId[]) => {
    const fresh = ids.filter(id => !tipSeen(id))
    if (!fresh.length) return
    setTips(t => { const add = fresh.filter(id => !t.includes(id)); return add.length ? [...t, ...add] : t })
  }, [])
  const maybeTip = (id: TipId) => maybeTips([id])
  const tip = tips[0] ?? null
  const toggleTutorial = () => { const on = !tutorial; setTutorial(on); setTutorialState(on) }
  const booted = useRef(false)

  useEffect(() => {
    setMuted(boot.muted)
    // Leaving in the middle of a quota abandons the shift: no pause, as in Tetris
    if (!booted.current && boot.saved?.inRound) { recordRun(boot.saved.run); clearRun() }
    booted.current = true
    return () => stopMusic()
  }, [boot])

  useEffect(() => { if (screen === 'title' || screen === 'payday' || screen === 'over' || screen === 'victory' || screen === 'order') playMusic('shop') }, [screen])

  const toggleMute = () => { const m = !muted; setMutedState(m); setMuted(m); saveMuted(m) }

  const begin = (ministry: string) => {
    sfx('buy')
    const r = newRun(ministry)
    setRun(r); setShop(null); setReport(null); setTicket(null); setNote(null); setAbandoned(false)
    saveRun({ run: r, shop: null, screen: 'order', inRound: false })
    setScreen('order')
    // with the tutorial on, every new run walks you through again
    if (tutorialOn()) { resetTips(); maybeTips(['welcome', 'order']) }
  }
  const resume = () => {
    if (!saved) return
    setRun(saved.run); setShop(saved.shop); setScreen(saved.screen === 'shop' && saved.shop ? 'shop' : 'order'); setSaved(null)
  }
  const clockIn = () => {
    if (!run) return
    if (!tipSeen('controls')) { maybeTip('controls'); setClockAfterTip(true); return }
    startShift()
  }
  const startShift = () => {
    if (!run) return
    const { run: r, note: n } = startQuota(run)
    setRun(r); setNote(n); setTicket(null)
    saveRun({ run: r, shop: null, screen: 'order', inRound: true })
    setRoundKey(k => k + 1)
    setScreen('round')
  }
  const skip = () => {
    if (!run) return
    const { run: r, ticket: t } = skipQuota(run)
    sfx('coin')
    setRun(r); setTicket(t)
    saveRun({ run: r, shop: null, screen: 'order', inRound: false })
  }
  const roundOver = (res: RoundResult) => {
    if (!run) return
    const { run: r, report: rep } = finishQuota(run, res)
    setRun(r); setReport(rep)
    if (!rep.passed) { recordRun(r); clearRun(); setScreen('over'); return }
    saveRun({ run: r, shop: null, screen: 'order', inRound: false })
    setScreen('payday')
    maybeTips(rep.drops.length ? ['payday', 'tool'] : ['payday'])
  }
  const toCommissary = () => {
    if (!run) return
    if (report?.won) { setScreen('victory'); return }
    const s = makeShop(run)
    setShop(s)
    saveRun({ run, shop: s, screen: 'shop', inRound: false })
    setScreen('shop')
    maybeTip('commissary')
  }
  const retire = () => { if (run) { recordRun(run); clearRun() } setScreen('over') }
  const endless = () => { if (!run) return; const r = continueEndless(run); setRun(r); const s = makeShop(r); setShop(s); saveRun({ run: r, shop: s, screen: 'shop', inRound: false }); setScreen('shop') }

  return (
    <div className={`${styles.game} ${screen === 'round' ? styles.playing : ''}`}>
      <div className={styles.topbar}>
        <button className={styles.menuBtn} aria-label="Blog menu" onClick={() => window.postMessage({ type: 'project:menu' }, window.location.origin)}>☰</button>
        <button className={styles.logoSmall} onClick={() => { if (screen !== 'round') setScreen('title') }} disabled={screen === 'round'}>TETR<span>ATRO</span></button>
        {run && screen !== 'title' && <span className={styles.topInfo}>Plan {Math.min(run.plan, 99)} · {run.money}к · Amnesty {run.amnesty}</span>}
        <span className={styles.spacer} />
        {screen !== 'round' && <button className={styles.btnGhost} onClick={() => setHandbook(true)}>Handbook</button>}
        <button className={styles.btnGhost} onClick={toggleMute}>{muted ? 'Sound off' : 'Sound on'}</button>
      </div>

      {screen === 'title' && (
        <div className={styles.title}>
          <div className={styles.slab} aria-hidden="true" />
          <div className={styles.cyr}>НАРОДНАЯ РЕСПУБЛИКА ТЕТРОГРАД</div>
          <h1 className={styles.logo}><span>TETR</span><span className={styles.red}>ATRO</span></h1>
          <p className={styles.pitch}>Tetris with a quota. Hire comrades, survive the Inspectors, fulfil the Plan.</p>
          <div className={styles.crew} aria-hidden="true">
            {(['stamp', 'brick', 'flag', 'shovel', 'coin', 'binoc'] as const).map((r, i) => (
              <Worker key={r} role={r} pose={r === 'flag' ? 'up' : r === 'binoc' ? 'idle' : 'work'} animate speed={[300, 380, 260, 220, 420, 340][i]} size={52}
                shirt={['#4b4f7a', '#3d6fd9', 'r', '#6a5f8a', '#2c2f4a', '#3d6fd9'][i]} hat={['peak', 'c', 'kerchief', 'ush', 'peak', 'peak'][i]} />
            ))}
          </div>
          {saved && (
            <div className={styles.resume}>
              <span>Plan {saved.run.plan} is waiting, {fmt(saved.run.totalProduction)} produced.</span>
              <button className={styles.btnBig} onClick={resume}>Continue</button>
            </div>
          )}
          <h3 className={styles.sectionTitle}>Pick a Ministry to start</h3>
          <div className={styles.ministries}>
            {MINISTRIES.map(m => (
              <button key={m.id} className={styles.ministry} onClick={() => begin(m.id)}>
                <b>{m.name}</b><span>{m.text}</span>
              </button>
            ))}
          </div>
          <div className={styles.titleRow}>
            <button className={`${styles.toggle} ${tutorial ? styles.toggleOn : ''}`} onClick={toggleTutorial} aria-pressed={tutorial}>
              <i />Tutorial tips {tutorial ? 'on' : 'off'}
            </button>
            <button className={styles.btnGhost} onClick={() => setHandbook(true)}>Handbook</button>
            <PlayerRecord />
          </div>
          <details className={`${styles.box} ${styles.boardDetails}`} style={{ marginTop: 16 }}>
            <summary>Honour Board · ДОСКА ПОЧЁТА</summary>
            <Leaderboard limit={10} />
          </details>
        </div>
      )}

      {screen === 'order' && run && (() => {
        const rules = buildRules(run)
        const insp = currentInspector(run)
        return (
          <div className={styles.order}>
            <div className={styles.planTrack}>
              {Array.from({ length: Math.max(8, run.plan) }).map((_, p) => (
                <div key={p} className={styles.planCol}>
                  <span>{p + 1}</span>
                  {[0, 1, 2].map(q => <i key={q} className={`${p + 1 < run.plan || (p + 1 === run.plan && q < run.quota) ? styles.done : ''} ${p + 1 === run.plan && q === run.quota ? styles.now : ''} ${q === 2 ? styles.boss : ''}`} />)}
                </div>
              ))}
            </div>
            <div className={styles.orderCard}>
              <div className={styles.kickerDark}>Work order · Plan {run.plan}{run.endless ? ' · Permanent Revolution' : ''} · НАРЯД</div>
              <h2>{quotaName(run)}: produce {fmt(target(run))}</h2>
              <dl className={styles.dl}>
                <dt>Pieces</dt><dd>{rules.budget}</dd>
                <dt>Burns</dt><dd>{rules.burns}</dd>
                <dt>Gravity</dt><dd>{rules.gravity} <small>(base {baseGravity(run.plan)}{totalPace(run) ? `, brigade Pace +${totalPace(run)}` : ''})</small></dd>
                <dt>Board</dt><dd>{run.board ? 'carried over from the last quota' : 'fresh'} · {rules.cols}×{rules.rows}</dd>
                <dt>Reward</dt><dd>{[3, 4, 5][run.quota]}к + 1к per 3 spare pieces + interest</dd>
                <dt>Toolbelt</dt><dd>{run.tools.length ? run.tools.map(t => TOOL_BY[t].name).join(', ') : 'empty'}</dd>
              </dl>
              <div className={`${styles.inspector} ${run.quota === 2 ? styles.inspectorNow : ''}`}>
                <span className={styles.kicker}>{run.quota === 2 ? 'Inspector on duty' : 'This Plan’s Inspector'}</span>
                <b>{insp.name}</b> {insp.text} <small>Target {fmt(quotaTarget(run.plan, 2))}.</small>
              </div>
              {ticket && <p className={styles.note}>Queue jumped. Ticket: <b>{ticket.name}</b>. {ticket.text}</p>}
              <div className={styles.orderButtons}>
                {run.quota < 2 && <button className={styles.btnGhost} onClick={skip}>Skip the queue (get a Ticket)</button>}
                <button className={styles.btnBig} onClick={clockIn}>Start the shift</button>
              </div>
              <p className={styles.dim}>There is no pause. Once the shift starts, gravity runs until the quota is met or the pieces run out.</p>
            </div>
          </div>
        )
      })()}

      {screen === 'round' && run && (
        <>
          {note && <p className={styles.noteFloat}>{note}</p>}
          <RoundView key={roundKey} run={run} onEnd={roundOver} />
        </>
      )}

      {screen === 'payday' && run && report && (
        <div className={styles.center}>
          <div className={styles.orderCard}>
            <div className={styles.kickerDark}>Payday · ЗАРПЛАТА</div>
            <h2>Quota met{report.planCleared ? `. Plan ${run.plan - 1} fulfilled!` : ''}</h2>
            <div className={styles.payLines}>
              {report.lines.map((l, i) => <div key={i}><span>{l.label}</span><b className={l.amount < 0 ? styles.red : ''}>{l.amount > 0 ? '+' : ''}{l.amount}к</b></div>)}
              <div className={styles.payTotal}><span>Total</span><b>{report.total}к</b></div>
            </div>
            {report.drops.length > 0 && <p className={styles.note}>Tool drop: {report.drops.map(t => TOOL_BY[t].name).join(', ')}.</p>}
            {report.shattered.length > 0 && <p className={styles.dim}>Glass shattered on: {report.shattered.join(', ')}.</p>}
            {report.planCleared && <p className={styles.dim}>New Plan, clean board. {run.amnesty} Amnesty left.</p>}
            <button className={styles.btnBig} onClick={toCommissary}>{report.won ? 'Report to the Ministry' : 'To the Commissary'}</button>
          </div>
        </div>
      )}

      {screen === 'shop' && run && shop && (
        <Shop run={run} shop={shop} onTips={maybeTips}
          onChange={(r, s) => { setRun(r); setShop(s); saveRun({ run: r, shop: s, screen: 'shop', inRound: false }) }}
          onLeave={() => { saveRun({ run, shop: null, screen: 'order', inRound: false }); setScreen('order'); if (run.quota === 2) maybeTip('inspector') }} />
      )}

      {screen === 'victory' && run && (
        <div className={styles.center}>
          <div className={styles.orderCard}>
            <div className={styles.kickerDark}>The Plan is fulfilled · ПЛАН ВЫПОЛНЕН</div>
            <h2>Hero of Labour, comrade!</h2>
            <p>You beat the Inspector of Plan 8 with {fmt(run.totalProduction)} total Production. Retire with honours, or keep going into Permanent Revolution.</p>
            <div className={styles.orderButtons}>
              <button className={styles.btnGhost} onClick={retire}>Retire and file the report</button>
              <button className={styles.btnBig} onClick={endless}>Permanent Revolution →</button>
            </div>
          </div>
        </div>
      )}

      {screen === 'over' && run && (
        <div className={styles.center}>
          <div className={styles.orderCard}>
            <div className={styles.kickerDark}>{run.plan > 8 ? 'Retired with honours' : 'The run is over · КОНЕЦ'}</div>
            <h2>{abandoned ? 'Shift abandoned' : run.plan > 8 ? 'Hero of Labour' : report?.reason === 'topout' ? 'Topped out' : 'Quota missed'}</h2>
            {abandoned && <p className={styles.dim}>You left in the middle of a quota. As in Tetris, there is no pause.</p>}
            <dl className={styles.dl}>
              <dt>Reached</dt><dd>Plan {run.plan}, {quotaName(run)}</dd>
              <dt>Production</dt><dd>{fmt(run.totalProduction)}</dd>
              <dt>Best clear</dt><dd>{fmt(run.bestClear)}</dd>
              <dt>Tetrises</dt><dd>{run.tetrises}</dd>
              <dt>Quotas met</dt><dd>{run.quotasMet}</dd>
            </dl>
            <SubmitRun run={run} />
            <h3 className={styles.sectionTitle}>Honour Board</h3>
            <Leaderboard limit={10} />
            <button className={styles.btnBig} onClick={() => { setRun(null); setScreen('title') }}>New run</button>
          </div>
        </div>
      )}
      {tip && <TipCard key={tip} id={tip} onClose={skipped => {
        const was = tip
        setTips(t => (skipped ? [] : t.slice(1)))
        if ((was === 'controls' || skipped) && clockAfterTip) { setClockAfterTip(false); startShift() }
      }} />}
      {handbook && <Handbook onClose={() => setHandbook(false)} />}
    </div>
  )
}
