import { useEffect } from 'react'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { DEFAULT_AVATAR } from './Avatar'
import Figurine from './Figurine'
import { roman, tierFor } from './Crest'
import Icon from './Icons'
import Logo from './Logo'
import styles from './RankFile.module.css'


/** The three ways to play besides the path: today's Daily, a minute of Blitz, friends and boards */
export function Modes({ dailyNo, dailyDone, blitzBest, onDaily, onBlitz, onSocial }: {
  dailyNo: number; dailyDone: boolean; blitzBest: number; onDaily: () => void; onBlitz: () => void; onSocial: () => void
}) {
  return (
    <div className={styles.modes}>
      <button className={`${styles.mode} ${styles.modeDaily}`} onClick={onDaily} data-done={dailyDone ? '1' : undefined}>
        {!dailyDone && <span className={styles.modeDot} aria-label="new" />}
        <Icon name="calendar" /><b>Daily #{dailyNo}</b><small>{dailyDone ? 'played: see the board' : '10 prompts, 1 go'}</small>
      </button>
      <button className={`${styles.mode} ${styles.modeBlitz}`} onClick={onBlitz}>
        <Icon name="timer" /><b>Blitz</b><small>{blitzBest ? `best ${blitzBest.toLocaleString('en-GB')}` : '60 seconds'}</small>
      </button>
      <button className={`${styles.mode} ${styles.modeFriends}`} onClick={onSocial}>
        <Icon name="users" /><b>Friends</b><small>world &amp; league</small>
      </button>
    </div>
  )
}

/**
 * The title screen: the logo over a turning 3D board, the player card, and the way in.
 * First visit: the only way in is making a player. Enter starts playing.
 */
export default function Title({ avatar, name, prestige, streak, xp, controls, dailyNo, dailyDone, blitzBest, onPlay, onPractice, onProgress, onEdit, onDaily, onBlitz, onSocial }: {
  avatar: AvatarSpec | null
  name: string
  prestige: number
  streak: number
  xp: number
  /** music / sound / menu buttons, shared with the top bar */
  controls: React.ReactNode
  onPlay: () => void
  onPractice: () => void
  onProgress: () => void
  onEdit: () => void
  dailyNo: number
  dailyDone: boolean
  blitzBest: number
  onDaily: () => void
  onBlitz: () => void
  onSocial: () => void
}) {
  const isNew = !avatar || !name
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (isNew) onEdit(); else onPlay() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isNew, onEdit, onPlay])

  return (
    <div className={styles.title}>
      <div className={styles.titleControls}>{controls}</div>

      <div className={`${styles.titleMain} ${styles.enter}`}>
        <Logo />
        <div className={styles.titleTagWrap}>
          <p className={styles.titleTag}>Speak fluent chess</p>
        </div>

        {isNew ? (
          <div className={styles.titleCard}>
            <Figurine spec={DEFAULT_AVATAR} />
            <div>
              <b>New here?</b>
              <p className={styles.dim}>Make a player, then start with the board’s sixty-four names.</p>
            </div>
          </div>
        ) : (
          <button className={`${styles.titleCard} ${styles.titleCardBtn}`} onClick={onEdit} aria-label="Edit your player">
            <Figurine spec={avatar} />
            <div>
              <b>{name}</b>
              <p className={styles.dim}>{prestige ? `Prestige ${roman(prestige)} · ${tierFor(prestige).name}` : 'Notation apprentice'}</p>
              <p className={styles.titleStats}><span><Icon name="flame" /> {streak} day{streak === 1 ? '' : 's'}</span><span><Icon name="bolt" /> {xp.toLocaleString('en-GB')} XP</span></p>
            </div>
            <span className={styles.titleEdit}><Icon name="tag" /> Edit</span>
          </button>
        )}

        <div className={styles.titleButtons}>
          {isNew
            ? <button className={`${styles.btn} ${styles.titlePlay}`} onClick={onEdit}>Create your player</button>
            : <button className={`${styles.btn} ${styles.titlePlay}`} onClick={onPlay}>▶　Play</button>}
          {!isNew && (
            <>
              <Modes dailyNo={dailyNo} dailyDone={dailyDone} blitzBest={blitzBest} onDaily={onDaily} onBlitz={onBlitz} onSocial={onSocial} />
              <div className={styles.titleMinor}>
                <button className={styles.btnGhost} onClick={onPractice}><Icon name="bolt" /> Practice</button>
                <button className={styles.btnGhost} onClick={onProgress}><Icon name="chart" /> Progress</button>
              </div>
            </>
          )}
        </div>
        <p className={styles.titleHint}>press <kbd>Enter</kbd></p>
      </div>
    </div>
  )
}
