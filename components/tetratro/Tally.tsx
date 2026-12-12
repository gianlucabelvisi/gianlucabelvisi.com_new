import React, { useEffect, useMemo, useState } from 'react'
import { BANES, COMRADE_BY, comradeFx, FX_INFO, type ComradeInst } from '../../lib/tetratro/content'
import type { ScoreStep } from '../../lib/tetratro/types'
import { sfx } from '../../lib/tetratro/audio'
import Worker from './Worker'
import type { AvatarSpec } from '../../lib/tetratro/avatar'
import styles from './Tetratro.module.css'

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

/** "+4 Zeal", "×2 Zeal", "+20 Bricks", "25 × 2" */
export function stepValue(st: ScoreStep): string {
  const sign = (n: number) => (n < 0 ? `−${Math.abs(n)}` : `+${n}`)
  switch (st.kind) {
    case 'base': return st.base ? `${st.base[0]} × ${st.base[1]}` : ''
    case 'chips': return `${sign(st.amount)} Bricks`
    case 'add': return `${sign(st.amount)} Zeal`
    case 'mul': return `×${st.amount} Zeal`
    case 'note': return ''
  }
}

export interface TallyView {
  name: string
  chips: number
  mult: number
  /** the step being shown, null once the total slams in */
  step: ScoreStep | null
  trail: ScoreStep[]
  total: number | null
  perfect: boolean
  k: number
}

/**
 * The score freeze: the world stops for a moment and the clear's score is built in the middle of the board,
 * Balatro-style. Base Bricks × Zeal, then every card in order (its face, what it added), then the slam.
 */
export function ScoreStage({ view, brigade, variant = 'panel' }: { view: TallyView; brigade: ComradeInst[]; variant?: 'panel' | 'strip' }) {
  const st = view.step
  const inst = st?.uid ? brigade.find(b => b.uid === st.uid) : undefined
  const d = inst ? COMRADE_BY[inst.id] : undefined
  const cls = !st ? '' : st.bane ? styles.ssBane : st.kind === 'mul' ? styles.ssMul : st.kind === 'add' ? styles.ssAdd : st.kind === 'chips' ? styles.ssChips : ''
  const strip = variant === 'strip'
  return (
    <div className={`${styles.scoreStage} ${strip ? styles.ssStrip : styles.ssPanel}`} aria-live="polite">
      <div className={styles.ssName}>{view.name}</div>
      <div className={styles.ssEq}>
        <b key={`c${view.k}`} className={`${styles.ssC} ${st && (st.kind === 'chips' || st.kind === 'base') ? styles.ssPop : ''}`}>{fmt(view.chips)}</b>
        <i>×</i>
        <b key={`m${view.k}`} className={`${styles.ssM} ${st && (st.kind === 'add' || st.kind === 'mul' || st.kind === 'base') ? styles.ssPop : ''}`}>{+view.mult.toFixed(2)}</b>
      </div>
      {view.total === null ? (
        st && (
          <div key={view.k} className={`${styles.ssCard} ${cls}`}>
            {d && inst ? <Worker role={d.role} outfit={d.outfit} pose={st.bane ? 'sad' : 'up'} t={view.k} size={strip ? 28 : 36} /> : <span className={styles.ssIcon}>{st.group === 'combo' ? '⛓' : st.group === 'upgrades' ? '▣' : st.group === 'bonus' ? '★' : '▤'}</span>}
            <span className={styles.ssWho}>
              <b>{d ? d.name.replace(/^The /, '') : st.label}</b>
              {!strip && <small>{d ? (st.bane ? `▼ ${BANES[d.bane]?.name ?? 'Bane'}` : `▲ ${FX_INFO[comradeFx(d.id)].name}`) : st.kind === 'base' ? 'base score' : st.kind === 'note' ? '' : ({ clear: 'line clear', combo: 'combo', upgrades: 'Poster upgrade', bonus: 'bonus' } as Record<string, string>)[st.group ?? ''] ?? 'bonus'}</small>}
            </span>
            {st.kind !== 'note' && <em>{stepValue(st)}</em>}
          </div>
        )
      ) : (
        <div key={`t${view.k}`} className={styles.ssTotal}>= {fmt(view.total)}{view.perfect && <small>Perfect clear</small>}</div>
      )}
      {!strip && (
        <ol className={styles.ssTrail}>
          {view.trail.slice(-5).map((s, i) => <li key={i} className={s.bane ? styles.red : ''}><span>{s.label}</span><span>{stepValue(s)}</span></li>)}
        </ol>
      )}
    </div>
  )
}

interface Row { key: string; name: string; sub?: string; inst?: ComradeInst; value: number }

/**
 * The shift ledger at the whistle: where every kopek of Production came from, row by row, filling a bar
 * up to (and past) the quota line. Comrades who did nothing this shift are listed too, at 0.
 */
