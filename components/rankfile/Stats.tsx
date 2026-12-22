import { useState } from 'react'
import { LEVELS, UNITS } from '../../lib/rankfile/levels'
import { dayKey, dayStat, GOALS, levelStat, MAX_FREEZES, REVIEW_DONE, streakOf, runKey, secondsFor, shiftDay, squareName, type Profile } from '../../lib/rankfile/profile'
import Crest, { roman, TIERS, tierFor } from './Crest'
import { prettyCode } from '../../lib/rankfile/storage'
import type { SyncStatus } from '../../lib/rankfile/sync'
import Icon, { type IconName } from './Icons'
import Achievements from './Achievements'
import { dueReviews, SKILLS, type Skill } from '../../lib/rankfile/review'
import styles from './RankFile.module.css'

/** The next round number at or above v (1, 2, 2.5, 5 × a power of ten), so axis ticks read cleanly */
function niceCeil(v: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= v - 1e-9) ?? 10 * p
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`
const pct = (x: number) => `${Math.round(x * 100)}%`
const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const weekday = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' })

/** A small one-measure chart over the last N days, with a hover readout (bars or a line with gaps) */
function DayChart({ days, values, kind, color, fmt, max, title }: {
  days: string[]
  values: (number | null)[]
  kind: 'bar' | 'line'
  color: string
  fmt: (v: number) => string
  max?: number
  title: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 340, H = 150, padL = 34, padB = 18, padT = 10
  const top = niceCeil(Math.max(max ?? 0, ...values.map(v => v ?? 0), 1e-9))
  const n = values.length
  const bw = (W - padL) / n
  const x = (k: number) => padL + bw * k + bw / 2
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / top)
  const ticks = [0, top / 2, top]
  const segs: string[] = []
  let cur = ''
  values.forEach((v, k) => {
    if (v === null) { if (cur) segs.push(cur); cur = ''; return }
    cur += `${cur ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`
  })
  if (cur) segs.push(cur)
  const hv = hover !== null ? values[hover] : null
  return (
    <figure className={styles.chart}>
      <figcaption>
        <span>{title}</span>
        <b>{hover !== null ? `${shortDay(days[hover])}: ${hv === null ? 'no practice' : fmt(hv)}` : ''}</b>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
        {ticks.map((t, k) => (
          <g key={k}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" className={styles.axis}>{fmt(t)}</text>
          </g>
        ))}
        {[0, Math.floor(n / 2), n - 1].map(k => (
          <text key={k} x={x(k)} y={H - 4} textAnchor="middle" className={styles.axis}>{k === n - 1 ? 'today' : shortDay(days[k])}</text>
        ))}
        {kind === 'bar' && values.map((v, k) => v ? (
          <path key={k} fill={color} opacity={hover === null || hover === k ? 1 : 0.55}
            d={`M${x(k) - bw * 0.34},${y(0)}V${y(v) + 4}q0,-4 4,-4H${x(k) + bw * 0.34 - 4}q4,0 4,4V${y(0)}Z`} />
        ) : null)}
        {kind === 'line' && segs.map((d, k) => <path key={k} d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)}
        {kind === 'line' && values.map((v, k) => v !== null
          ? <circle key={k} cx={x(k)} cy={y(v)} r={hover === k ? 5 : 4} fill={color} stroke="var(--rf-panel)" strokeWidth={2} /> : null)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} className={styles.crosshair} />}
        {values.map((_, k) => (
          <rect key={k} x={padL + bw * k} y={0} width={bw} height={H} fill="transparent" onMouseEnter={() => setHover(k)} onClick={() => setHover(k)} />
        ))}
      </svg>
    </figure>
  )
}

export default function Stats({ profile, code, sync, initial = 'Overview', onPractice, onBack, onDrill, onGoal, onUseCode }: {
  profile: Profile
  code: string
  sync: SyncStatus
  initial?: string
  onPractice: () => void
  onBack: () => void
  onDrill: () => void
  onGoal: (g: number) => void
  onUseCode: (raw: string) => Promise<string | null>
}) {
  const today = dayKey()
  const { days: streak, best, freezes, frozen, progress } = streakOf(profile, today)
  const last30 = Array.from({ length: 30 }, (_, k) => shiftDay(today, k - 29))
  const stats30 = last30.map(d => dayStat(profile, d))
  const week = stats30.slice(-7)
  const wTot = week.reduce((s, d) => s + d.tot, 0), wOk = week.reduce((s, d) => s + d.ok, 0), wMs = week.reduce((s, d) => s + d.ms, 0)
  const todayStat = dayStat(profile, today)
  const lessons = profile.days.reduce((s, d) => s + d.n, 0)

  // calendar: 18 weeks ending this week, Monday first
  const weeks = 18
  const dow = (new Date().getDay() + 6) % 7
  const calStart = shiftDay(today, -dow - (weeks - 1) * 7)
  const cal = Array.from({ length: weeks * 7 }, (_, k) => shiftDay(calStart, k))
  const level = (xp: number) => (xp <= 0 ? 0 : xp < profile.goal / 2 ? 1 : xp < profile.goal ? 2 : xp < profile.goal * 2 ? 3 : 4)

  // squares
  const [view, setView] = useState<'w' | 'b'>('w')
  const [measure, setMeasure] = useState<'acc' | 'speed'>('acc')
  const [hoverSq, setHoverSq] = useState<number | null>(null)
  const sq = profile.sq
  const info = (i: number) => {
    const n = sq.ok[i] + sq.bad[i]
    return { n, acc: n ? sq.ok[i] / n : null, avg: n ? sq.ms[i] / n : null }
  }
  const order = Array.from({ length: 64 }, (_, k) => {
    const row = Math.floor(k / 8), col = k % 8
    return view === 'w' ? (7 - row) * 8 + col : row * 8 + (7 - col)
  })
  const weakest = Array.from({ length: 64 }, (_, i) => ({ i, ...info(i) }))
    .filter(s => s.n >= 2)
    .sort((a, b) => (a.acc! - b.acc!) || (b.avg! - a.avg!))
    .slice(0, 5)
  const cellColor = (i: number) => {
    const { n, acc, avg } = info(i)
    if (!n) return undefined
    // one hue, more ink = more work needed
    const need = measure === 'acc' ? 1 - acc! : Math.min(1, Math.max(0, (avg! - 1200) / 5000))
    const base = measure === 'acc' ? '255,77,141' : '51,183,245'
    return `rgba(${base},${(0.12 + need * 0.88).toFixed(2)})`
  }
  const hi = hoverSq !== null ? info(hoverSq) : null

  const [codeInput, setCodeInput] = useState('')
  const [codeMsg, setCodeMsg] = useState<string | null>(null)
  const [section, setSection] = useState(initial)
  const [copied, setCopied] = useState(false)

  return (
    <div className={`${styles.stats} ${styles.enter}`}>
      <div className={styles.statsHead}>
        <button className={styles.iconBtn} onClick={onBack} aria-label="Back to the path"><Icon name="back" /></button>
        <h1>Your progress</h1>
      </div>

      <div className={styles.tabs} role="group" aria-label="Progress sections">
        {['Overview', 'Trends', 'Weak spots', 'Awards', 'Levels', 'Goal & code'].map(label => (
          <button key={label} aria-pressed={section === label} data-on={section === label || undefined}
            onClick={event => {
              event.currentTarget.closest('.' + styles.game)?.scrollTo(0, 0)
              setSection(label)
            }}>{label}</button>
        ))}
      </div>

      {section === 'Overview' && (<>
        <div className={styles.tiles}>
          <div className={styles.tile} style={{ ['--tile' as string]: '#ff7a1a' }}><span>Streak</span><b><Icon name="flame" style={{ color: '#ff7a1a' }} /> {streak}</b><small>best {best} day{best === 1 ? '' : 's'}</small></div>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-sun)' }}><span>Today</span><b>{todayStat.xp} XP</b><small>goal {profile.goal}</small></div>
          <div className={styles.tile} style={{ ['--tile' as string]: '#8fd14f' }}><span>Total</span><b>{profile.xp.toLocaleString('en-GB')} XP</b><small>{lessons} lesson{lessons === 1 ? '' : 's'}</small></div>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-mint)' }}><span>Accuracy · 7 days</span><b>{wTot ? pct(wOk / wTot) : '–'}</b><small>{wTot} answers</small></div>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-sky)' }}><span>Avg. time · 7 days</span><b>{wTot ? secs(wMs / wTot) : '–'}</b><small>per answer</small></div>
        </div>

        <section className={`${styles.card} ${styles.freezes}`}>
          <span aria-hidden="true">{Array.from({ length: MAX_FREEZES }, (_, k) => <Icon key={k} name="snow" data-on={k < freezes ? '1' : undefined} />)}</span>
          <div>
            <h3>{freezes ? `${freezes} streak freeze${freezes > 1 ? 's' : ''} ready` : 'Streak freezes'}</h3>
            <p className={styles.dim}>Practise seven days in a row to earn one. It covers a missed day by itself. {freezes < MAX_FREEZES ? `${7 - progress} more day${7 - progress === 1 ? '' : 's'} to the next.` : 'Two is the most you can keep.'}</p>
          </div>
        </section>

        <section className={styles.card}>
          <h3>Practice calendar</h3>
          <div className={styles.calendar} style={{ gridTemplateColumns: `auto repeat(${weeks}, 1fr)` }}>
            {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, r) => <span key={'l' + r} className={styles.calLabel} style={{ gridRow: r + 1, gridColumn: 1 }}>{d}</span>)}
            {cal.map((d, k) => {
              const s = dayStat(profile, d)
              const future = d > today
              return (
                <span key={d} className={styles.calCell} data-l={future ? 'f' : level(s.xp)} data-frozen={frozen.includes(d) ? '1' : undefined} data-today={d === today ? '1' : undefined}
                  style={{ gridRow: (k % 7) + 1, gridColumn: Math.floor(k / 7) + 2 }}
                  title={future ? '' : frozen.includes(d) ? `${weekday(d)} ${shortDay(d)}: covered by a streak freeze` : `${weekday(d)} ${shortDay(d)}: ${s.xp} XP${s.n ? `, ${s.n} lesson${s.n === 1 ? '' : 's'}` : ''}`} />
              )
            })}
          </div>
          <div className={styles.calKey}><span>less</span>{[0, 1, 2, 3, 4].map(l => <span key={l} className={styles.calCell} data-l={l} />)}<span>more · darkest = twice your goal</span></div>
        </section>
      </>)}
      {section === 'Trends' && (<>
        <div className={styles.chartGrid}>
          <section className={styles.card}>
            <DayChart title="XP per day" days={last30} values={stats30.map(d => d.xp)} kind="bar" color="#ffb020" fmt={v => `${Math.round(v)}`} max={profile.goal} />
          </section>
          <section className={styles.card}>
            <DayChart title="Average answer time (lower is better)" days={last30} values={stats30.map(d => (d.tot ? d.ms / d.tot : null))} kind="line" color="#33b7f5" fmt={v => secs(v)} max={SECONDS_MAX} />
          </section>
          <section className={styles.card}>
            <DayChart title="Accuracy" days={last30} values={stats30.map(d => (d.tot ? d.ok / d.tot : null))} kind="line" color="#3fe08a" fmt={pct} max={1} />
          </section>
        </div>
      </>)}
      {section === 'Weak spots' && (<>
        <Skills profile={profile} today={today} onPractice={onPractice} />
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h3>Squares</h3>
            <div className={styles.seg}>
              <button data-on={measure === 'acc' ? '1' : undefined} onClick={() => setMeasure('acc')}>Mistakes</button>
              <button data-on={measure === 'speed' ? '1' : undefined} onClick={() => setMeasure('speed')}>Slowness</button>
            </div>
            <div className={styles.seg}>
              <button data-on={view === 'w' ? '1' : undefined} onClick={() => setView('w')}>White</button>
              <button data-on={view === 'b' ? '1' : undefined} onClick={() => setView('b')}>Black</button>
            </div>
          </div>
          <button className={styles.btn} onClick={onDrill}>Drill my weak squares</button>
          <div className={styles.heatWrap}>
            <div className={styles.heat} onMouseLeave={() => setHoverSq(null)}>
              {order.map(i => (
                <button key={i} className={styles.heatCell} data-dark={((i % 8) + Math.floor(i / 8)) % 2 === 0 ? '1' : undefined}
                  onMouseEnter={() => setHoverSq(i)} onClick={() => setHoverSq(i)} aria-label={squareName(i)}>
                  <span className={styles.heatInk} style={{ background: cellColor(i) }} />
                  <span className={styles.heatName}>{squareName(i)}</span>
                </button>
              ))}
            </div>
            <div className={styles.heatSide}>
              <p className={styles.heatReadout}>
                {hoverSq === null ? <span className={styles.dim}>Select a square for its record. The deeper the colour, the more it needs work.</span>
                  : hi && hi.n ? <><b>{squareName(hoverSq)}</b> · {sq.ok[hoverSq]} of {hi.n} right · {secs(hi.avg!)} average</>
                    : <><b>{squareName(hoverSq)}</b> · not asked yet</>}
              </p>
              {weakest.length > 0 && (
                <>
                  <h4>Weakest so far</h4>
                  <ol className={styles.weakList}>
                    {weakest.map(w => <li key={w.i}><code>{squareName(w.i)}</code> {pct(w.acc!)} · {secs(w.avg!)}</li>)}
                  </ol>
                </>
              )}
            </div>
          </div>
        </section>
      </>)}
      {section === 'Awards' && (<>
        <Achievements have={profile.ach} />
      </>)}
      {section === 'Levels' && (<>
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h3>Prestige</h3>
            <span className={styles.dim}>{profile.prestige ? `${roman(profile.prestige)} · ${tierFor(profile.prestige).name} · ${secondsFor(profile.prestige)}s clock` : 'Finish every level to prestige'}</span>
          </div>
          <div className={styles.tierRow}>
            {TIERS.slice(1).map((t, k) => (
              <div key={t.name} className={styles.tierItem} data-reached={profile.prestige >= k + 1 ? '1' : undefined}>
                <Crest prestige={k + 1} size={58} />
                <span>{t.name}</span>
                <small>{secondsFor(k + 1)}s</small>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.card}>
          <h3>Levels{profile.prestige ? ` · run ${profile.prestige + 1}` : ''}</h3>
          <ul className={styles.levelList}>
            {LEVELS.map(l => {
              const s = levelStat(profile, runKey(l.id, profile.prestige))
              const u = UNITS[l.unit - 1]
              return (
                <li key={l.id} style={{ ['--unit' as string]: u.color }}>
                  <span className={styles.levelDot}><Icon name={l.icon as IconName} /></span>
                  <span>{l.n}. {l.title}</span>
                  <span className={styles.levelStars}>{[1, 2, 3].map(k => <Icon key={k} name="star" className={k <= s.stars ? styles.starOn : styles.starOff} />)}</span>
                  <span className={styles.dim}>{s.plays ? `${s.plays} play${s.plays === 1 ? '' : 's'} · best ${s.best} XP` : ''}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </>)}
      {section === 'Goal & code' && (<>
        <div className={styles.chartGrid}>
          <section className={styles.card}>
            <h3>Daily goal</h3>
            <p className={styles.dim}>How much XP makes a good day. The streak only needs one finished lesson.</p>
            <div className={styles.seg}>
              {GOALS.map(g => <button key={g} data-on={profile.goal === g ? '1' : undefined} onClick={() => onGoal(g)}>{g} XP</button>)}
            </div>
          </section>
          <section className={styles.card}>
            <h3>Your code</h3>
            <p className={styles.dim}>
              Progress is saved {sync === 'synced' ? 'online' : sync === 'syncing' ? 'online (syncing…)' : 'in this browser'} under this code. Type it on another device to continue there.
            </p>
            <div className={styles.codeRow}>
              <code className={styles.code}>{prettyCode(code)}</code>
              <button className={styles.btnGhost} onClick={() => { void navigator.clipboard?.writeText(prettyCode(code)); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <form className={styles.codeRow} onSubmit={async e => { e.preventDefault(); setCodeMsg('Looking it up…'); setCodeMsg(await onUseCode(codeInput)) }}>
              <input className={styles.input} value={codeInput} onChange={e => setCodeInput(e.target.value)} placeholder="Code from another device" aria-label="Code from another device" />
              <button className={styles.btnGhost} type="submit" disabled={!codeInput.trim()}>Use</button>
            </form>
            {codeMsg && <p className={styles.dim}>{codeMsg}</p>}
            {sync === 'offline' && <p className={styles.dim}>The server can’t be reached right now: progress is kept here and sent next time.</p>}
          </section>
        </div>
      </>)}
    </div>
  )
}

/** Accuracy per kind of notation, and the prompts waiting to be asked again */
function Skills({ profile, today, onPractice }: { profile: Profile; today: string; onPractice: () => void }) {
  const rows = (Object.keys(SKILLS) as Skill[]).filter(k => profile.skills[k])
    .map(k => { const { ok, bad } = profile.skills[k]; return { k, n: ok + bad, acc: ok / Math.max(1, ok + bad) } })
    .sort((a, b) => a.acc - b.acc)
  const due = dueReviews(profile, today).length
  const learning = profile.review.filter(r => r.box < REVIEW_DONE).length
  const learned = profile.review.length - learning
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3>Kinds of notation</h3>
        <button className={`${styles.btn} ${styles.btnSmall}`} onClick={onPractice}>{due ? `Retry ${due} missed` : 'Practise'}</button>
      </div>
      <p className={styles.dim}>
        {learning ? `${learning} missed prompt${learning === 1 ? '' : 's'} on the way back${learned ? `, ${learned} learned` : ''}. ` : ''}
        A prompt you miss returns the next day, then after 3, 7 and 16 days as you get it right.
      </p>
      {rows.length ? (
        <ul className={styles.skills}>
          {rows.map(({ k, n, acc }) => (
            <li key={k}>
              <span>{SKILLS[k].name} <code>{SKILLS[k].example}</code></span>
              <span className={styles.skillBar}><i style={{ width: pct(acc) }} /></span>
              <b>{pct(acc)}</b><small className={styles.dim}>{n} answer{n === 1 ? '' : 's'}</small>
            </li>
          ))}
        </ul>
      ) : <p>Finish a lesson with moves in it to see how each kind is going.</p>}
    </section>
  )
}

const SECONDS_MAX = 10000
