import { useEffect, useRef, useState } from 'react'
import type { Unit } from '../../lib/avanti/course'
import { PANEL_THUMBS } from '../../lib/avanti/panelThumbs'
import styles from './Avanti.module.css'

// These paintings have a sharp cut to plain grass inside the image. Enlarge
// the cover box just enough to clip that strip at the next city's ribbon.
// The crowd uses the same dimensions to project the road and walkable cells.
export function panelHeight(scene: string) {
  switch (scene) {
    case 'roma':
    case 'torino': return 1600 / 1398
    case 'cinqueterre': return 1600 / 1425
    default: return 1
  }
}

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
    <div className={styles.scenery} aria-hidden="true">
      <div className={styles.painting} style={{ height: `${100 * panelHeight(unit.scene)}%`, backgroundImage: thumb ? `url(${thumb})` : undefined }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a decorative background, loaded lazily */}
        <img ref={img} className={styles.panel} data-ready={ready || undefined} src={panelSrc(unit)} alt=""
          loading={unit.id <= 3 ? 'eager' : 'lazy'} fetchPriority={unit.id <= 2 ? 'high' : 'auto'} decoding="async" />
      </div>
    </div>
  )
}
