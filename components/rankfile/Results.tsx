import { useEffect, useState } from 'react'
import { LEVELS, type LevelDef } from '../../lib/rankfile/levels'
import type { LessonOutcome } from './Lesson'
import Icon from './Icons'
import styles from './RankFile.module.css'

const secs = (ms: number) => (ms / 1000).toFixed(1)
/** 37.2s, or 1:05 from a minute up */
const clock = (ms: number) => {
  const s = ms / 1000
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
}

/** End of a lesson: stars, XP, accuracy, speed, streak, and every mistake with its answer */
export default function Results({ outcome, level, streak, streakGrew, goal, todayXp, onHome, onRetry, onNext }: {
  outcome: LessonOutcome
  level?: LevelDef
  streak: number
  streakGrew: boolean
  goal: number
  todayXp: number
  onHome: () => void
  onRetry: () => void
  onNext?: () => void
}) {
  const { answers, passed, xp, stars, bonus } = outcome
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
  const next = level && LEVELS.find(l => l.n === level.n + 1)
  const goalHit = todayXp >= goal && todayXp - xp < goal

  return (
    <div className={styles.results}>
      <div className={styles.resultsCard}>
        <p className={styles.kicker}>{level ? `Level ${level.n} · ${level.title}` : 'Practice'}</p>
        <h1 className={styles.resultsTitle}>{passed ? (stars === 3 ? 'Flawless!' : 'Lesson complete!') : 'Out of hearts'}</h1>
        {level && (
          <div className={styles.bigStars} aria-label={`${stars} of 3 stars`}>
            {[1, 2, 3].map(k => <Icon key={k} name="star" className={k <= stars && shown >= k ? styles.starOn : styles.starOff} />)}
          </div>
        )}
        {!passed && <p className={styles.dim}>Three mistakes end a lesson. The XP you earned still counts.</p>}
        {passed && level && stars < 3 && (
          <p className={styles.starHint}>
            {misses.length === 0
              ? <>Third star: no mistakes <b>and</b> an average under <b>{secs(outcome.fast)}s</b>. You were {secs(avg - outcome.fast)}s off.</>
              : misses.length === 1
                ? <>Third star: no mistakes, averaging under {secs(outcome.fast)}s.</>
                : <>Two stars: at most one mistake. Three: none, averaging under {secs(outcome.fast)}s.</>}
          </p>
        )}

        <div className={`${styles.tiles} ${styles.resultTiles}`}>
          <div className={styles.tile} style={{ ['--tile' as string]: '#ffb020' }}><span>Total XP</span><b>+{xp}</b>{bonus > 0 && <small>incl. {bonus} bonus</small>}</div>
          <div className={styles.tile} style={{ ['--tile' as string]: '#3fe08a' }}><span>Accuracy</span><b>{Math.round((right / Math.max(1, answers.length)) * 100)}%</b><small>{right} of {answers.length}</small></div>
          <div className={styles.tile} style={{ ['--tile' as string]: '#33b7f5' }}><span>Avg. time</span><b>{secs(avg)}s</b>{fastest < Infinity && <small>fastest {secs(fastest)}s</small>}</div>
          <div className={styles.tile} style={{ ['--tile' as string]: '#ff4d8d' }}><span>Total time</span><b>{clock(total)}</b><small>thinking, {answers.length} answers</small></div>
        </div>

        <div className={styles.streakLine}>
          <span className={styles.flame} data-on={streak > 0 ? '1' : undefined}><Icon name="flame" /></span>
          {streakGrew ? <span><b>{streak} day streak!</b> Come back tomorrow to keep it going.</span>
            : streak > 0 ? <span><b>{streak} day streak.</b> Today already counts.</span>
              : <span>Finish a lesson to start a streak.</span>}
        </div>
        {goalHit && <p className={styles.goalHit}><Icon name="target" /> Daily goal of {goal} XP reached</p>}

        {misses.length > 0 && (
          <div className={styles.misses}>
            <h3>To review</h3>
            <ul>
              {misses.map((a, k) => (
                <li key={k}>
                  <code className={styles.good}>{a.ex.answer}</code>
                  <span className={styles.dim}>{a.typed === null ? 'ran out of time' : <>you {a.ex.kind === 'find-square' ? 'tapped' : 'typed'} <code className={styles.badCode}>{a.typed}</code></>}{a.ex.pov === 'b' ? ' · as Black' : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className={styles.resultsBtns}>
          {passed && onNext && next ? <button className={styles.btn} onClick={onNext}>Next: {next.title}</button> : null}
          <button className={passed && onNext && next ? styles.btnGhost : styles.btn} onClick={onRetry}>{passed ? 'Play again' : 'Try again'}</button>
          <button className={styles.btnGhost} onClick={onHome}>Back to the path</button>
        </div>
      </div>
    </div>
  )
}
