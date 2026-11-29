import React, { useEffect, useRef } from 'react'
import { paintWorker, type WorkerLook } from '../../lib/tetratro/workers'
import styles from './Tetratro.module.css'

/** One tiny pixel worker. The parent passes the pose and an animation tick; the sprite repaints when they change. */
export default function Worker({ size = 32, className = '', style, ...look }: WorkerLook & { size?: number; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { role, pose, t, shirt, hat, blind, emote } = look
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) paintWorker(ctx, { role, pose, t, shirt, hat, blind, emote })
  }, [role, pose, t, shirt, hat, blind, emote])
  return <canvas ref={ref} width={16} height={16} className={`${styles.worker} ${className}`} style={{ width: size, height: size, ...style }} aria-hidden="true" />
}
