import { FiMenu, FiMusic, FiVolumeX } from 'react-icons/fi'
import type { AvatarSpec } from '../../lib/avanti/avatar'
import { UNITS, type Lang, UI } from '../../lib/avanti/course'
import { Avatar3D } from './Avatar'
import { panelSrc } from './Scenery'
import styles from './Avanti.module.css'

/** The first cities of the journey scroll slowly behind the title, twice over so the loop has no seam */
const REEL = UNITS.slice(0, 6)

/**
 * The title screen, shown every time the game opens: the journey drifting by behind a marble plaque with the name,
 * your character (once you have one) and one button. Its tap is also the tap that lets the music start.
 */
export function Title({ lang, name, avatar, ready, started, music, onMusic, onMenu, onPlay }: {
  lang: Lang; name: string; avatar: AvatarSpec; ready: boolean; started: boolean; music: boolean
  onMusic: () => void; onMenu: () => void; onPlay: () => void
}) {
  const t = UI[lang]
  return (
    <div className={styles.title}>
      <div className={styles.titleReel} aria-hidden="true">
        {[...REEL, ...REEL].map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- decorative backdrop
          <img key={i} src={panelSrc(u)} alt="" loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />
        ))}
      </div>
      <div className={styles.titleShade} aria-hidden="true" />
      <button type="button" className={`${styles.iconBtn} ${styles.titleMenu}`} onClick={onMenu} aria-label={t.menu}><FiMenu /></button>
      {ready && (
        <button type="button" className={`${styles.iconBtn} ${styles.titleMusic}`} onClick={onMusic} aria-label={t.music} aria-pressed={music}>
          {music ? <FiMusic /> : <FiVolumeX />}
        </button>
      )}
      <div className={styles.titleInner}>
        <div className={styles.unitBanner} style={{ ['--unit' as string]: '#f2784b', ['--unitShade' as string]: '#b4431d' }}>
          <span className={styles.ribbon} aria-hidden="true" />
          <div className={`${styles.plaque} ${styles.titlePlaque}`}>
            <p className={styles.unitNum}>Italiano · città per città</p>
            <h1 className={styles.titleLogo}>Avanti<em>!</em></h1>
            <span className={styles.flourish} aria-hidden="true" />
            <p className={styles.titleTag}>{t.tagline}</p>
          </div>
        </div>
        {ready && (
          <div className={styles.titleYou}>
            <div className={styles.titleStage}><Avatar3D spec={avatar} turntable /></div>
            <p className={styles.titleHello}>Ciao, {name}!</p>
          </div>
        )}
        <button type="button" className={`${styles.btn} ${styles.titleBtn}`} onClick={onPlay}>
          {!ready ? 'Inizia' : started ? 'Continua' : 'Andiamo!'}
        </button>
      </div>
    </div>
  )
}
