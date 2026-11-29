import React, { useEffect, useRef, useState } from 'react'
import {
  buy, cantBuy, fire, moveComrade, needsTarget, priceOf, restock, restockCost, severance, TOOLBELT,
  type Offer, type RunState, type Shop as ShopState,
} from '../../lib/tetratro/run'
import { CLEARS, COMRADE_BY, TOOL_BY, UPGRADE_TEXT, hasBane, totalPaceLabel } from '../../lib/tetratro/content'
import { BASE, PENTAS, type Shape } from '../../lib/tetratro/pieces'
import { buildRules } from '../../lib/tetratro/run'
import { drawMini } from '../../lib/tetratro/render'
import { playMusic, sfx } from '../../lib/tetratro/audio'
import type { ClearId } from '../../lib/tetratro/types'
import { ComradeCard, OfferCard } from './Cards'
import type { TipId } from './Onboarding'
import { POSTER_BY } from '../../lib/tetratro/content'
import styles from './Tetratro.module.css'

interface Props { run: RunState; shop: ShopState; onChange: (run: RunState, shop: ShopState) => void; onLeave: () => void; onTips?: (ids: TipId[]) => void }

function ShapeIcon({ s, run, size = 13 }: { s: Shape; run: RunState; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 80, 60)
    drawMini(ctx, s, 40, 30, size, sh => ({ s: sh, up: run.upgrades[sh], paint: run.paints[sh] }))
  }, [s, run.upgrades, run.paints, size])
  return <canvas ref={ref} width={80} height={60} style={{ width: 64, height: 48 }} />
}

