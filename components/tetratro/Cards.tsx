import React from 'react'
import {
  BANES, COMRADE_BY, KIND_INFO, LAUNCHES, CLEARS, POSTER_BY, RANK_NAME, SECRET_BY, TOOL_BY, VOUCHER_BY, paceOf,
  type ComradeInst,
} from '../../lib/tetratro/content'
import type { Offer, RunState } from '../../lib/tetratro/run'
import { portrait } from '../../lib/tetratro/workers'
import styles from './Tetratro.module.css'

interface CardShell { price?: number; action?: React.ReactNode; disabledNote?: string | null; fired?: boolean; small?: boolean }

export function ComradeCard({ inst, id, price, action, disabledNote, fired, small }: CardShell & { inst?: ComradeInst; id: string }) {
  const d = COMRADE_BY[id]
  const fake: ComradeInst = inst ?? { uid: 'x', id, state: {} }
  const pace = paceOf(fake)
  const bane = d.bane ? BANES[d.bane] : null
  const cleared = inst?.baneCleared
  const extra = id === 'planner' && inst?.state.k ? ` Now ×${1 + 0.25 * inst.state.k}.` : id === 'snowplough' && inst?.state.bonus ? ` Now +${inst.state.bonus}.` : ''
  return (
    <article className={`${styles.card} ${styles['r' + d.rank]} ${fired ? styles.fired : ''} ${small ? styles.cardSmall : ''}`}>
      <div className={styles.slant} />
      <div className={styles.cardTop}><span>{RANK_NAME[d.rank]}</span>{d.cat !== RANK_NAME[d.rank] && <span>{d.cat}</span>}</div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.portrait} src={portrait(d.name, d.role, d.rank === 'L' ? 'up' : 'idle')} alt="" />
      <h4>{d.name}</h4>
      <p className={styles.boon}>▲ {d.boon}{extra}</p>
      {bane ? (
        <p className={`${styles.bane} ${cleared ? styles.baneCleared : ''}`}>▼ <b>{bane.name}.</b> {bane.text}{cleared ? ' (rehabilitated)' : ''}</p>
      ) : <p className={styles.noBane}>No bane</p>}
      {pace > 0 && <p className={styles.pace}>PACE +{pace} · gravity</p>}
      {!small && <p className={styles.kindLine}><span className={`${styles.kindBadge} ${styles.kb_comrade}`}>Comrade</span> {KIND_INFO.comrade.short}</p>}
      <div className={styles.cardFoot}><span>{price !== undefined ? (price === 0 ? 'FREE' : `${price}к`) : ''}</span><span>COMRADE</span></div>
      {action}
      {disabledNote && <div className={styles.cardNote}>{disabledNote}</div>}
    </article>
  )
}

function SimpleCard({ kind, top, title, text, price, action, disabledNote, num }: CardShell & { kind: string; top: string; title: string; text: string; num?: string }) {
  return (
    <article className={`${styles.card} ${styles['k' + kind]}`}>
      <div className={styles.slant} />
      <div className={styles.cardTop}><span>{top}</span></div>
      {num && <div className={styles.cardNum}>{num}</div>}
      <h4>{title}</h4>
      <p className={styles.boon}>{text}</p>
      <p className={styles.kindLine}><span className={`${styles.kindBadge} ${styles['kb_' + kind.toLowerCase()]}`}>{KIND_INFO[kind.toLowerCase()].name}</span> {KIND_INFO[kind.toLowerCase()].short}</p>
      <div className={styles.cardFoot}><span>{price !== undefined ? (price === 0 ? 'FREE' : `${price}к`) : ''}</span><span>{kind.toUpperCase()}</span></div>
      {action}
      {disabledNote && <div className={styles.cardNote}>{disabledNote}</div>}
    </article>
  )
}

export function OfferCard({ offer, run, ...shell }: CardShell & { offer: Offer; run: RunState }) {
  switch (offer.kind) {
    case 'comrade': return <ComradeCard id={offer.id} {...shell} />
    case 'poster': { const p = POSTER_BY[offer.id]; return <SimpleCard kind="Poster" top="Poster" num={p.num} title={p.name} text={p.text} {...shell} /> }
    case 'launch': {
      const l = LAUNCHES.find(x => x.name === offer.id)!
      const lv = run.levels[l.clears[0]]
      const c = CLEARS[l.clears[0]]
      return <SimpleCard kind="Launch" top={`Launch · lvl ${lv} → ${lv + (run.brigade.some(b => b.id === 'cosmonaut') ? 2 : 1)}`} title={l.name} text={`Levels up ${l.clears.length > 1 ? 'all T-Spins' : c.name}: +${c.lc} Bricks, +${c.lm} Zeal.`} {...shell} />
    }
    case 'tool': { const t = TOOL_BY[offer.id]; return <SimpleCard kind="Tool" top="Tool · toolbelt" title={t.name} text={t.text} {...shell} /> }
    case 'secret': { const s = SECRET_BY[offer.id]; return <SimpleCard kind="Secret" top="State Secret" title={s.name} text={s.text} {...shell} /> }
    case 'voucher': { const v = VOUCHER_BY[offer.id]; return <SimpleCard kind="Voucher" top="Voucher" title={v.name} text={v.text} {...shell} /> }
  }
}
