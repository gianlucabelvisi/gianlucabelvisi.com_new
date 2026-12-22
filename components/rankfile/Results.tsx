import Victory from './Victory'
import Figurine from './Figurine'
import { bossFor } from './bosses'
import { useEffect, useState } from 'react'
import { LEVELS, type LevelDef } from '../../lib/rankfile/levels'
import type { LessonOutcome } from './Lesson'
import Icon from './Icons'
import PlayerPortrait from './PlayerPortrait'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { sfx } from '../../lib/rankfile/audio'
import type { Reward } from '../../lib/rankfile/rewards'
import styles from './RankFile.module.css'

const secs = (ms: number) => (ms / 1000).toFixed(1)
/** 37.2s, or 1:05 from a minute up */
const clock = (ms: number) => {
  const s = ms < 59950 ? ms / 1000 : Math.round(ms / 1000)
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** End of a lesson: stars, XP, accuracy, speed, streak, and every mistake with its answer */
/** Where a game came from: the path, practice, the Daily, Blitz, a friend's challenge, the Game room, a round for one
    friend (a rematch or a direct challenge), or a visitor's first squares */
export type GameKind = 'path' | 'practice' | 'daily' | 'blitz' | 'challenge' | 'game' | 'duel' | 'taster'
export interface RankInfo { rank: number; total: number; counted: boolean; best: number }
export interface Rival { name: string; avatar: AvatarSpec | null; prestige: number; score: number }

export default function Results({ nextLevel, guests, onPromote, outcome, kind, level, label, me, streak, streakGrew, goal, todayXp, rank, rival, newBest, prize, wearing, onWear, freeze, duel, onRematch, onNudge, onHome, onRetry, onNext, onShare, onChallenge, onBoard }: {
  /** the boss's avatar part, just won */
  prize?: Reward
  wearing?: boolean
  onWear?: () => void
  /** this game earned a streak freeze */
  freeze?: boolean
  /** a round for one friend: whom, and whether it has reached them */
  duel?: { name: string; state: 'sending' | 'sent' | 'failed' }
  /** answer a challenge with a new round */
  onRematch?: () => void
  onNudge?: () => Promise<string>
  nextLevel?: LevelDef
  guests: (AvatarSpec | null)[]
  onPromote?: () => void
  outcome: LessonOutcome
  kind: GameKind
  level?: LevelDef
  /** the kicker for modes without a level: "Daily #8", "Blitz" */
  label?: string
  /** your avatar, for the head-to-head */
  me?: { avatar: AvatarSpec | null; prestige: number }
  streak: number
  streakGrew: boolean
  goal: number
  todayXp: number
  /** the place on the board for scored modes: pending while the server answers, null offline */
  rank?: RankInfo | null | 'pending'
  /** the friend who sent the challenge */
  rival?: Rival | null
  newBest?: boolean
  onHome: () => void
  onRetry?: () => void
  onNext?: () => void
  /** share the result; resolves to a line to show ("Copied") */
  onShare?: () => Promise<string>
  /** send this exact round to a friend; resolves to a line to show */
  onChallenge?: () => Promise<string>
  onBoard?: () => void
}) {
  const { answers, passed, xp, stars, bonus } = outcome
  const boss = kind === 'path' ? bossFor(level) : undefined
  const right = answers.filter(a => a.ok).length
  const total = answers.reduce((s, a) => s + a.ms, 0)
  const avg = total / Math.max(1, answers.length)
  const fastest = Math.min(...answers.filter(a => a.ok).map(a => a.ms), Infinity)
  const misses = answers.filter(a => !a.ok)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const t = [300, 650, 1000].map((d, k) => setTimeout(() => setShown(k + 1), d))
    return () => t.forEach(clearTimeout)
  }, [])
  const next = nextLevel
  const goalHit = todayXp >= goal && todayXp - xp < goal
  const scored = outcome.mode !== 'lesson'
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = (fn?: () => Promise<string>) => async () => {
    if (!fn || busy) return
    setBusy(true)
    try { setNote(await fn()) } finally { setBusy(false) }
  }
  useEffect(() => { if (shown > 0 && !scored && shown <= stars) sfx('star', shown - 1) }, [shown, scored, stars])
  const won = rival ? outcome.score > rival.score : false

  const hasNext = !scored && passed && !!onNext && !!next
  const shareBtn = onShare && (passed || scored) && <button key="share" className={styles.socialBtn} onClick={run(onShare)} disabled={busy}><Icon name="share" /> Share result</button>
  const challengeBtn = onChallenge && passed && <button key="ch" className={styles.socialBtn} data-c="pink" onClick={run(onChallenge)} disabled={busy}><Icon name="swords" /> Challenge a friend</button>
  const retryLabel = boss ? 'Rematch' : passed ? 'Play again' : 'Try again'
  const homeBtn = <button key="home" className={styles.btnGhost} onClick={onHome}>{kind === 'duel' ? 'Back to Friends' : scored ? 'Home' : kind === 'game' ? 'Back to the Game room' : 'Back to the path'}</button>
  const boardBtn = onBoard && <button key="board" className={styles.btnGhost} onClick={onBoard}><Icon name="trophy" /> Leaderboard</button>
  let primary: React.ReactNode
  let secondary: React.ReactNode[] = []
  let social: React.ReactNode[] = []
  if (onPromote) {
    primary = <button className={styles.btnPrestige} onClick={onPromote}>Explore prestige</button>
    secondary = [homeBtn, onRetry && <button key="retry" className={styles.btnGhost} onClick={onRetry}>Rematch</button>]
    social = [shareBtn, challengeBtn]
  } else if (hasNext) {
    primary = <button className={`${styles.btn} ${styles.btnWide}`} onClick={onNext}>Next: {next!.title}</button>
    secondary = [onRetry && <button key="retry" className={styles.btnGhost} onClick={onRetry}>{retryLabel}</button>, homeBtn]
    social = [shareBtn, challengeBtn]
  } else if (duel) {
    primary = duel.state === 'sent' && onNudge
      ? <button className={`${styles.btn} ${styles.btnWide}`} onClick={run(onNudge)} disabled={busy}><Icon name="share" /> Tell {duel.name}</button>
      : homeBtn
    secondary = duel.state === 'sent' && onNudge ? [homeBtn] : []
  } else if (onRematch) {
    primary = <button className={`${styles.btn} ${styles.btnWide}`} onClick={onRematch}><Icon name="swords" /> Rematch</button>
    secondary = [homeBtn]
    social = [shareBtn]
  } else if (onRetry) {
    primary = <button className={`${styles.btn} ${styles.btnWide}`} onClick={onRetry}>{retryLabel}</button>
    secondary = [boardBtn, homeBtn]
    social = [shareBtn, challengeBtn]
  } else {
    // the Daily and challenges: the result is the thing to share
    primary = onShare
      ? <button className={`${styles.btn} ${styles.btnWide}`} style={{ ['--unit' as string]: 'var(--rf-sky)', ['--unitShade' as string]: 'var(--rf-skyShade)' }} onClick={run(onShare)} disabled={busy}><Icon name="share" /> Share result</button>
      : homeBtn
    secondary = onShare ? [boardBtn, homeBtn] : [boardBtn]
    social = [challengeBtn]
  }
  secondary = secondary.filter(Boolean)
  social = social.filter(Boolean)

  const navigation = (
    <div className={styles.actions}>
      {primary}
      {secondary.length > 0 && <div className={styles.actionsRow} data-n={secondary.length}>{secondary}</div>}
    </div>
  )

  return (
    <div className={styles.results}>
      <div className={styles.resultsCard} data-lesson={!scored || undefined} data-victory={boss && passed || undefined}>
        {boss && <div className={styles.bossRibbon}><Icon name="crown" /> {passed ? `${boss.name} defeated` : `${boss.name} wins`}</div>}
        {boss && passed ? <Victory guests={guests} player={me?.avatar ?? null} royal={level?.id==='master'} /> : me?.avatar && !rival && <div className={styles.reaction} data-win={passed}>
          <Figurine spec={{ ...me.avatar, e: passed ? 2 : 4, m: passed ? 6 : 7 }} />
        </div>}
        <p className={styles.kicker}>{label ?? (level ? `Level ${level.n} · ${level.title}` : 'Practice')}</p>
        {scored ? (
          <>
            <h1 className={styles.resultsTitle}>{rival ? (won ? 'You win!' : outcome.score === rival.score ? 'A draw!' : 'So close!') : outcome.mode === 'blitz' ? 'Time!' : right === answers.length ? 'Perfect!' : 'Done!'}</h1>
            {newBest && <span className={styles.newBest}>New best</span>}
            <div className={styles.bigScore}>{outcome.score.toLocaleString('en-GB')}</div>
            <p className={styles.kicker}>points{outcome.mode === 'blitz' ? ` · ${right} right in a minute` : ''}</p>
            {outcome.mode !== 'blitz' && (
              <div className={styles.shareGrid} aria-label={`${right} of ${answers.length} right`}>
                {answers.map((a, k) => <i key={k} data-ok={a.ok ? '1' : undefined} style={{ ['--k' as string]: k }} />)}
              </div>
            )}
            {rank !== undefined && (
              <span className={styles.rankLine}>
                <Icon name="trophy" />
                {rank === 'pending' ? 'Checking the leaderboard…'
                  : rank === null ? 'Offline: not on the leaderboard'
                    : !rank.counted && kind === 'daily' ? `Practice round: your first go (${rank.best.toLocaleString('en-GB')}) is on the board`
                      : `#${rank.rank} of ${rank.total}${outcome.mode === 'blitz' && rank.best > outcome.score ? ` · best ${rank.best.toLocaleString('en-GB')}` : ''}`}
              </span>
            )}
            {duel && <p className={styles.rankLine} role="status"><Icon name="swords" /> {duel.state === 'sending' ? `Sending it to ${duel.name}…` : duel.state === 'sent' ? `Sent to ${duel.name}` : `Not sent: ${duel.name} may already have five rounds waiting`}</p>}
            {rival && (
              <div className={styles.vs}>
                <div data-win={won ? '1' : undefined}>{me && <PlayerPortrait spec={me.avatar} size={56} prestige={me.prestige} />}<span>You</span><b>{outcome.score.toLocaleString('en-GB')}</b></div>
                <i>vs</i>
                <div data-win={!won && outcome.score !== rival.score ? '1' : undefined}><PlayerPortrait spec={rival.avatar} size={56} prestige={rival.prestige} /><span>{rival.name}</span><b>{rival.score.toLocaleString('en-GB')}</b></div>
              </div>
            )}
          </>
        ) : <h1 className={styles.resultsTitle}>{boss && passed ? (level?.n === LEVELS.length ? 'The throne is yours!' : `Unit ${level?.unit} conquered!`) : passed ? (stars === 3 ? 'Flawless!' : 'Lesson complete!') : outcome.expired ? 'Time’s up' : 'Out of hearts'}</h1>}
        {(level || kind === 'game') && !scored && (
          <div className={styles.bigStars} aria-label={`${stars} of 3 stars`}>
            {[1, 2, 3].map(k => <Icon key={k} name="star" className={k <= stars && shown >= k ? styles.starOn : styles.starOff} />)}
          </div>
        )}
        {prize && me?.avatar && (
          <div className={styles.prize}>
            <Figurine spec={{ ...me.avatar, [prize.part]: prize.kind }} />
            <div><p className={styles.kicker}>You won</p><b>{prize.name}</b></div>
            <button className={styles.btnGhost} onClick={onWear} disabled={wearing}>{wearing ? 'Wearing it' : 'Wear it'}</button>
          </div>
        )}
        {navigation}
        {!passed && <p className={styles.dim}>{outcome.expired ? 'The duel clock ran out.' : 'Three mistakes end a lesson.'} The XP you earned still counts.</p>}
        {passed && boss && stars < 3 && <p className={styles.starHint}>Three stars for a perfect duel in {clock(Math.round(outcome.fast * answers.length))} or less.</p>}
        {passed && !boss && (level || kind === 'game') && stars < 3 && (
          <p className={styles.starHint}>
            {misses.length === 0
              ? <>Third star: no mistakes <b>and</b> an average under <b>{secs(outcome.fast)}s</b>. You were {secs(avg - outcome.fast)}s off.</>
              : misses.length === 1
                ? <>Third star: no mistakes, averaging under {secs(outcome.fast)}s.</>
                : <>Two stars: at most one mistake. Three: none, averaging under {secs(outcome.fast)}s.</>}
          </p>
        )}

        <div className={`${styles.tiles} ${styles.resultTiles}`}>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-sun)' }}><span>Total XP</span><b>+{xp}</b>{bonus > 0 && <small>incl. {bonus} bonus</small>}</div>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-mint)' }}><span>Accuracy</span><b>{Math.round((right / Math.max(1, answers.length)) * 100)}%</b><small>{right} of {answers.length}</small></div>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-sky)' }}><span>Avg. time</span><b>{secs(avg)}s</b>{fastest < Infinity && <small>fastest {secs(fastest)}s</small>}</div>
          <div className={styles.tile} style={{ ['--tile' as string]: 'var(--rf-pink)' }}><span>Total time</span><b>{clock(total)}</b><small>thinking, {answers.length} answers</small></div>
        </div>

        <div className={styles.streakLine}>
          <span className={styles.flame} data-on={streak > 0 ? '1' : undefined}><Icon name="flame" /></span>
          {streakGrew ? <span><b>{streak} day streak!</b> Come back tomorrow to keep it going.</span>
            : streak > 0 ? <span><b>{streak} day streak.</b> Today already counts.</span>
              : <span>Finish a lesson to start a streak.</span>}
          {freeze && <span className={styles.goalChip} data-freeze=""><Icon name="snow" /> Streak freeze earned</span>}
          {goalHit && <span className={styles.goalChip}><Icon name="target" /> Daily goal reached</span>}
        </div>

        {misses.length > 0 && (
          <details className={styles.misses}>
            <summary>Review {misses.length} {misses.length === 1 ? 'mistake' : 'mistakes'}</summary>
            <ul>
              {misses.map((a, k) => (
                <li key={k}>
                  <code className={styles.good}>{a.ex.answer}</code>
                  <span className={styles.dim}>{a.typed === null ? 'ran out of time' : <>you {a.ex.kind.startsWith('name-') ? 'typed' : 'tapped'} <code className={styles.badCode}>{a.typed}</code></>}{a.ex.pov === 'b' ? ' · as Black' : ''}</span>
                </li>
              ))}
            </ul>
          </details>
        )}

        {social.length > 0 && (
          <div className={styles.actions}>
            <div className={styles.socialRow}>{social}</div>
          </div>
        )}
        {note && <p className={styles.actionNote} role="status">{note}</p>}
      </div>
    </div>
  )
}
