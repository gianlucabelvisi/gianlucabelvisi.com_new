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

export function Scenery({ unit, nearby }: { unit: Unit; nearby: boolean }) {
  const thumb = PANEL_THUMBS[unit.scene]
  return (
    <div className={styles.scenery} aria-hidden="true">
      <div className={styles.painting} style={{ height: `${100 * panelHeight(unit.scene)}%`, backgroundImage: thumb ? `url(${thumb})` : undefined }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a decorative background, loaded lazily */}
        <img className={styles.panel} src={panelSrc(unit)} alt=""
          loading={nearby ? 'eager' : 'lazy'} decoding={nearby ? 'sync' : 'async'} />
      </div>
    </div>
  )
}