/** The Commissary: hire and fire comrades, buy paperwork and Tools, stamp a Voucher, then clock in. */
export default function Shop({ run, shop, onChange, onLeave, onTips }: Props) {
  const [note, setNote] = useState<string | null>(null)
  const [picking, setPicking] = useState<{ slot: number; offer: Offer; kind: 'shapes' | 'comrade'; n: number } | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  useEffect(() => { playMusic('shop') }, [])
  // first time a kind of card shows up on the counter, the Party Instructor explains it
  const kinds = [...shop.offers, shop.voucher].filter(Boolean).map(o => o!.kind).join(',')
  useEffect(() => {
    const map: Record<string, TipId> = { tool: 'tool', voucher: 'voucher', poster: 'poster', launch: 'launch' }
    onTips?.(kinds.split(',').map(k => map[k]).filter(Boolean))
  }, [kinds, onTips])

  const rules = buildRules({ ...run, quota: Math.min(run.quota, 1) })
  const weights = rules.weights
  const shapes = [...BASE, ...PENTAS.filter(p => (weights[p] ?? 0) > 0)]
  const totalW = Object.values(weights).reduce<number>((a, v) => a + (v ?? 0), 0)

  const tryBuy = (slot: number) => {
    const o = slot === 3 ? shop.voucher : shop.offers[slot]
    if (!o) return
    const why = cantBuy(run, shop, o)
    if (why) { sfx('deny'); setNote(why); return }
    const t = needsTarget(run, o)
    if (t) { setPicking({ slot, offer: o, kind: t.kind, n: t.kind === 'shapes' ? t.n : 1 }); setChosen([]); return }
    complete(slot)
  }
  const complete = (slot: number, target?: { shapes?: Shape[]; uid?: string }) => {
    const res = buy(run, shop, slot, target)
    if (!res) { sfx('deny'); return }
    sfx('buy')
    setNote(res.note)
    const o = slot === 3 ? shop.voucher : shop.offers[slot]
    if (o?.kind === 'poster' && POSTER_BY[o.id].effect.kind === 'paint') onTips?.(['paint'])
    setPicking(null)
    onChange(res.run, res.shop)
  }

  const levelled = (Object.keys(CLEARS) as ClearId[]).filter(c => run.levels[c] > 1)

  return (
    <div className={styles.shop}>
      <header className={styles.shopHead}>
        <div>
          <div className={styles.kicker}>Commissary · КОМИССАРИАТ</div>
          <h2>Plan {run.plan}, before the {['Small Quota', 'Big Quota', 'Inspector'][run.quota]}</h2>
        </div>
        <div className={styles.shopMoney}><span className={styles.kicker}>Kopeki</span><b>{run.money}к</b></div>
      </header>
      {note && <p className={styles.note}>{note}</p>}

      <section>
        <div className={styles.rowHead}><h3>Brigade <small>{run.brigade.length}/{run.slots} · {totalPaceLabel(run.brigade)}</small></h3><span className={styles.dim}>Comrades work left to right. Firing pays severance.</span></div>
        <div className={styles.cardRow}>
          {run.brigade.map((c, i) => (
            <ComradeCard key={c.uid} inst={c} id={c.id} small action={
              <div className={styles.cardActions}>
                <button onClick={() => onChange(moveComrade(run, c.uid, -1), shop)} disabled={i === 0} aria-label="Move left">←</button>
                <button onClick={() => { sfx('coin'); onChange(fire(run, c.uid), shop) }}>Fire +{severance(c)}к</button>
                <button onClick={() => onChange(moveComrade(run, c.uid, 1), shop)} disabled={i === run.brigade.length - 1} aria-label="Move right">→</button>
              </div>
            } />
          ))}
          {Array.from({ length: Math.max(0, run.slots - run.brigade.length) }).map((_, i) => <div key={i} className={styles.emptySlot}>Empty slot</div>)}
        </div>
      </section>

      <section>
        <div className={styles.rowHead}><h3>On the counter <small>comrades work every clear · posters change a shape · launches level a clear · tools fix a shift</small></h3>
          <button className={styles.btnGhost} onClick={() => { const r = restock(run, shop); if (!r) { sfx('deny'); setNote('Not enough kopeki to restock'); return } sfx('buy'); onChange(r.run, r.shop) }}>Restock · {restockCost(shop)}к</button>
        </div>
        <div className={styles.cardRow}>
          {[0, 1, 2, 3].map(slot => {
            const o = slot === 3 ? shop.voucher : shop.offers[slot]
            if (!o) return <div key={slot} className={styles.emptySlot}>{slot === 3 ? 'Voucher sold' : 'Sold'}</div>
            const price = priceOf(run, shop, o)
            const why = cantBuy(run, shop, o)
            return <OfferCard key={slot} offer={o} run={run} price={price} disabledNote={why} action={<button className={styles.buyBtn} disabled={!!why} onClick={() => tryBuy(slot)}>Buy</button>} />
          })}
        </div>
      </section>

      <section className={styles.shopInfo}>
        <div className={styles.box}>
          <h3>Supply Plan</h3>
          <div className={styles.supply}>
            {shapes.map(s => (
              <div key={s} className={styles.supplyItem}>
                <ShapeIcon s={s} run={run} size={11} />
                <span className={styles.mono}>{Math.round(((weights[s] ?? 0) / (totalW || 1)) * 100)}%</span>
                <small>{[run.upgrades[s] && UPGRADE_TEXT[run.upgrades[s]!], run.paints[s]].filter(Boolean).join(' · ') || ' '}</small>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.box}>
          <h3>Toolbelt <small>{run.tools.length}/{TOOLBELT}</small></h3>
          {run.tools.length ? run.tools.map((t, i) => <p key={i} className={styles.dim}><b>{TOOL_BY[t].name}</b>: {TOOL_BY[t].text}</p>) : <p className={styles.dim}>Empty. Tetrises, T-Spin Triples and perfect clears earn Tools at payday.</p>}
          <h3 style={{ marginTop: 12 }}>Launches</h3>
          <p className={styles.dim}>{levelled.length ? levelled.map(c => `${CLEARS[c].name} lvl ${run.levels[c]}`).join(' · ') : 'Every clear is at level 1.'}</p>
          <h3 style={{ marginTop: 12 }}>Amnesty</h3>
          <p className={styles.dim}>{run.amnesty} left. Topping out without one ends the run.</p>
        </div>
      </section>

      <div className={styles.shopFoot}>
        <button className={styles.btnBig} onClick={onLeave}>Clock in →</button>
      </div>

      {picking && (
        <div className={styles.modalBack} onClick={() => setPicking(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            {picking.kind === 'shapes' ? (
              <>
                <h3>Choose up to {picking.n} shape{picking.n > 1 ? 's' : ''}</h3>
                <div className={styles.supply}>
                  {shapes.map(s => (
                    <button key={s} className={`${styles.shapePick} ${chosen.includes(s) ? styles.shapePicked : ''}`}
                      onClick={() => setChosen(c => c.includes(s) ? c.filter(x => x !== s) : c.length < picking.n ? [...c, s] : [...c.slice(1), s])}>
                      <ShapeIcon s={s} run={run} size={11} />
                    </button>
                  ))}
                </div>
                <div className={styles.modalFoot}>
                  <button className={styles.btnGhost} onClick={() => setPicking(null)}>Cancel</button>
                  <button className={styles.btnBig} disabled={!chosen.length} onClick={() => complete(picking.slot, { shapes: chosen as Shape[] })}>Hang the Poster</button>
                </div>
              </>
            ) : (
              <>
                <h3>Who gets rehabilitated?</h3>
                <div className={styles.pickList}>
                  {run.brigade.filter(hasBane).map(c => (
                    <button key={c.uid} className={styles.btnGhost} onClick={() => complete(picking.slot, { uid: c.uid })}>{COMRADE_BY[c.id].name}</button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
