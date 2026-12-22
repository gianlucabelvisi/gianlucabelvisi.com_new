import { useEffect, useRef, useState } from 'react'
import { FiPause, FiPlay, FiMenu, FiMusic, FiVolumeX } from 'react-icons/fi'
import type { AvatarSpec } from '../../lib/avanti/avatar'
import { type Lang, UI } from '../../lib/avanti/course'
import { Portrait } from './Avatar'
import styles from './Avanti.module.css'

const journeyLabels = {
  en: ['Pause the journey', 'Play the journey'],
  ru: ['Приостановить путешествие', 'Продолжить путешествие'],
  es: ['Pausar el viaje', 'Reanudar el viaje'],
  fr: ['Suspendre le voyage', 'Reprendre le voyage'],
}

function Journey({ lang }: { lang: Lang }) {
  const view = useRef<HTMLDivElement>(null)
  const painting = useRef<HTMLImageElement>(null)
  const phase = useRef(0)
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [pause, play] = journeyLabels[lang]

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { if (preference.matches) setPaused(true) }
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const frame = view.current!, image = painting.current!
    let distance = 0, duration = 0, request = 0, previous = 0
    // A half cosine travels from one edge to the other with zero speed at both ends.
    const draw = () => {
      const fraction = (1 - Math.cos(phase.current)) / 2
      image.style.transform = `translateY(${-fraction * distance}px)`
    }
    const resize = () => {
      distance = Math.max(0, image.offsetHeight - frame.clientHeight)
      duration = Math.max(35000, 30000 * distance / Math.max(1, frame.clientHeight))
      draw()
    }
    const tick = (now: number) => {
      if (previous && image.complete) phase.current += Math.PI * Math.min(now - previous, 80) / duration
      previous = now
      draw()
      request = requestAnimationFrame(tick)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(frame)
    observer.observe(image)
    resize()
    if (!paused) request = requestAnimationFrame(tick)
    return () => { observer.disconnect(); cancelAnimationFrame(request) }
  }, [paused])

  return (
    <>
      <div className={styles.journey} ref={view} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- one continuous full-width panorama */}
        <img ref={painting} src="/avanti/italia-arno.webp" width={724} height={2172} fetchPriority="high" alt="" />
      </div>
      <button type="button" className={`${styles.iconBtn} ${styles.titlePause}`} aria-label={paused ? play : pause} onClick={() => setPaused(v => !v)}>
        {paused ? <FiPlay /> : <FiPause />}
      </button>
    </>
  )
}

export function Title({ lang, name, avatar, ready, music, onMusic, onMenu, onPlay }: {
  lang: Lang; name: string; avatar: AvatarSpec; ready: boolean; music: boolean
  onMusic: () => void; onMenu: () => void; onPlay: () => void
}) {
  const t = UI[lang]
  return (
    <div className={styles.title}>
      <Journey lang={lang} />
      <button type="button" className={`${styles.iconBtn} ${styles.titleMenu}`} onClick={onMenu} aria-label={t.menu}><FiMenu /></button>
      <button type="button" className={`${styles.iconBtn} ${styles.titleMusic}`} onClick={onMusic} aria-label={t.music} aria-pressed={music}>
        {music ? <FiMusic /> : <FiVolumeX />}
      </button>
      <div className={styles.titleInner}>
        <h1 className={styles.titleSign}>
          <button type="button" className={styles.titleBtn} onClick={onPlay} aria-label="Avanti!">
            <span className={styles.unitNum}>Italiano · città per città</span>
            <span className={styles.titleLogo}>Avanti<em>!</em><FiPlay aria-hidden="true" fill="currentColor" /></span>
            <span className={styles.flourish} aria-hidden="true" />
            <span className={styles.titleTag}>{t.tagline}</span>
          </button>
        </h1>
        {ready && (
          <div className={styles.titleYou}>
            <Portrait spec={avatar} size={46} />
            <p className={styles.titleHello}>Ciao, {name}!</p>
          </div>
        )}
      </div>
    </div>
  )
}
