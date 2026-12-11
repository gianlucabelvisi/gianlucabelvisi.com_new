import { memo } from 'react'
import Icon, { type IconName } from './Icons'
import styles from './Backdrop.module.css'

/**
 * The game's scenery behind every screen, chosen in Settings (default: paper hills).
 * Drawn with CSS and a few SVG shapes, sized in container units (cqw/cqh/cqmin) so the same scene fits a phone,
 * a desktop window and the little preview tiles in Settings. Motion is slow and stops with reduced motion.
 * `dim` lays the game's ink over it for busy screens (path, lessons, stats) so text stays readable.
 */
export { BACKDROPS, isBackdrop, type BackdropId } from '../../lib/rankfile/backdrops'
import type { BackdropId } from '../../lib/rankfile/backdrops'

// fixed pseudo-random points, so stars don't jump between renders
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: rnd(i, 1) * 100, y: rnd(i, 2) * 100, s: 0.15 + rnd(i, 3) * 0.35, d: rnd(i, 4) * 4 }))

/** A wave across the bottom, as a mask: the hills' outlines */
const wave = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 40' preserveAspectRatio='none'><path d='${d}' fill='black'/></svg>`)}")`
const HILLS = [
  wave('M0 14 C18 2 34 8 50 12 S80 4 100 9 V40 H0Z'),
  wave('M0 10 C22 2 44 16 62 9 S88 3 100 8 V40 H0Z'),
  wave('M0 12 C28 4 50 14 72 7 S94 9 100 11 V40 H0Z'),
]

function Paper() {
  return (
    <>
      <div className={styles.paperSun} />
      <div className={styles.cloud} style={{ left: '8%', top: '12%' }} />
      <div className={styles.cloud} style={{ left: '62%', top: '24%', scale: '0.7', animationDelay: '-20s' }} />
      <div className={`${styles.hill} ${styles.hill1}`} style={{ maskImage: HILLS[0], WebkitMaskImage: HILLS[0] }} />
      <Icon name="rook" className={styles.landmark} style={{ left: '12%', bottom: '38cqh' }} />
      <Icon name="king" className={styles.landmark} style={{ right: '14%', bottom: '39cqh', height: '9cqmin' }} />
      <div className={`${styles.hill} ${styles.hill2}`} style={{ maskImage: HILLS[1], WebkitMaskImage: HILLS[1] }} />
      <Icon name="pawn" className={styles.landmark} style={{ left: '46%', bottom: '25cqh', height: '6cqmin' }} />
      <div className={`${styles.hill} ${styles.hill3}`} style={{ maskImage: HILLS[2], WebkitMaskImage: HILLS[2] }} />
    </>
  )
}

function Neon() {
  return (
    <>
      {STARS.slice(0, 40).map((s, i) => s.y < 50 && <i key={i} className={styles.star} style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.s}cqmin`, height: `${s.s}cqmin`, animationDelay: `-${s.d}s` }} />)}
      <div className={styles.neonSun} />
      <div className={styles.neonFloor}><div className={styles.neonGrid} /></div>
      <div className={styles.neonGlow} />
    </>
  )
}

const CONSTELLATIONS: { at: React.CSSProperties; pts: [number, number][]; lines: string }[] = [
  // a knight's head
  { at: { left: '6%', bottom: '10%' }, pts: [[10, 90], [30, 50], [22, 30], [40, 10], [60, 30], [54, 50], [70, 90]], lines: '10,90 30,50 22,30 40,10 60,30 54,50 70,90 10,90' },
  // a king's cross and crown
  { at: { right: '6%', bottom: '18%' }, pts: [[20, 90], [30, 50], [60, 50], [70, 90], [45, 10], [45, 30]], lines: '20,90 30,50 60,50 70,90 20,90 M45,10 45,50 M35,22 55,22' },
]

function Stars() {
  return (
    <>
      <div className={styles.nebula} />
      {STARS.map((s, i) => <i key={i} className={styles.star} style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.s}cqmin`, height: `${s.s}cqmin`, animationDelay: `-${s.d}s` }} />)}
      <div className={styles.moon} />
      {CONSTELLATIONS.map((c, k) => (
        <svg key={k} className={styles.constellation} style={c.at} viewBox="0 0 80 100" aria-hidden="true">
          <path d={`M${c.lines}`} />
          {c.pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.6 : 2.4} />)}
        </svg>
      ))}
    </>
  )
}

const TOYS: { icon: IconName; cls: string; style: React.CSSProperties }[] = [
  { icon: 'queen', cls: 'toyYellow', style: { right: '-8cqmin', top: '-6cqmin', height: '62cqmin', rotate: '16deg' } },
  { icon: 'pawn', cls: 'toyPink', style: { left: '-14cqmin', bottom: '-8cqmin', height: '70cqmin', rotate: '-14deg', animationDelay: '-4s' } },
  { icon: 'rook', cls: 'toyBlue', style: { right: '-10cqmin', bottom: '-12cqmin', height: '48cqmin', rotate: '10deg', animationDelay: '-8s' } },
  { icon: 'knight', cls: 'toyPurple', style: { left: '-6cqmin', top: '8cqmin', height: '30cqmin', rotate: '-8deg', animationDelay: '-2s' } },
]

function Toys() {
  return (
    <>
      <div className={styles.toyLight} />
      {TOYS.map((t, k) => <Icon key={k} name={t.icon} className={`${styles.toy} ${styles[t.cls]}`} style={t.style} />)}
      {STARS.slice(0, 10).map((s, i) => <i key={i} className={styles.bokeh} style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.s * 5}cqmin`, height: `${s.s * 5}cqmin` }} />)}
    </>
  )
}

function Cafe() {
  return (
    <>
      <div className={styles.wood} />
      <div className={styles.cafeBoard} />
      <div className={styles.sheet}>
        <b>Rank &amp; File Club</b>
        <span>1. e4 e5</span><span>2. Nf3 Nc6</span><span>3. Bb5 a6</span><span>4. Ba4 Nf6</span>
      </div>
      <div className={styles.cup}><div className={styles.steam} /></div>
      <div className={styles.lamp} />
    </>
  )
}

const SCENES: Record<BackdropId, () => React.ReactElement> = { paper: Paper, neon: Neon, stars: Stars, toys: Toys, cafe: Cafe }

export default memo(function Backdrop({ id, dim = false, still = false }: { id: BackdropId; dim?: boolean; still?: boolean }) {
  const Scene = SCENES[id] ?? Paper
  return (
    <div className={`${styles.backdrop} ${styles[id]}`} data-still={still ? '1' : undefined} aria-hidden="true">
      <Scene />
      <div className={styles.veil} data-dim={dim ? '1' : undefined} />
    </div>
  )
})
