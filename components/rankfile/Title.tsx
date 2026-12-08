import { useEffect } from 'react'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import type { Board3D } from '../../lib/rankfile/board3d'
import Avatar from './Avatar'
import BoardView from './BoardView'
import { roman, tierFor } from './Crest'
import Icon, { type IconName } from './Icons'
import Logo from './Logo'
import styles from './RankFile.module.css'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const DRIFT: { icon: IconName; x: string; y: string; s: number; d: number }[] = [
  { icon: 'knight', x: '6%', y: '14%', s: 120, d: 0 },
  { icon: 'rook', x: '84%', y: '10%', s: 96, d: 3 },
  { icon: 'bishop', x: '88%', y: '64%', s: 130, d: 6 },
  { icon: 'pawn', x: '10%', y: '70%', s: 84, d: 2 },
  { icon: 'queen', x: '46%', y: '86%', s: 70, d: 4 },
  { icon: 'king', x: '70%', y: '30%', s: 60, d: 8 },
]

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
        <Icon name="users" /><b>Friends</b><small>league &amp; invites</small>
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
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); if (isNew) onEdit(); else onPlay() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isNew, onEdit, onPlay])

  return (
    <div className={styles.title}>
      <div className={styles.titleBoard} aria-hidden="true">
        <BoardView idle onReady={(b: Board3D) => b.setPosition(START_FEN)} />
      </div>
      <div className={styles.titleShade} aria-hidden="true" />
      <div className={styles.titleDrift} aria-hidden="true">
        {DRIFT.map(d => <Icon key={d.icon} name={d.icon} size={d.s} style={{ left: d.x, top: d.y, animationDelay: `-${d.d}s` }} />)}
      </div>
      <div className={styles.titleControls}>{controls}</div>

      <div className={`${styles.titleMain} ${styles.enter}`}>
        <Logo />
        <div className={styles.titleTagWrap}>
          <p className={styles.titleTag}>Speak fluent chess</p>
        </div>

        {isNew ? (
          <div className={styles.titleCard}>
            <Avatar spec={null} size={86} />
            <div>
              <b>New here?</b>
              <p className={styles.dim}>Make a player, then start with the board’s sixty-four names.</p>
            </div>
          </div>
        ) : (
          <button className={`${styles.titleCard} ${styles.titleCardBtn}`} onClick={onEdit} aria-label="Edit your player">
            <Avatar spec={avatar} size={86} prestige={prestige} />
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
            : <button className={`${styles.btn} ${styles.titlePlay}`} onClick={onPlay}>Play</button>}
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
