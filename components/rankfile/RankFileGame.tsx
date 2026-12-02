import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeLesson, weakSquaresLesson, type Exercise } from '../../lib/rankfile/exercises'
import { LEVELS, PRACTICE_ID, UNITS, levelById, unlocked, type LevelDef } from '../../lib/rankfile/levels'
import {
  applyLesson, currentStreak, dayKey, dayStat, levelStat, mergeProfiles, sameProfile, shiftDay, squareIndex,
  type LessonResult, type Profile,
} from '../../lib/rankfile/profile'
import { loadMuted, loadProfile, markTipSeen, parseCode, playerCode, saveMuted, saveProfile, seenTips, setPlayerCode } from '../../lib/rankfile/storage'
import { hasBackend, pullProfile, pushProfile, type SyncStatus } from '../../lib/rankfile/sync'
import { setMuted, sfx } from '../../lib/rankfile/audio'
import type { Board3D } from '../../lib/rankfile/board3d'
import BoardView from './BoardView'
import Lesson, { type LessonOutcome } from './Lesson'
import Results from './Results'
import Stats from './Stats'
import styles from './RankFile.module.css'

type Screen =
  | { name: 'home' }
  | { name: 'lesson'; levelId: string; exercises: Exercise[]; key: number }
  | { name: 'results'; levelId: string; outcome: LessonOutcome; streakGrew: boolean }
  | { name: 'stats' }

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const PRACTICE_COLOR = '#ff7a1a'

/** Progress ring for the daily goal */
function GoalRing({ value, goal }: { value: number; goal: number }) {
  const p = Math.min(1, value / goal)
  const r = 15, c = 2 * Math.PI * r
  return (
    <svg className={styles.ring} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r={r} className={styles.ringTrack} />
      <circle cx="18" cy="18" r={r} className={styles.ringFill} strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 18 18)" />
    </svg>
  )
}

