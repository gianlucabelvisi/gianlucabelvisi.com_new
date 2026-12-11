import type { Unit } from '../../lib/avanti/course'
import styles from './Avanti.module.css'

/**
 * The map's scenery: every unit is a painted panel of its place (public/avanti/avanti-NN-<scene>.webp, 900×1600,
 * made with Gemini in a casual-puzzle-game map style). Every panel starts and ends in the same plain meadow with the
 * path at the centre, so stacked panels read as one uninterrupted road from Rome to Puglia; the soft meadow fades at
 * the top and bottom of each unit hide whatever the crop cuts. Loaded lazily, so only the panels near the reader download.
 */
export function panelSrc(unit: Unit) {
  return `/avanti/avanti-${String(unit.id).padStart(2, '0')}-${unit.scene}.webp`
}

export function Scenery({ unit }: { unit: Unit }) {
  return (
    <div className={styles.scenery} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- a decorative, lazily loaded background */}
      <img className={styles.panel} src={panelSrc(unit)} alt="" loading={unit.id <= 2 ? 'eager' : 'lazy'} decoding="async" />
    </div>
  )
}
