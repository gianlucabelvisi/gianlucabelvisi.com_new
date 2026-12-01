import React, { useEffect, useRef, useState } from 'react'
import {
  buy, cantBuy, fire, moveComrade, needsTarget, priceOf, restock, restockCost, severance, sortRun, TOOLBELT,
  type Offer, type RunState, type Shop as ShopState,
} from '../../lib/tetratro/run'
import { CLEARS, COMRADE_BY, TAG_INFO, TOOL_BY, UPGRADE_TEXT, badOrder, buildTags, hasBane, totalPaceLabel, worksWith } from '../../lib/tetratro/content'
import { BASE, PENTAS, type Shape } from '../../lib/tetratro/pieces'
import { buildRules } from '../../lib/tetratro/run'
import { drawMini } from '../../lib/tetratro/render'
import { playMusic, sfx } from '../../lib/tetratro/audio'
import type { ClearId } from '../../lib/tetratro/types'
import { ComradeCard, OfferCard } from './Cards'
import { Tour, unseen, useTour, type TourStep } from './Tour'
import { POSTER_BY } from '../../lib/tetratro/content'
import styles from './Tetratro.module.css'

interface Props { run: RunState; shop: ShopState; onChange: (run: RunState, shop: ShopState) => void; onLeave: () => void }

// Only the kinds whose use isn't obvious from the card get a line (the card's own kind line covers the rest)
const KIND_STEP: Record<string, string> = {
  tool: 'A Tool rides on your toolbelt. Use it mid-shift with 1, 2, 3 or the buttons under the board.',
  voucher: 'A Voucher is permanent. Start with the Hold Permit: holding a piece isn’t free here.',
}
/** At most three lines per visit: the essentials first, then new kinds of card (the rest wait for the next visit) */
function shopSteps(shop: ShopState): TourStep[] {
  const steps: TourStep[] = [
    { at: 'counter', wait: 'tap', mark: 's-counter', text: 'Cards for sale. Tags show what each is good at; a ★ ribbon means it fits your brigade.' },
    { at: 'brigade', wait: 'tap', mark: 's-brigade', text: 'Your brigade fires left to right on every clear: +Zeal first, ×Zeal last.' },
  ]
  const offers = [...shop.offers, shop.voucher]
  offers.forEach((o, slot) => {
    if (o && KIND_STEP[o.kind] && !steps.some(st => st.mark === 'k-' + o.kind)) steps.push({ at: `offer-${slot}`, wait: 'tap', mark: 'k-' + o.kind, text: KIND_STEP[o.kind] })
  })
  return unseen(steps).slice(0, 3)
}
const PAINT_STEP: TourStep[] = [{ at: 'supply', wait: 'tap', mark: 'k-paint', text: 'Painted shapes share a colour. Clear a row of one colour for a Mono Line: 35 × 4 instead of a Single’s 10 × 1.' }]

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
export default function Shop({ run, shop, onChange, onLeave }: Props) {
  const [note, setNote] = useState<string | null>(null)
  const [picking, setPicking] = useState<{ slot: number; offer: Offer; kind: 'shapes' | 'comrade'; n: number } | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  useEffect(() => { playMusic('shop') }, [])
  const [steps] = useState(() => shopSteps(shop))
  const tour = useTour(steps)
  const [paintSteps] = useState(() => unseen(PAINT_STEP))
  const paintTour = useTour(paintSteps, false)
  const tags = buildTags(run)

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
    if (o?.kind === 'poster' && POSTER_BY[o.id].effect.kind === 'paint' && !tour.active) paintTour.start()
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
        <div className={styles.shopMoney} data-tour="money"><span className={styles.kicker}>Kopeki</span><b>{run.money}к</b></div>
      </header>
      {note && <p className={styles.note}>{note}</p>}

      <div className={styles.build} data-tour="build">
        <span className={styles.kicker}>Your build</span>
        {tags.length ? tags.map(([t, n]) => <span key={t} className={styles.buildTag} style={{ background: TAG_INFO[t].color }}>{TAG_INFO[t].name} {'●'.repeat(Math.min(n, 5))}</span>)
          : <span className={styles.dim}>No direction yet. Pick a tag and buy cards that share it.</span>}
      </div>

      <section>
        <div className={styles.rowHead}><h3>Brigade <small>{run.brigade.length}/{run.slots} · {totalPaceLabel(run.brigade)}</small></h3><span className={styles.dim}>They fire in this order on every clear: 1 → {Math.max(run.brigade.length, 2)}</span></div>
        {badOrder(run.brigade) && (
          <p className={styles.orderWarn}>A ×Zeal comrade fires before a +Zeal one, so the multiplier misses it.
            <button className={styles.btnSmall} onClick={() => { sfx('buy'); onChange(sortRun(run), shop) }}>Fix the order</button></p>
        )}
        <div className={styles.cardRow} data-tour="brigade">
          {run.brigade.map((c, i) => (
            <ComradeCard key={c.uid} inst={c} id={c.id} small order={i + 1} action={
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
        <div className={styles.rowHead}><h3>On the counter</h3>
          <button className={styles.btnGhost} onClick={() => { const r = restock(run, shop); if (!r) { sfx('deny'); setNote('Not enough kopeki to restock'); return } sfx('buy'); onChange(r.run, r.shop) }}>Restock · {restockCost(shop)}к</button>
        </div>
        <div className={styles.cardRow} data-tour="counter">
          {[0, 1, 2, 3].map(slot => {
            const o = slot === 3 ? shop.voucher : shop.offers[slot]
            if (!o) return <div key={slot} className={styles.emptySlot}>{slot === 3 ? 'Voucher sold' : 'Sold'}</div>
            const price = priceOf(run, shop, o)
            const why = cantBuy(run, shop, o)
            return (
              <div key={slot} data-tour={`offer-${slot}`} className={styles.offerWrap}>
                <OfferCard offer={o} run={run} price={price} disabledNote={why} ribbon={worksWith(o.kind, o.id, run.brigade)} action={<button className={styles.buyBtn} disabled={!!why} onClick={() => tryBuy(slot)}>Buy</button>} />
              </div>
            )
          })}
        </div>
      </section>

      <section className={styles.shopInfo}>
        <div className={styles.box} data-tour="supply">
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
        <button className={styles.btnBig} onClick={onLeave} data-tour="clockin">Clock in →</button>
      </div>

      <Tour step={tour.step} n={tour.i} total={steps.length} onNext={tour.next} onSkip={tour.skip} />
      {!tour.active && <Tour step={paintTour.step} n={paintTour.i} total={paintSteps.length} onNext={paintTour.next} onSkip={paintTour.skip} />}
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