export function Ledger({ ledger, brigade, clears, score, target, passed, reason, onDone, me }: {
  ledger: Record<string, number>; brigade: ComradeInst[]; clears: number; score: number; target: number
  passed: boolean; reason: string; onDone: () => void; me?: { name: string; avatar: AvatarSpec | null }
}) {
  const rows: Row[] = useMemo(() => ([
    { key: 'clear', name: 'Line clears', sub: `${clears} clear${clears === 1 ? '' : 's'}: base + cells`, value: ledger.clear ?? 0 },
    { key: 'upgrades', name: 'Poster upgrades', sub: 'upgraded cells', value: ledger.upgrades ?? 0 },
    { key: 'combo', name: 'Combos', sub: 'consecutive clears', value: ledger.combo ?? 0 },
    ...brigade.map(c => ({ key: c.uid, name: COMRADE_BY[c.id]?.name.replace(/^The /, '') ?? c.id, sub: FX_INFO[comradeFx(c.id)].name, inst: c, value: ledger[c.uid] ?? 0 })),
    { key: 'bonus', name: 'Back-to-back, perfect, Red Flag', value: ledger.bonus ?? 0 },
  ] as Row[]).filter(r => r.inst || r.value !== 0), [ledger, brigade, clears])
  const [shown, setShown] = useState(0)
  const done = shown >= rows.length
  useEffect(() => {
    if (done) { sfx(passed ? 'pass' : 'top'); return }
    const t = setTimeout(() => { setShown(n => n + 1); sfx(rows[shown]?.value ? 'step' : 'tick', shown) }, shown === 0 ? 350 : 420)
    return () => clearTimeout(t)
  }, [shown, done, passed, rows])
  const running = rows.slice(0, shown).reduce((a, r) => a + r.value, 0)
  const max = Math.max(target, score, 1) * 1.08
  const over = passed && score > target ? Math.round((score / target - 1) * 100) : 0
  return (
    <div className={styles.ledgerBack} onClick={() => { if (!done) setShown(rows.length) }}>
      <div className={styles.ledger} role="dialog" aria-label="Shift ledger">
        <div className={styles.ledgerHead}>
          {me?.avatar && <Worker role={me.avatar.item} avatar={me.avatar} pose={done ? (passed ? 'up' : 'sad') : 'idle'} t={shown} size={44} />}
          <div>
            <div className={styles.kickerDark}>Shift ledger{me?.name ? ` · ${me.name}` : ''} · ВЕДОМОСТЬ</div>
            <h3>{reason === 'topout' ? 'Topped out' : 'The whistle'}</h3>
          </div>
        </div>
        <ol className={styles.ledgerRows}>
          {rows.map((r, i) => (
            <li key={r.key} className={`${i < shown ? styles.lrIn : ''} ${r.value < 0 ? styles.lrNeg : ''} ${r.inst && r.value === 0 ? styles.lrZero : ''}`}>
              <span className={styles.lrFace}>{r.inst ? <Worker role={COMRADE_BY[r.inst.id]?.role ?? 'none'} outfit={COMRADE_BY[r.inst.id]?.outfit} pose={r.value > 0 ? 'up' : 'idle'} t={0} size={28} /> : <i>{r.key === 'combo' ? '⛓' : r.key === 'upgrades' ? '▣' : r.key === 'bonus' ? '★' : '▤'}</i>}</span>
              <span className={styles.lrName}><b>{r.name}</b>{r.sub && <small>{r.inst && r.value === 0 ? 'did nothing this shift' : r.sub}</small>}</span>
              <span className={styles.lrVal}>{r.value > 0 ? '+' : r.value < 0 ? '−' : ''}{fmt(Math.abs(r.value))}</span>
            </li>
          ))}
        </ol>
        <div className={styles.ledgerBar}>
          <i style={{ width: `${Math.min(100, (Math.max(0, running) / max) * 100)}%` }} className={running >= target ? styles.lbMet : ''} />
          <span className={styles.ledgerQuota} style={{ left: `${(target / max) * 100}%` }}><b>Quota {fmt(target)}</b></span>
        </div>
        <div className={styles.ledgerTotal}>
          <span>Production</span>
          <b className={done ? (passed ? styles.gold : styles.red) : ''}>{fmt(running)}</b>
        </div>
        {done && (
          <>
            <p className={`${styles.ledgerVerdict} ${passed ? styles.gold : styles.red}`}>
              {passed ? `${over ? `Quota met · +${over}% overproduction` : 'Quota met'}${reason === 'topout' ? ' · the shift ended early' : ''}` : reason === 'topout' ? 'Topped out: the run is over' : 'Quota missed: the run is over'}
            </p>
            <button className={styles.btnBig} onClick={e => { e.stopPropagation(); onDone() }} autoFocus>{passed ? 'To payday →' : 'Continue'}</button>
          </>
        )}
      </div>
    </div>
  )
}
