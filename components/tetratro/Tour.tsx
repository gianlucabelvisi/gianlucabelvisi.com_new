import React, { useCallback, useEffect, useRef, useState } from 'react'
import { markTip, skipAllTips, tipSeen } from './Onboarding'
import styles from './Tetratro.module.css'

/**
 * The guided tour: a spotlight on a real piece of the interface and one line of text next to it.
 * A step either waits for a tap ("tap") or for something the player does in the game (any other string,
 * fed in through `fire`). Action steps let touches through, so you learn by actually playing.
 * Elements opt in with `data-tour="name"`; when several match (phone and desktop HUDs), the visible one wins.
 */
/** `mark`: the tip id this step completes (stored once passed, so it never shows again) */
export interface TourStep { at: string | null; text: React.ReactNode; wait: string; mark: string }

/** Keep only the steps whose tip hasn't been seen yet (and none when the tutorial is off) */
export const unseen = (steps: TourStep[]) => steps.filter(s => !tipSeen(s.mark))

export function useTour(steps: TourStep[], enabled = true) {
  const [i, setI] = useState(() => (enabled && steps.length ? 0 : -1))
  const active = i >= 0 && i < steps.length
  const step = active ? steps[i] : null
  const next = useCallback(() => setI(n => {
    if (n < 0 || n >= steps.length) return -1
    markTip(steps[n].mark)
    return n + 1 >= steps.length ? -1 : n + 1
  }), [steps])
  /** Tell the tour something happened in the game; advances if the current step was waiting for it */
  const fire = useCallback((what: string) => { if (step && step.wait === what) next() }, [step, next])
  const skip = useCallback(() => { skipAllTips(); setI(-1) }, [])
  /** Start (or restart) the tour if it isn't running */
  const start = useCallback(() => setI(n => (n < 0 && steps.length ? 0 : n)), [steps.length])
  return { i, step, active, next, fire, skip, start }
}

function findTarget(at: string): DOMRect | null {
  const els = document.querySelectorAll<HTMLElement>(`[data-tour="${at}"]`)
  for (const el of els) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return r
  }
  return null
}

export function Tour({ step, n, total, onNext, onSkip }: { step: TourStep | null; n: number; total: number; onNext: () => void; onSkip: () => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const last = useRef('')
  // follow the target every frame: layouts shift, cards scroll, the board resizes
  useEffect(() => {
    if (!step) return
    let raf = 0
    const loop = () => {
      const r = step.at ? findTarget(step.at) : null
      const key = r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}` : 'none'
      if (key !== last.current) { last.current = key; setRect(r) }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [step])
  // scroll the target into view once per step (Commissary rows on a phone)
  useEffect(() => {
    if (!step?.at) return
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.at}"]`)
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [step])
  if (!step) return null

  const tap = step.wait === 'tap'
  const pad = 6
  const vw = typeof window !== 'undefined' ? window.innerWidth : 400
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const bw = Math.min(320, vw - 24)
  // caption under the target if there's room, otherwise above, otherwise centred
  let top = vh / 2 - 40, left = (vw - bw) / 2
  if (rect) {
    const below = rect.bottom + pad + 10
    const above = rect.top - pad - 10
    if (vh - below > 110) top = below
    else if (above > 110) top = above - 96
    else top = Math.min(vh - 120, Math.max(12, rect.top + 12))
    left = Math.min(vw - bw - 12, Math.max(12, rect.left + rect.width / 2 - bw / 2))
  }
  return (
    <div className={styles.tourLayer} style={{ pointerEvents: tap ? 'auto' : 'none' }} onClick={tap ? onNext : undefined}
      onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
      {rect
        ? <div className={styles.tourHole} style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className={styles.tourDim} />}
      <div className={styles.tourBubble} style={{ top, left, width: bw }} role="status" aria-live="polite">
        <div className={styles.tourText}>{step.text}</div>
        <div className={styles.tourFoot}>
          <span>{n + 1}/{total}</span>
          {tap ? <b>Tap to continue</b> : <b className={styles.tourDo}>Your turn</b>}
          <button onClick={e => { e.stopPropagation(); onSkip() }} style={{ pointerEvents: 'auto' }}>Skip tour</button>
        </div>
      </div>
    </div>
  )
}
