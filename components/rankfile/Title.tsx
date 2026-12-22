import { useEffect } from 'react'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { DEFAULT_AVATAR } from './Avatar'
import Figurine from './Figurine'
import { roman, tierFor } from './Crest'
import Icon from './Icons'
import Logo from './Logo'
import styles from './RankFile.module.css'


/** The ways to play besides the path: today's Daily, a minute of Blitz, the Game room, friends and boards */
export function Modes({ dailyNo, dailyDone, blitzBest, waiting, onDaily, onBlitz, onGames, onSocial }: {
  dailyNo: number; dailyDone: boolean; blitzBest: number
  /** rounds friends have sent that are still to play */
  waiting: number
  onDaily: () => void; onBlitz: () => void; onGames: () => void; onSocial: () => void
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
      <button className={`${styles.mode} ${styles.modeGames}`} onClick={onGames}>
        <Icon name="book" /><b>Games</b><small>famous &amp; yours</small>
      </button>
      <button className={`${styles.mode} ${styles.modeFriends}`} onClick={onSocial}>
        {waiting > 0 && <span className={styles.modeDot} aria-hidden="true" />}
        <Icon name="users" /><b>Friends</b><small>{waiting ? `${waiting} waiting` : 'world & league'}</small>
      </button>
    </div>
  )
}

/**
 * The title screen: the logo over a turning 3D board, the player card, and the way in.
 * First visit: three squares to read, then the player maker. Enter starts playing.
 */
export default function Title({ avatar, name, prestige, streak, xp, controls, dailyNo, dailyDone, blitzBest, waiting, due, onPlay, onTry, onCode, onPractice, onProgress, onEdit, onDaily, onBlitz, onGames, onSocial }: {
  avatar: AvatarSpec | null
  name: string
  prestige: number
  streak: number
  xp: number
  /** music / sound / menu buttons, shared with the top bar */
  controls: React.ReactNode
  onPlay: () => void
  /** a first-time visitor's three squares */
  onTry: () => void
  /** bring a player over from another device */
  onCode: () => void
  onPractice: () => void
  onProgress: () => void
  onEdit: () => void
  dailyNo: number
  dailyDone: boolean
  blitzBest: number
  waiting: number
  /** missed prompts ready to be asked again */
  due: number
  onDaily: () => void
  onBlitz: () => void
  onGames: () => void
  onSocial: () => void
}) {
  const isNew = !avatar || !name
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (isNew) onTry(); else onPlay() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isNew, onTry, onPlay])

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
              <p className={styles.dim}>Read your first three squares. No account, no clock.</p>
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
            ? <><button className={`${styles.btn} ${styles.titlePlay}`} onClick={onTry}>▶　Try it</button>
              <button className={styles.linkBtn} onClick={onCode}>I have a player on another device</button></>
            : <button className={`${styles.btn} ${styles.titlePlay}`} onClick={onPlay}>▶　Play</button>}
          {!isNew && (
            <>
              <Modes dailyNo={dailyNo} dailyDone={dailyDone} blitzBest={blitzBest} waiting={waiting} onDaily={onDaily} onBlitz={onBlitz} onGames={onGames} onSocial={onSocial} />
              <div className={styles.titleMinor}>
                <button className={styles.btnGhost} onClick={onPractice}><Icon name="bolt" /> Practice{due > 0 && <span className={styles.due}>{due} to retry</span>}</button>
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
