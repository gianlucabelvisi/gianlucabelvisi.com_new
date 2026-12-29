import { useEffect, useRef, useState } from 'react'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { DEFAULT_AVATAR, Detail } from './Avatar'
import Crest from './Crest'
import Figurine from './Figurine'
import styles from './RankFile.module.css'

export default function PlayerPortrait({ spec, size, prestige, lazy = false, frameless = false, facing = 0 }: {
  spec: AvatarSpec | null
  size: number
  prestige: number
  lazy?: boolean
  frameless?: boolean
  facing?: number
}) {
  const avatar = spec ?? DEFAULT_AVATAR
  const portrait = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(!lazy || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (!lazy || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '180px' })
    observer.observe(portrait.current!)
    return () => observer.disconnect()
  }, [lazy])

  return (
    <span ref={portrait} className={styles.playerPortrait} style={{ width: size }} aria-hidden="true">
      {!frameless && <Detail part="k" kind={avatar.k} spec={avatar} />}
      {visible && <Figurine spec={avatar} frameless={frameless} facing={facing} />}
      {prestige > 0 && <span className={styles.portraitMedal}><Crest prestige={prestige} size={Math.round(size * .44)} /></span>}
    </span>
  )
}
