import React, { useEffect, useRef } from 'react'
import {
  BANES, COMRADE_BY, FX_INFO, KIND_INFO, LAUNCHES, CLEARS, POSTER_BY, RANK_NAME, SECRET_BY, TAG_INFO, TOOL_BY, VOUCHER_BY, comradeFx, offerTags, paceOf,
  type ComradeInst, type PosterEffect, type Tag,
} from '../../lib/tetratro/content'
import type { Offer, RunState } from '../../lib/tetratro/run'
import { lookFor } from '../../lib/tetratro/workers'
import { ICON_FOR } from '../../lib/tetratro/icons'
import { drawBoardCell } from '../../lib/tetratro/render'
import { PAINTS } from '../../lib/tetratro/pieces'
import Worker, { PixelIcon } from './Worker'
import styles from './Tetratro.module.css'

/**
 * Cards, one look per kind so you can tell them apart at a glance:
 * comrades are personnel files, Posters are framed propaganda, Launches are night-sky mission cards,
 * Tools are riveted steel plates, Vouchers are perforated ration tickets, State Secrets are sealed dossiers.
 */
interface CardShell { price?: number; action?: React.ReactNode; disabledNote?: string | null; fired?: boolean; small?: boolean; ribbon?: string | null; order?: number }

const priceLabel = (price?: number) => (price === undefined ? '' : price === 0 ? 'FREE' : `${price}к`)

/** Coloured play-style tags: cards that share one work together */
export function Tags({ tags }: { tags: Tag[] }) {
  if (!tags.length) return null
  return <div className={styles.tags}>{tags.map(t => <span key={t} style={{ background: TAG_INFO[t].color }}>{TAG_INFO[t].name}</span>)}</div>
}
function Ribbon({ text }: { text?: string | null }) {
  return text ? <div className={styles.ribbon}>★ {text}</div> : null
}

function KindLine({ kind }: { kind: string }) {
  return <p className={styles.kindLine}><span className={`${styles.kindBadge} ${styles['kb_' + kind]}`}>{KIND_INFO[kind].name}</span> {KIND_INFO[kind].short}</p>
}

export function ComradeCard({ inst, id, price, action, disabledNote, fired, small, ribbon, order }: CardShell & { inst?: ComradeInst; id: string }) {
  const d = COMRADE_BY[id]
  const fake: ComradeInst = inst ?? { uid: 'x', id, state: {} }
  const pace = paceOf(fake)
  const bane = d.bane ? BANES[d.bane] : null
  const cleared = inst?.baneCleared
  const extra = id === 'planner' && inst?.state.k ? ` Now ×${1 + 0.25 * inst.state.k}.` : id === 'snowplough' && inst?.state.bonus ? ` Now +${inst.state.bonus}.` : ''
  const look = lookFor(d.name)
  return (
    <article className={`${styles.card} ${styles.cComrade} ${styles['r' + d.rank]} ${fired ? styles.fired : ''} ${small ? styles.cardSmall : ''}`}>
      <div className={styles.slant} />
      <Ribbon text={ribbon} />
      {order !== undefined && <div className={styles.orderNo}>{order}</div>}
      <div className={styles.cardTop}><span>{RANK_NAME[d.rank]}</span><span className={`${styles.fx} ${styles['fx_' + comradeFx(id)]}`}>{FX_INFO[comradeFx(id)].name}</span></div>
      <Worker role={d.role} outfit={d.outfit} pose={d.role === 'flag' || d.role === 'hammer' || d.role === 'stamp' ? 'work' : 'idle'} shirt={look.shirt} hat={look.hat} size={48} animate speed={300 + (d.name.length % 5) * 40} className={styles.portrait} />
      <h4>{d.name}</h4>
      <p className={styles.boon}><b className={styles.boonWord}>▲ Boon</b> {d.boon}{extra}</p>
      {bane ? (
        <p className={`${styles.bane} ${cleared ? styles.baneCleared : ''}`}><b className={styles.baneWord}>▼ Bane</b> {bane.text} <small>({bane.name}{cleared ? ', rehabilitated' : ''})</small></p>
      ) : <p className={styles.noBane}>No bane</p>}
      {pace > 0 && <p className={styles.pace}>Also: pieces fall faster (gravity +{pace})</p>}
      <Tags tags={offerTags('comrade', id)} />
      {!small && <KindLine kind="comrade" />}
      <div className={styles.cardFoot}><span>{priceLabel(price)}</span><span>Personnel file</span></div>
      {action}
      {disabledNote && <div className={styles.cardNote}>{disabledNote}</div>}
    </article>
  )
}

