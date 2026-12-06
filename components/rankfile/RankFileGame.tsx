import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeLesson, weakSquaresLesson, type Exercise } from '../../lib/rankfile/exercises'
import { LEVELS, PRACTICE_ID, UNITS, levelById, unlocked, type LevelDef } from '../../lib/rankfile/levels'
import {
  applyLesson, currentStreak, dayKey, dayStat, levelStat, mergeProfiles, runKey, sameProfile, secondsFor, shiftDay, squareIndex, xpMultiplier,
  type LessonResult, type Profile,
} from '../../lib/rankfile/profile'
import { loadMuted, loadMusic, saveMusic, loadProfile, markTipSeen, parseCode, playerCode, saveMuted, saveProfile, seenTips, setPlayerCode } from '../../lib/rankfile/storage'
import { hasBackend, pullProfile, pushProfile, type SyncStatus } from '../../lib/rankfile/sync'
import { setMuted, setMusicLevel, sfx, startMusic, stopMusic } from '../../lib/rankfile/audio'
import type { Board3D } from '../../lib/rankfile/board3d'
import BoardView from './BoardView'
import Lesson, { type LessonOutcome } from './Lesson'
import Results from './Results'
import Stats from './Stats'
import Icon, { type IconName } from './Icons'
import Crest, { roman, tierFor } from './Crest'
import Avatar from './Avatar'
import AvatarMaker from './AvatarMaker'
import Title from './Title'
import styles from './RankFile.module.css'

