import React, { useEffect, useRef } from 'react'
import { POSTER_BY, UPGRADE_EFFECT, UPGRADE_TEXT } from '../../lib/tetratro/content'
import { BASE, PENTAS, PAINTS, type Shape } from '../../lib/tetratro/pieces'
import { drawMini } from '../../lib/tetratro/render'
import type { RunState } from '../../lib/tetratro/run'
import type { Rules } from '../../lib/tetratro/types'
import styles from './Tetratro.module.css'

export function ShapeIcon({ s, run, size = 13 }: { s: Shape; run: Pick<RunState, 'upgrades' | 'paints'>; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 80, 60)
    drawMini(ctx, s, 40, 30, size, sh => ({ s: sh, up: run.upgrades[sh], paint: run.paints[sh] }))
  }, [s, run.upgrades, run.paints, size])
  return <canvas ref={ref} width={80} height={60} style={{ width: 64, height: 48 }} />
}

/**
 * The Posters sheet: every shape you can get, how often it comes, and what the Posters you hung did to it.
 * `compact` is the in-shift version next to the board: only the shapes that something changed.
 */
export function ShapeSheet({ run, rules, compact = false }: { run: RunState; rules: Pick<Rules, 'weights'>; compact?: boolean }) {
  const weights = rules.weights
  const totalW = Object.values(weights).reduce<number>((a, v) => a + (v ?? 0), 0) || 1
  const shapes = [...BASE, ...PENTAS.filter(p => (weights[p] ?? 0) > 0)]
  const postersOn = (s: Shape) => (run.posters ?? []).filter(p => p.shapes.includes(s)).map(p => POSTER_BY[p.id]?.name).filter(Boolean)
  const rows = shapes.map(s => {
    const up = run.upgrades[s], paint = run.paints[s]
    const lines: string[] = []
    if (up) lines.push(`${UPGRADE_TEXT[up]}: ${UPGRADE_EFFECT[up]}`)
    if (paint) lines.push(`Painted ${paint}: rows of one colour are Mono Lines`)
    const delta = run.weightDelta[s]
    if (delta) lines.push(`${delta > 0 ? '+' : ''}${delta} weight`)
    return { s, up, paint, lines, pct: Math.round(((weights[s] ?? 0) / totalW) * 100), from: postersOn(s) }
  })
  const shown = compact ? rows.filter(r => r.lines.length) : rows
  if (compact && !shown.length) return <p className={styles.dim}>No Posters yet.</p>
  return (
    <div className={compact ? styles.sheetCompact : styles.sheet}>
      {shown.map(r => (
        <div key={r.s} className={`${styles.sheetRow} ${r.pct === 0 ? styles.sheetGone : ''}`}>
          <span className={styles.sheetIcon} style={r.paint ? { boxShadow: `inset 0 -3px 0 ${PAINTS[r.paint]}` } : undefined}><ShapeIcon s={r.s} run={run} size={compact ? 9 : 11} /></span>
          <span className={styles.sheetPct}>{r.pct}%</span>
          <span className={styles.sheetText}>
            {r.lines.length ? r.lines.map((l, i) => <b key={i}>{l}</b>) : <i>plain</i>}
            {!compact && r.from.length > 0 && <small>from {r.from.join(', ')}</small>}
          </span>
        </div>
      ))}
    </div>
  )
}