/** Poster artwork: the shape it affects, painted or upgraded, or an icon */
function PosterArt({ effect, id }: { effect: PosterEffect; id: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 120, 60)
    const s = 18
    const T: [number, number][] = [[1, 0], [0, 1], [1, 1], [2, 1]]
    if (effect.kind === 'paint') {
      // a T piece in the paint colour, then a full row of it: that's a Mono Line
      T.forEach(([x, y]) => drawBoardCell(ctx, { s: 'T', paint: effect.paint }, 6 + x * s, 6 + y * s, s))
      for (let x = 0; x < 6; x++) drawBoardCell(ctx, { s: 'T', paint: effect.paint }, 66 + x * 9, 34, 9)
      ctx.fillStyle = PAINTS[effect.paint]
      ctx.font = "900 10px 'Arial Black', sans-serif"
      ctx.fillText('MONO!', 66, 26)
    } else if (effect.kind === 'upgrade') {
      T.forEach(([x, y]) => drawBoardCell(ctx, { s: 'T', up: effect.up }, 30 + x * s, 6 + y * s, s))
    } else if (effect.kind === 'weight') {
      T.forEach(([x, y]) => drawBoardCell(ctx, { s: 'T' }, 18 + x * s, 6 + y * s, s))
      ctx.fillStyle = effect.delta > 0 ? '#2e8b3e' : '#b52a22'
      ctx.font = "900 26px 'Arial Black', sans-serif"
      ctx.fillText(effect.delta > 0 ? '▲' : '▼', 80, 44)
    }
  }, [effect])
  if (effect.kind === 'paint' || effect.kind === 'upgrade' || effect.kind === 'weight') return <canvas ref={ref} width={120} height={60} className={styles.posterArt} />
  return <div className={styles.posterArt}><PixelIcon id={ICON_FOR[id] ?? 'redflag'} size={52} /></div>
}

function SimpleCard({ cls, kind, top, title, text, price, action, disabledNote, art, foot, ribbon, tags }: CardShell & { cls: string; kind: string; top: string; title: string; text: string; art: React.ReactNode; foot: string; tags: Tag[] }) {
  return (
    <article className={`${styles.card} ${cls}`}>
      <Ribbon text={ribbon} />
      <div className={styles.cardTop}><span>{top}</span></div>
      <div className={styles.cardArt}>{art}</div>
      <h4>{title}</h4>
      <p className={styles.boon}>{text}</p>
      <Tags tags={tags} />
      <KindLine kind={kind} />
      <div className={styles.cardFoot}><span>{priceLabel(price)}</span><span>{foot}</span></div>
      {action}
      {disabledNote && <div className={styles.cardNote}>{disabledNote}</div>}
    </article>
  )
}

export function OfferCard({ offer, run, ...shell }: CardShell & { offer: Offer; run: RunState }) {
  switch (offer.kind) {
    case 'comrade': return <ComradeCard id={offer.id} {...shell} />
    case 'poster': {
      const p = POSTER_BY[offer.id]
      return <SimpleCard cls={styles.cPoster} kind="poster" top={`Poster ${p.num}`} title={p.name} text={p.text} art={<PosterArt effect={p.effect} id={p.id} />} foot="Плакат" tags={offerTags('poster', p.id)} {...shell} />
    }
    case 'launch': {
      const l = LAUNCHES.find(x => x.name === offer.id)!
      const lv = run.levels[l.clears[0]]
      const c = CLEARS[l.clears[0]]
      const up = run.brigade.some(b => b.id === 'cosmonaut') ? 2 : 1
      return <SimpleCard cls={styles.cLaunch} kind="launch" top={`Mission · lvl ${lv} → ${lv + up}`} title={l.name} text={`Levels up ${l.clears.length > 1 ? 'all T-Spins' : c.name}: +${c.lc} Bricks and +${c.lm} Zeal on it, for good.`} art={<PixelIcon id="rocket" size={52} />} foot="Запуск" tags={offerTags('launch', l.name)} {...shell} />
    }
    case 'tool': {
      const t = TOOL_BY[offer.id]
      return <SimpleCard cls={styles.cTool} kind="tool" top="Tool · toolbelt" title={t.name} text={t.text} art={<PixelIcon id={ICON_FOR[t.id]} size={56} />} foot="Инструмент" tags={offerTags('tool', t.id)} {...shell} />
    }
    case 'secret': {
      const s = SECRET_BY[offer.id]
      return <SimpleCard cls={styles.cSecret} kind="secret" top="Top secret" title={s.name} text={s.text} art={<PixelIcon id={ICON_FOR[s.id] ?? 'secret'} size={52} />} foot="Секретно" tags={offerTags('secret', s.id)} {...shell} />
    }
    case 'voucher': {
      const v = VOUCHER_BY[offer.id]
      return <SimpleCard cls={styles.cVoucher} kind="voucher" top="Voucher · permanent" title={v.name} text={v.text} art={<PixelIcon id={ICON_FOR[v.id] ?? 'petition'} size={52} />} foot="Талон" tags={offerTags('voucher', v.id)} {...shell} />
    }
  }
}