type Screen =
  | { name: 'title' }
  | { name: 'avatar' }
  | { name: 'home' }
  | { name: 'lesson'; levelId: string; exercises: Exercise[]; key: number }
  | { name: 'results'; levelId: string; outcome: LessonOutcome; streakGrew: boolean }
  | { name: 'stats' }

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const PRACTICE_COLOR = '#ff7a1a'
/** The silhouettes in the background of each unit on the path */
const UNIT_GHOSTS: IconName[][] = [['rook', 'pawn', 'bishop'], ['knight', 'queen', 'pawn'], ['bishop', 'knight', 'rook'], ['queen', 'rook', 'king'], ['king', 'knight', 'crown']]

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
function LevelCard({ level, stars, locked, seconds, onStart, onClose }: { level: LevelDef; stars: number; locked: boolean; seconds: number; onStart: () => void; onClose: () => void }) {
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
          <span className={styles.cardIcon}><Icon name={level.icon as IconName} /></span>
          <div>
            <p className={styles.kicker}>Unit {unit.n} · Level {level.n}</p>
            <h2>{level.title}</h2>
          </div>
          <span className={styles.levelStars}>{[1, 2, 3].map(k => <Icon key={k} name="star" className={k <= stars ? styles.starOn : styles.starOff} />)}</span>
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
        <p className={styles.dim}>10 prompts · {seconds} seconds each · 3 hearts. Three stars: no mistakes, averaging under {((level.fast * seconds) / 10000).toFixed(1)}s.</p>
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
  const [screen, setScreen] = useState<Screen>({ name: 'title' })
  const [card, setCard] = useState<string | null>(null)
  const [muted, setMutedState] = useState(() => loadMuted())
  const profileRef = useRef(profile)
  useEffect(() => { profileRef.current = profile }, [profile])
  useEffect(() => { setMuted(muted) }, [muted])

  // music can only start after a tap or key press (browser autoplay rules), so the first one starts it
  const [musicOn, setMusicOn] = useState(() => loadMusic())
  useEffect(() => {
    if (!musicOn) { stopMusic(); return }
    const go = () => startMusic()
    window.addEventListener('pointerdown', go, { once: true })
    window.addEventListener('keydown', go, { once: true })
    return () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go) }
  }, [musicOn])
  useEffect(() => () => stopMusic(), [])
  useEffect(() => { setMusicLevel(screen.name === 'lesson' ? 0.55 : 1) }, [screen.name])
  const toggleMusic = () => {
    const on = !musicOn
    setMusicOn(on)
    saveMusic(on)
    if (on) startMusic()
  }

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
  // stars belong to the current run: each prestige starts the path over
  const run = profile.prestige
  const seconds = secondsFor(run)
  const starsOf = useCallback((id: string) => levelStat(profile, runKey(id, profile.prestige)).stars, [profile])
  const finished = LEVELS.every(l => starsOf(l.id) > 0)
  const [promoting, setPromoting] = useState<null | 'ask' | 'done'>(null)
  const prestige = () => {
    commit({ ...profile, prestige: profile.prestige + 1, updated: Date.now() })
    setPromoting('done')
    sfx('win')
  }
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
      level: levelId === PRACTICE_ID ? levelId : runKey(levelId, profile.prestige),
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
          fast={(level?.fast ?? 4500) * (seconds / 10)}
          seconds={seconds}
          xpMult={xpMultiplier(run)}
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
        {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} seconds={seconds} onStart={() => start(card)} onClose={() => setCard(null)} />}
      </div>
    )
  }

  const controls = (
    <>
      <button className={styles.iconBtn} onClick={toggleMusic} aria-label={musicOn ? 'Music off' : 'Music on'} data-on={musicOn ? '1' : undefined}><Icon name={musicOn ? 'music' : 'musicOff'} /></button>
      <button className={styles.iconBtn} onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'}><Icon name={muted ? 'mute' : 'sound'} /></button>
      <button className={`${styles.iconBtn} ${styles.menuBtn}`} aria-label="Blog menu" onClick={menu}><Icon name="menu" /></button>
    </>
  )

  const topbar = (
    <header className={styles.topbar}>
      <button className={styles.logo} onClick={() => setScreen({ name: 'title' })} aria-label="Rank & File: title screen"><b className={styles.logoLong}>Rank<span>&amp;</span>File</b><b className={styles.logoShort}>R<span>&amp;</span>F</b></button>
      <button className={styles.crestBtn} onClick={() => setScreen({ name: 'avatar' })} aria-label={`${profile.name || 'Your player'}${run ? `, prestige ${roman(run)} ${tierFor(run).name}` : ''}: edit`} title={profile.name}>
        <Avatar spec={profile.avatar} size={38} prestige={run} />
      </button>
      <span className={styles.spacer} />
      <span className={styles.chip} title={`${streak} day streak`} data-on={streak > 0 && dayStat(profile, today).n > 0 ? '1' : undefined}><Icon name="flame" /> {streak}</span>
      <span className={`${styles.chip} ${styles.chipGoal}`} title={`${todayXp} of ${profile.goal} XP today`}><GoalRing value={todayXp} goal={profile.goal} /> {todayXp}<small>/{profile.goal}</small></span>
      <button className={styles.iconBtn} onClick={() => setScreen(screen.name === 'stats' ? { name: 'home' } : { name: 'stats' })} aria-label="Stats"><Icon name="chart" /></button>
      {controls}
    </header>
  )

  if (screen.name === 'title') {
    return (
      <div className={styles.game}>
        <Title
          avatar={profile.avatar}
          name={profile.name}
          prestige={run}
          streak={streak}
          xp={profile.xp}
          controls={controls}
          onPlay={() => { sfx('tap'); setScreen({ name: 'home' }) }}
          onPractice={() => start(PRACTICE_ID)}
          onProgress={() => { sfx('tap'); setScreen({ name: 'stats' }) }}
          onEdit={() => { sfx('tap'); setScreen({ name: 'avatar' }) }}
        />
      </div>
    )
  }

  if (screen.name === 'avatar') {
    const first = !profile.avatar || !profile.name
    return (
      <div className={styles.game}>
        <AvatarMaker
          initial={profile.avatar}
          initialName={profile.name}
          prestige={run}
          first={first}
          onSave={(avatar, name) => {
            commit({ ...profile, avatar, name, updated: Date.now() })
            sfx('win')
            setScreen(first ? { name: 'home' } : { name: 'title' })
          }}
          onCancel={() => setScreen({ name: 'title' })}
        />
      </div>
    )
  }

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
              {run > 0 ? (
                <div className={styles.heroRun}>
                  <Crest prestige={run} size={56} />
                  <div>
                    <p className={styles.kicker}>Prestige {roman(run)} · {tierFor(run).name}</p>
                    <h1>{seconds} seconds a prompt. ×{xpMultiplier(run)} XP.</h1>
                  </div>
                </div>
              ) : (
                <>
                  <p className={styles.kicker}>Chess notation, like a language</p>
                  <h1>Learn to read the board in ten seconds flat.</h1>
                </>
              )}
            </div>
          </div>
          <div className={styles.card}>
            <div className={styles.week}>
              {weekDays.map(d => {
                const s = dayStat(profile, d)
                return (
                  <div key={d} className={styles.weekDay} data-on={s.n > 0 ? '1' : undefined} data-today={d === today ? '1' : undefined}>
                    <span>{new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>
                    <b>{s.n > 0 ? <Icon name="flame" /> : <span className={styles.weekDot} />}</b>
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
              <Icon name={sync === 'synced' || sync === 'syncing' ? 'cloud' : 'cloudOff'} /> {sync === 'synced' ? 'Saved online' : sync === 'syncing' ? 'Syncing…' : sync === 'offline' ? 'Offline: saved in this browser' : 'Saved in this browser'}
              {' · '}<button className={styles.linkBtn} onClick={() => setScreen({ name: 'stats' })}>stats &amp; device code</button>
            </p>
          </div>
        </aside>

        <main className={styles.path}>
          {UNITS.map(u => (
            <section key={u.n} className={styles.unit} style={{ ['--unit' as string]: u.color, ['--unitShade' as string]: u.shade }}>
              <div className={styles.unitDeco} aria-hidden="true">
                <div className={styles.checker} />
                {UNIT_GHOSTS[u.n - 1].map((g, k) => <Icon key={k} name={g} size={[190, 140, 90][k]} className={styles.ghost} />)}
              </div>
              <div className={styles.unitBanner}>
                <p className={styles.kicker}>Unit {u.n}</p>
                <h2>{u.title}</h2>
                <p>{u.blurb}</p>
              </div>
              <ol className={styles.nodes}>
                {LEVELS.filter(l => l.unit === u.n).map((l, k) => {
                  const st = levelStat(profile, runKey(l.id, run))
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
                        <Icon name={open ? (l.icon as IconName) : 'lock'} />
                      </button>
                      <span className={styles.nodeTitle}>{l.title}</span>
                      <span className={styles.nodeGoal}>{l.goal}</span>
                      {st.stars > 0 && <span className={styles.levelStars}>{[1, 2, 3].map(s => <Icon key={s} name="star" className={s <= st.stars ? styles.starOn : styles.starOff} />)}</span>}
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
          {finished ? (
            <div className={styles.prestigeCard} style={{ ['--tier' as string]: tierFor(run + 1).color, ['--tierShade' as string]: tierFor(run + 1).shade }}>
              <div className={styles.promo}>
                <Crest prestige={run} size={72} />
                <Icon name="back" className={styles.promoArrow} />
                <Crest prestige={run + 1} size={96} />
              </div>
              <h2>Course complete!</h2>
              <p>Prestige to promote your avatar to <b>{tierFor(run + 1).name}</b> and walk the path again on a faster clock: <b>{secondsFor(run + 1)} seconds</b> per prompt, <b>×{xpMultiplier(run + 1)} XP</b>.</p>
              <button className={styles.btnPrestige} onClick={() => setPromoting('ask')}>Prestige {roman(run + 1)}</button>
            </div>
          ) : (
            <p className={styles.pathEnd}>
              <Icon name="crown" /> Finish every level to prestige: a promoted avatar and a {secondsFor(run + 1)}-second clock.
            </p>
          )}
        </main>
      </div>
      {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} seconds={seconds} onStart={() => start(card)} onClose={() => setCard(null)} />}
      {promoting === 'ask' && (
        <div className={styles.modalWrap} onClick={() => setPromoting(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Prestige">
            <h2>Prestige {roman(run + 1)}?</h2>
            <p>Your stars reset and the levels lock again, from White’s view onwards. Your XP, streak, calendar and square stats all stay.</p>
            <ul className={styles.prestigeList}>
              <li><Icon name="clock" /> {secondsFor(run + 1)} seconds per prompt, instead of {seconds}</li>
              <li><Icon name="bolt" /> ×{xpMultiplier(run + 1)} XP on everything</li>
              <li><Icon name="crown" /> Avatar: {tierFor(run + 1).name}</li>
            </ul>
            <div className={styles.row}>
              <button className={styles.btnPrestige} onClick={prestige}>Promote me</button>
              <button className={styles.btnGhost} onClick={() => setPromoting(null)}>Not yet</button>
            </div>
          </div>
        </div>
      )}
      {promoting === 'done' && (
        <div className={styles.modalWrap} onClick={() => setPromoting(null)}>
          <div className={`${styles.modal} ${styles.promoted}`} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Promoted">
            <div className={styles.promotedCrest}><Crest prestige={run} size={150} /></div>
            <p className={styles.kicker}>Prestige {roman(run)}</p>
            <h2>Promoted to {tierFor(run).name}!</h2>
            <p className={styles.dim}>The path starts again, now with {seconds} seconds a prompt. Good luck.</p>
            <button className={styles.btnPrestige} onClick={() => setPromoting(null)} autoFocus>Let’s go</button>
          </div>
        </div>
      )}
    </div>
  )
}
