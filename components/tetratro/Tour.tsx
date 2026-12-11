import React, { useCallback, useEffect, useRef, useState } from 'react'
import { markTip, skipAllTips, tipSeen } from './Onboarding'
import styles from './Tetratro.module.css'

/**
 * The guided tour. Each step spotlights a real piece of the interface and explains it in a large card with an
 * "OK, got it" button; while the card is up the game is paused (the round freezes it).
 * A step that asks you to do something (wait = 'move', 'rotate', 'drop', 'clear'…) then lets the game run, with a
 * small reminder, until you have done it: `fire(what)` from the game moves the tour on.
 * Elements opt in with `data-tour="name"`; when several match (phone and desktop HUDs), the visible one wins.
 * `mark`: the tip id this step completes (stored once passed, so it never shows again).
 */
/** place 'middle': over the middle of the target (board steps, so the falling piece and the stack stay visible) */
export interface TourStep { at: string | null; text: React.ReactNode; wait: string; mark: string; doText?: string; place?: 'middle' }

/** Keep only the steps whose tip hasn't been seen yet (and none when the tutorial is off) */
export const unseen = (steps: TourStep[]) => steps.filter(s => !tipSeen(s.mark))

export function useTour(steps: TourStep[], enabled = true) {
  const [i, setI] = useState(() => (enabled && steps.length ? 0 : -1))
  const [doing, setDoing] = useState(false)
  const active = i >= 0 && i < steps.length
  const step = active ? steps[i] : null
  const advance = useCallback(() => {
    setDoing(false)
    setI(n => {
      if (n < 0 || n >= steps.length) return -1
      markTip(steps[n].mark)
      return n + 1 >= steps.length ? -1 : n + 1
    })
  }, [steps])
  // the game can report several actions in one frame (a swipe moves the piece three cells): only the first counts,
  // so these refs change at once, before React re-renders
  const live = useRef({ step, doing })
  useEffect(() => { live.current = { step, doing } }, [step, doing])
  /** "Got it": a reading step is done; an action step now waits for you to do it */
  const ok = useCallback(() => {
    const st = live.current.step
    if (!st) return
    if (st.wait === 'tap') { live.current = { step: null, doing: false }; advance() }
    else { live.current = { step: st, doing: true }; setDoing(true) }
  }, [advance])
  /** Tell the tour something happened in the game; moves on if the current step was waiting for it */
  const fire = useCallback((what: string) => {
    const { step: st, doing: d } = live.current
    if (st && d && st.wait === what) { live.current = { step: null, doing: false }; advance() }
  }, [advance])
  const skip = useCallback(() => { live.current = { step: null, doing: false }; skipAllTips(); setDoing(false); setI(-1) }, [])
  const start = useCallback(() => setI(n => (n < 0 && steps.length ? 0 : n)), [steps.length])
  /** true while the explanation card is up: the game should be paused */
  const reading = active && !doing
  return { i, step, active, doing, reading, next: ok, ok, fire, skip, start }
}

function findTarget(at: string): DOMRect | null {
  const els = document.querySelectorAll<HTMLElement>(`[data-tour="${at}"]`)
  for (const el of els) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return r
  }
  return null
}

export function Tour({ step, n, total, doing = false, onNext, onSkip }: { step: TourStep | null; n: number; total: number; doing?: boolean; onNext: () => void; onSkip: () => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const last = useRef('')
  const btn = useRef<HTMLButtonElement>(null)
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
  useEffect(() => {
    if (!step?.at) return
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.at}"]`)
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [step])
  // the button takes the focus, so Enter confirms without reaching the game
  useEffect(() => { if (step && !doing) btn.current?.focus({ preventScroll: true }) }, [step, doing])
  if (!step) return null

  const vw = typeof window !== 'undefined' ? window.innerWidth : 400
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800

  // your turn: no dimming, no blocking, just a reminder pinned to the top of the target
  if (doing) {
    const w = Math.min(380, vw - 24)
    const top = rect ? (step.place === 'middle' ? rect.top + rect.height * 0.42 : Math.max(8, rect.top + 8)) : 12
    const left = rect ? Math.min(vw - w - 12, Math.max(12, rect.left + rect.width / 2 - w / 2)) : (vw - w) / 2
    return (
      <div className={styles.tourPill} style={{ top, left, width: w }} role="status" aria-live="polite">
        <b>Your turn</b> {step.doText ?? step.text}
      </div>
    )
  }

  const pad = 6
  const bw = Math.min(460, vw - 24)
  const estH = 200
  let top = vh / 2 - estH / 2, left = (vw - bw) / 2
  if (rect && step.place === 'middle') {
    top = Math.max(12, Math.min(vh - estH - 12, rect.top + rect.height * 0.4 - estH / 2))
    left = Math.min(vw - bw - 12, Math.max(12, rect.left + rect.width / 2 - bw / 2))
  } else if (rect) {
    const below = rect.bottom + pad + 12
    const above = rect.top - pad - 12
    if (vh - below > estH) top = below
    else if (above > estH) top = above - estH
    else top = Math.min(vh - estH - 12, Math.max(12, rect.top + 16))
    left = Math.min(vw - bw - 12, Math.max(12, rect.left + rect.width / 2 - bw / 2))
  }
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  return (
    <div className={styles.tourLayer} onPointerDown={stop} onPointerUp={stop} onClick={stop}>
      {rect
        ? <div className={styles.tourHole} style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className={styles.tourDim} />}
      <div className={styles.tourBubble} style={{ top, left, width: bw }} role="dialog" aria-live="polite" aria-label="Guided tour">
        <div className={styles.tourKicker}>Instructor · {n + 1}/{total}</div>
        <div className={styles.tourText}>{step.text}</div>
        <div className={styles.tourFoot}>
          <button className={styles.tourSkip} onClick={onSkip}>Skip</button>
          <button ref={btn} className={styles.tourOk} onClick={onNext}>{step.wait === 'tap' ? 'Got it' : 'Try it'}</button>
        </div>
      </div>
    </div>
  )
}