/** The level's card: what it trains, the lesson text (open the first time), and Start */
function LevelCard({ level, stars, locked, onStart, onClose }: { level: LevelDef; stars: number; locked: boolean; onStart: () => void; onClose: () => void }) {
  const [open, setOpen] = useState(() => !seenTips().includes(level.id))
  const unit = UNITS[level.unit - 1]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && !locked) onStart() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [locked, onClose, onStart])
  return (
    <div className={styles.modalWrap} onClick={onClose}>
      <div className={styles.modal} style={{ ['--unit' as string]: unit.color, ['--unitShade' as string]: unit.shade }} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={level.title}>
        <div className={styles.cardTop}>
          <span className={styles.cardIcon}>{level.icon}</span>
          <div>
            <p className={styles.kicker}>Unit {unit.n} · Level {level.n}</p>
            <h2>{level.title}</h2>
          </div>
          <span className={styles.levelStars}>{[1, 2, 3].map(k => <span key={k} className={k <= stars ? styles.starOn : styles.starOff}>★</span>)}</span>
        </div>
        {open ? (
          <div className={styles.tip}>
            <h3>{level.tip.title}</h3>
            {level.tip.body.map((p, k) => <p key={k}>{p}</p>)}
            {level.tip.examples && (
              <div className={styles.examples}>
                {level.tip.examples.map(([what, type]) => <div key={what}><span>{what}</span><code>{type}</code></div>)}
              </div>
            )}
          </div>
        ) : (
          <button className={styles.linkBtn} onClick={() => setOpen(true)}>Read the lesson again</button>
        )}
        <p className={styles.dim}>10 prompts · 10 seconds each · 3 hearts. Three stars: no mistakes, averaging under {(level.fast / 1000).toFixed(1)}s.</p>
        <div className={styles.row}>
          {locked ? <p className={styles.dim}>Finish level {level.n - 1} to unlock this one.</p> : <button className={styles.btn} onClick={onStart} autoFocus>Start lesson</button>}
          <button className={styles.btnGhost} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

/**
 * Rank & File: learn chess notation like a language. A path of levels, ten-second prompts on a 3D board,
 * XP, stars, a daily streak, and stats. Progress lives in localStorage and, when the backend is there, in
 * Convex under an anonymous code (convex/rankfile.ts), so it follows you between days and devices.
 */
export default function RankFileGame() {
  const [profile, setProfile] = useState<Profile>(() => loadProfile())
  const [code, setCode] = useState(() => playerCode())
  const [sync, setSync] = useState<SyncStatus>(hasBackend() ? 'syncing' : 'local')
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [card, setCard] = useState<string | null>(null)
  const [muted, setMutedState] = useState(() => loadMuted())
  const profileRef = useRef(profile)
  useEffect(() => { profileRef.current = profile }, [profile])
  useEffect(() => { setMuted(muted) }, [muted])

  /* ---------------- sync: local first, the server merged in when it answers */
  const push = useCallback(async (p: Profile, player: string) => {
    if (!hasBackend()) return
    setSync('syncing')
    const res = await pushProfile(player, p)
    if (res === 'error') { setSync('offline'); return }
    setSync('synced')
    const merged = mergeProfiles(profileRef.current, res)
    if (!sameProfile(merged, profileRef.current)) { setProfile(merged); saveProfile(merged) }
  }, [])

  const pull = useCallback(async (player: string, local: Profile) => {
    if (!hasBackend()) return
    setSync('syncing')
    const remote = await pullProfile(player)
    if (remote === 'error') { setSync('offline'); return }
    const merged = remote ? mergeProfiles(local, remote) : local
    if (remote && !sameProfile(merged, profileRef.current)) { setProfile(merged); saveProfile(merged) }
    if (!remote || !sameProfile(merged, remote)) {
      if (merged.updated > 0) await push(merged, player)
      else setSync('synced')
    } else setSync('synced')
  }, [push])

  const booted = useRef(false)
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    void pull(code, profileRef.current)
  }, [code, pull])

  const commit = useCallback((p: Profile) => {
    setProfile(p)
    saveProfile(p)
    void push(p, code)
  }, [code, push])

  /* ---------------- lessons */
  const starsOf = useCallback((id: string) => levelStat(profile, id).stars, [profile])
  const openIds = useMemo(() => LEVELS.filter(l => unlocked(l.n, starsOf)).map(l => l.id), [starsOf])
  const current = LEVELS.find(l => unlocked(l.n, starsOf) && starsOf(l.id) === 0)

  const start = (levelId: string, exercises?: Exercise[]) => {
    sfx('tap')
    if (levelId !== PRACTICE_ID) markTipSeen(levelId)
    setCard(null)
    setScreen({ name: 'lesson', levelId, exercises: exercises ?? makeLesson(levelId, profile, openIds), key: Date.now() })
  }

  const done = (levelId: string, outcome: LessonOutcome) => {
    const today = dayKey()
    const before = currentStreak(profile, today)
    const result: LessonResult = {
      day: today,
      level: levelId,
      xp: outcome.xp,
      stars: outcome.stars,
      ok: outcome.answers.filter(a => a.ok).length,
      tot: outcome.answers.length,
      ms: Math.round(outcome.answers.reduce((s, a) => s + a.ms, 0)),
      squares: outcome.answers.map(a => [squareIndex(a.ex.square), a.ok, Math.round(a.ms)]),
    }
    const next = applyLesson(profile, result)
    commit(next)
    setScreen({ name: 'results', levelId, outcome, streakGrew: currentStreak(next, today) > before })
  }

  const applyCode = async (raw: string): Promise<string | null> => {
    const c = parseCode(raw)
    if (!c) return 'That doesn’t look like a code: ten letters and digits, like ABCDE-23456.'
    if (c === code) return 'That’s already this device’s code.'
    if (!hasBackend()) return 'Codes need the online backend, which isn’t available here.'
    const remote = await pullProfile(c)
    if (remote === 'error') return 'Couldn’t reach the server. Try again in a moment.'
    if (!remote) return 'No progress found under that code.'
    // the two records become one: this device's progress is added to the other code's
    const merged = mergeProfiles(profileRef.current, remote)
    setPlayerCode(c)
    setCode(c)
    setProfile(merged)
    saveProfile(merged)
    void push(merged, c)
    return 'Done: this device now uses that code, and both records are combined.'
  }

  const toggleMute = () => { const m = !muted; setMutedState(m); saveMuted(m) }
  const menu = () => window.postMessage({ type: 'project:menu' }, window.location.origin)

  /* ---------------- screens */
  if (screen.name === 'lesson') {
    const level = levelById(screen.levelId)
    return (
      <div className={styles.game}>
        <Lesson
          key={screen.key}
          title={level ? level.title : 'Practice'}
          exercises={screen.exercises}
          fast={level?.fast ?? 4500}
          color={level ? UNITS[level.unit - 1].color : PRACTICE_COLOR}
          onDone={o => done(screen.levelId, o)}
          onQuit={() => setScreen({ name: 'home' })}
        />
      </div>
    )
  }

  const today = dayKey()
  const streak = currentStreak(profile, today)
  const todayXp = dayStat(profile, today).xp

  if (screen.name === 'results') {
    const level = levelById(screen.levelId)
    const nextLevel = level && LEVELS.find(l => l.n === level.n + 1)
    return (
      <div className={styles.game}>
        <Results
          outcome={screen.outcome}
          level={level}
          streak={streak}
          streakGrew={screen.streakGrew}
          goal={profile.goal}
          todayXp={todayXp}
          onHome={() => setScreen({ name: 'home' })}
          onRetry={() => start(screen.levelId)}
          onNext={nextLevel ? () => setCard(nextLevel.id) : undefined}
        />
        {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} onStart={() => start(card)} onClose={() => setCard(null)} />}
      </div>
    )
  }

  const topbar = (
    <header className={styles.topbar}>
      <button className={styles.logo} onClick={() => setScreen({ name: 'home' })}>Rank<span>&amp;</span>File</button>
      <span className={styles.spacer} />
      <span className={styles.chip} title={`${streak} day streak`} data-on={streak > 0 && dayStat(profile, today).n > 0 ? '1' : undefined}>🔥 {streak}</span>
      <span className={styles.chip} title={`${todayXp} of ${profile.goal} XP today`}><GoalRing value={todayXp} goal={profile.goal} /> {todayXp}<small>/{profile.goal}</small></span>
      <button className={styles.iconBtn} onClick={() => setScreen(screen.name === 'stats' ? { name: 'home' } : { name: 'stats' })} aria-label="Stats">📊</button>
      <button className={styles.iconBtn} onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'}>{muted ? '🔇' : '🔊'}</button>
      <button className={`${styles.iconBtn} ${styles.menuBtn}`} aria-label="Blog menu" onClick={menu}>☰</button>
    </header>
  )

  if (screen.name === 'stats') {
    return (
      <div className={styles.game}>
        {topbar}
        <Stats
          profile={profile}
          code={code}
          sync={sync}
          onBack={() => setScreen({ name: 'home' })}
          onDrill={() => start(PRACTICE_ID, weakSquaresLesson(profile))}
          onGoal={g => commit({ ...profile, goal: g, updated: Date.now() })}
          onUseCode={applyCode}
        />
      </div>
    )
  }

  // home: the week strip, the hero board and the path
  const weekDays = Array.from({ length: 7 }, (_, k) => shiftDay(today, k - 6))
  return (
    <div className={styles.game}>
      {topbar}
      <div className={styles.home}>
        <aside className={styles.side}>
          <div className={styles.hero}>
            <div className={styles.heroStage}><BoardView idle onReady={(b: Board3D) => b.setPosition(START_FEN)} /></div>
            <div className={styles.heroText}>
              <p className={styles.kicker}>Chess notation, like a language</p>
              <h1>Learn to read the board in ten seconds flat.</h1>
            </div>
          </div>
          <div className={styles.card}>
            <div className={styles.week}>
              {weekDays.map(d => {
                const s = dayStat(profile, d)
                return (
                  <div key={d} className={styles.weekDay} data-on={s.n > 0 ? '1' : undefined} data-today={d === today ? '1' : undefined}>
                    <span>{new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>
                    <b>{s.n > 0 ? '🔥' : '·'}</b>
                  </div>
                )
              })}
            </div>
            <p className={styles.dim}>
              {streak === 0 ? 'Finish a lesson today to start a streak.'
                : dayStat(profile, today).n > 0 ? `${streak} day streak. See you tomorrow!`
                  : `${streak} day streak: one lesson today keeps it alive.`}
            </p>
            <div className={styles.row}>
              {current
                ? <button className={styles.btn} style={{ ['--unit' as string]: UNITS[current.unit - 1].color, ['--unitShade' as string]: UNITS[current.unit - 1].shade }} onClick={() => setCard(current.id)}>Continue: {current.title}</button>
                : null}
              <button className={current ? styles.btnGhost : styles.btn} onClick={() => start(PRACTICE_ID)}>Daily practice</button>
            </div>
            <p className={styles.syncNote}>
              {sync === 'synced' ? '☁ Saved online' : sync === 'syncing' ? '☁ Syncing…' : sync === 'offline' ? '⚠ Offline: saved in this browser' : 'Saved in this browser'}
              {' · '}<button className={styles.linkBtn} onClick={() => setScreen({ name: 'stats' })}>stats &amp; device code</button>
            </p>
          </div>
        </aside>

        <main className={styles.path}>
          {UNITS.map(u => (
            <section key={u.n} className={styles.unit} style={{ ['--unit' as string]: u.color, ['--unitShade' as string]: u.shade }}>
              <div className={styles.unitBanner}>
                <p className={styles.kicker}>Unit {u.n}</p>
                <h2>{u.title}</h2>
                <p>{u.blurb}</p>
              </div>
              <ol className={styles.nodes}>
                {LEVELS.filter(l => l.unit === u.n).map((l, k) => {
                  const st = levelStat(profile, l.id)
                  const open = openIds.includes(l.id)
                  const isCurrent = current?.id === l.id
                  return (
                    <li key={l.id} className={styles.nodeWrap} style={{ ['--x' as string]: `${[0, 1, 1.4, 1, 0, -1, -1.4, -1][k % 8] * 56}px` }}>
                      {isCurrent && <span className={styles.startBubble}>{st.plays ? 'Again!' : 'Start'}</span>}
                      <button
                        className={styles.node}
                        data-state={!open ? 'locked' : st.stars === 3 ? 'gold' : st.stars > 0 ? 'done' : 'open'}
                        data-current={isCurrent ? '1' : undefined}
                        onClick={() => { sfx('tap'); setCard(l.id) }}
                        aria-label={`Level ${l.n}: ${l.title}${open ? '' : ' (locked)'}`}
                      >
                        <span>{open ? l.icon : '🔒'}</span>
                      </button>
                      <span className={styles.nodeTitle}>{l.title}</span>
                      <span className={styles.nodeGoal}>{l.goal}</span>
                      {st.stars > 0 && <span className={styles.levelStars}>{[1, 2, 3].map(s => <span key={s} className={s <= st.stars ? styles.starOn : styles.starOff}>★</span>)}</span>}
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
          <p className={styles.pathEnd}>♔ That’s the whole course. Keep the streak with Daily practice. ♚</p>
        </main>
      </div>
      {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} onStart={() => start(card)} onClose={() => setCard(null)} />}
    </div>
  )
}
