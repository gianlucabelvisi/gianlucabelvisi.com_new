import type { CSSProperties } from 'react'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { DEFAULT_AVATAR } from './Avatar'
import Figurine from './Figurine'
import Icon from './Icons'
import PlayerPortrait from './PlayerPortrait'
import styles from './RankFile.module.css'

// Thin maple curls, stained veneer and brass stars launched from the podium.
export default function Victory({
  player,
  guests,
  royal = false,
}: {
  player: AvatarSpec | null
  guests: (AvatarSpec | null)[]
  royal?: boolean
}) {
  return (
    <div className={styles.podium} data-royal={royal || undefined} aria-hidden="true">
      <div className={styles.shavings}>
        {Array.from({ length: royal ? 64 : 32 }, (_, i) => (
          <i
            key={i}
            style={
              {
                '--x': (i % 2 ? 1 : -1) * (28 + ((i * 71) % 257)) + 'px',
                '--y': -(72 + ((i * 37) % 140)) + 'px',
                '--spin': (i % 2 ? 1 : -1) * (220 + i * 13) + 'deg',
                '--delay': (i % 16) * 26 + Math.floor(i / 16) * 490 + 'ms',
              } as CSSProperties
            }
          />
        ))}
      </div>
      {[0, 1].map((side) => (
        <span className={styles.court} key={side}>
          {guests.slice(side * 2, side * 2 + 2).map((guest, k) => (
            <PlayerPortrait key={k} spec={{ ...(guest ?? DEFAULT_AVATAR), e: 2, m: 6, w: 2 }} prestige={0} size={46} />
          ))}
        </span>
      ))}
      <span className={styles.champion}>
        {royal && <Icon name="crown" />}
        <Figurine spec={{ ...(player ?? DEFAULT_AVATAR), e: 2, w: 2, m: 6 }} reaction="cheer" />
      </span>
    </div>
  )
}

