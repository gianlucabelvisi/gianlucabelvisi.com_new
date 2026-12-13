import { useEffect, useRef, useState } from 'react'
import type { Unit } from '../../lib/avanti/course'
import { PANEL_THUMBS } from '../../lib/avanti/panelThumbs'
import styles from './Avanti.module.css'

/**
 * The map's scenery: every unit is a painted panel of its place (public/avanti/avanti-<scene>.webp, 900×1600,
 * made with Gemini in a casual-puzzle-game map style). Every panel starts and ends in the same plain meadow with the
 * path at the centre, so stacked panels read as one uninterrupted road from Rome to Puglia; the soft meadow fades at
 * the top and bottom of each unit hide whatever the crop cuts.
 * A tiny inline copy of the panel (lib/avanti/panelThumbs.ts) shows at once, so a unit is never an empty green box
 * while its picture loads; the real panel fades in over it. Panels further down load as you scroll near them.
 */
export function panelSrc(unit: Unit) {
  return `/avanti/avanti-${unit.scene}.webp`
}

export function Scenery({ unit }: { unit: Unit }) {
  const img = useRef<HTMLImageElement>(null)
  const [ready, setReady] = useState(false)
  // already in the browser's cache: no fade
  useEffect(() => {
    const el = img.current
    if (!el) return
    if (el.complete && el.naturalWidth) { const t = setTimeout(() => setReady(true), 0); return () => clearTimeout(t) }
    const on = () => setReady(true)
    el.addEventListener('load', on)
    return () => el.removeEventListener('load', on)
  }, [])
  const thumb = PANEL_THUMBS[unit.scene]
  return (
    <div className={styles.scenery} aria-hidden="true" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a decorative background, loaded lazily */}
      <img ref={img} className={styles.panel} data-ready={ready || undefined} src={panelSrc(unit)} alt=""
        loading={unit.id <= 3 ? 'eager' : 'lazy'} fetchPriority={unit.id <= 2 ? 'high' : 'auto'} decoding="async" />
    </div>
  )
}
