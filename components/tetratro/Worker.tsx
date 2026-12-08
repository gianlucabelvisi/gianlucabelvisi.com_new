import React, { useEffect, useRef, useState } from 'react'
import { paintWorker, type WorkerLook } from '../../lib/tetratro/workers'
import { paintIcon } from '../../lib/tetratro/icons'
import styles from './Tetratro.module.css'

type Props = Omit<WorkerLook, 't'> & { t?: number; size?: number; className?: string; style?: React.CSSProperties; animate?: boolean; speed?: number }

/**
 * One tiny pixel worker. In the HUD the parent drives the animation tick; with `animate` the worker runs its own
 * little clock (breathing, blinking, waving), for the title screen, the cards and the Party Instructor.
 */
export default function Worker({ size = 32, className = '', style, animate = false, speed = 260, t: tProp, ...look }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [own, setOwn] = useState(0)
  useEffect(() => {
    if (!animate) return
    const id = setInterval(() => setOwn(x => x + 1), speed)
    return () => clearInterval(id)
  }, [animate, speed])
  const t = animate ? own : tProp ?? 0
  const { role, pose, shirt, hat, blind, emote, outfit, avatar } = look
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) paintWorker(ctx, { role, pose, t, shirt, hat, blind, emote, outfit, avatar })
  }, [role, pose, t, shirt, hat, blind, emote, outfit, avatar])
  return <canvas ref={ref} width={16} height={16} className={`${styles.worker} ${className}`} style={{ width: size, height: size, ...style }} aria-hidden="true" />
}

/** A 12×12 pixel icon (Tools, Vouchers, Launches, State Secrets…) */
export function PixelIcon({ id, size = 48, className = '' }: { id: string; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const ctx = ref.current?.getContext('2d'); if (ctx) paintIcon(ctx, id) }, [id])
  return <canvas ref={ref} width={12} height={12} className={`${styles.worker} ${className}`} style={{ width: size, height: size }} aria-hidden="true" />
}
