import Victory from './Victory'
import { trailStop, useCourseJourney, type Journey } from './CourseTrail'
import Logo from './Logo'
import Figurine from './Figurine'
import { bossFor } from './bosses'
import { mapVisitors } from '../../lib/rankfile/mapVisitors'
import { dueReviews, learnFrom, practiceLesson } from '../../lib/rankfile/review'
import { rewardFor, won, type Reward } from '../../lib/rankfile/rewards'
import { famousLesson, ownLesson, type FamousGame, type OwnGame } from '../../lib/rankfile/games'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { blitzRound, dailyLesson, lessonLength, lessonSeed, makeLesson, newSeed, tasterLesson, weakSquaresLesson, type Exercise } from '../../lib/rankfile/exercises'
import { LEVELS, PRACTICE_ID, UNITS, levelById, unlocked, type LevelDef } from '../../lib/rankfile/levels'
import {
  applyLesson, cleanAvatar, currentStreak, dayKey, dayStat, emptyProfile, isoWeek, levelStat, mergeProfiles, runKey, sameProfile, secondsFor, shiftDay, streakOf,
  squareIndex, weekXp, withBests, xpMultiplier,
  type LessonResult, type Profile,
} from '../../lib/rankfile/profile'
import {
  loadProfile, loadPublicId, loadSettings, newCode, parseCode, playerCode, saveProfile, savePublicId, saveSettings, saveToldFrozen, setPlayerCode, toldFrozen,
  type Settings as SettingsData,
} from '../../lib/rankfile/storage'
import {
  addFriend, createChallenge, fetchChallenge, fetchInbox, fetchMapPlayers, type MapPlayer, hasBackend, hello, pullProfile, pushProfile, submitScore,
  type Card, type Challenge, type SyncStatus,
} from '../../lib/rankfile/sync'
import { duckMusic, setMusicEnabled, setMusicVolume, setMuted, setSfxVolume, setTrack, sfx, stopMusic, unlockAudio, type Track } from '../../lib/rankfile/audio'
import { setHaptics } from '../../lib/rankfile/haptics'
import { earned, type GameFacts } from '../../lib/rankfile/achievements'
import { challengeLink, dailyNumber, gameLink, gridText, share } from '../../lib/rankfile/share'
import type { Board3D } from '../../lib/rankfile/board3d'
import BoardView from './BoardView'
import Lesson, { type LessonMode, type LessonOutcome } from './Lesson'
import Results, { type GameKind, type RankInfo } from './Results'
import Games, { famousKey, OWN_KEY, type GamesTab } from './Games'
import Stats from './Stats'
import Social, { type SocialTab } from './Social'
import Settings from './Settings'
import Icon, { type IconName } from './Icons'
import Crest, { roman, tierFor } from './Crest'
import PlayerPortrait from './PlayerPortrait'
import AvatarMaker from './AvatarMaker'
import Title, { Modes } from './Title'
import { sceneStyle } from './sceneStyle'
import styles from './RankFile.module.css'

/** One game being played: where it came from, and the prompts (a seed makes them repeatable for challenges) */
interface Game {
  kind: GameKind
  levelId: string
  seed?: string
  exercises: Exercise[]
  challenge?: Challenge
  /** duel: the friend this round goes to */
  to?: Card
  /** Game room: the title to show and the way to deal it again */
  title?: string
  again?: () => void
}

type Screen =
  | { name: 'title' }
  | { name: 'avatar'; taster?: LessonOutcome }
  | { name: 'games'; tab: GamesTab }
  | { name: 'home'; journey?: Journey }
  | { name: 'lesson'; game: Game; key: number }
  | { name: 'results'; advanced: boolean; game: Game; outcome: LessonOutcome; streakGrew: boolean; key: number; rank?: RankInfo | null | 'pending'; newBest?: boolean; prize?: Reward; freeze?: boolean; duel?: { state: 'sending' | 'sent' | 'failed'; code?: string } }
  | { name: 'stats'; section?: string }
  | { name: 'social'; tab: SocialTab }
  | { name: 'landing'; code: string; challenge: Challenge | null | 'loading' }

/** Keys that remount a lesson or results screen */
let keySeq = 0
const nextKey = () => ++keySeq

interface Toast { id: number; title: string; desc: string; icon: IconName; kind: 'ach' | 'info'; from?: string; out?: boolean }

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const PRACTICE_COLOR = 'var(--rf-sun)'
const DAILY_COLOR = 'var(--rf-gold)'
const BLITZ_COLOR = 'var(--rf-pink)'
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

/** One landscape behind the whole course, following the unit at the viewport centre. */
function CourseScenery({ initial }: { initial: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [unit, setUnit] = useState(initial)
  useEffect(() => {
    const root = ref.current?.parentElement
    if (!root) return
    const maps = Array.from(root.querySelectorAll('.' + styles.worldMap))
    const update = () => {
      const middle = root.getBoundingClientRect().top + root.clientHeight / 2
      const index = maps.findIndex(map => map.getBoundingClientRect().bottom >= middle)
      setUnit(index < 0 ? maps.length : index + 1)
    }
    update()
    root.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      root.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return <div ref={ref} className={styles.scenery} aria-hidden="true">
    {UNITS.map(u => <div key={u.n} data-world={u.n} data-visible={unit === u.n} style={sceneStyle(u.n)} />)}
  </div>
}

function LevelCard({ level, stars, locked, onStart, onClose }: { level: LevelDef; stars: number; locked: boolean; onStart: () => void; onClose: () => void }) {
  const boss = bossFor(level)
  const unit = UNITS[level.unit - 1]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && !locked && !(e.target instanceof HTMLButtonElement)) onStart() }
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
          <button className={styles.iconBtn} aria-label="Close" onClick={onClose} autoFocus={locked}><Icon name="close" /></button>
        </div>
        {boss && <div className={styles.bossIntro}>
          <Figurine spec={boss.avatar} />
          <div><small><Icon name="crown" /> Unit boss · {lessonLength(level.id)} rounds · {Math.floor(boss.seconds/60)}:{String(boss.seconds%60).padStart(2,'0')} total</small><h3>{boss.name}</h3><p>“{boss.line}”</p></div>
        </div>}
        <div className={styles.tip}>
          <h3>{level.tip.title}</h3>
          {level.tip.body.map((p, k) => <p key={k}>{p}</p>)}
          {level.tip.examples && (
            <div className={styles.examples}>
              {level.tip.examples.map(([what, type]) => <div key={what}><span>{what}</span><code>{type}</code></div>)}
            </div>
          )}
        </div>
        {locked ? (
          <p className={styles.dim}>Finish level {level.n - 1} to unlock this one.</p>
        ) : (
          <button className={styles.btn} onClick={onStart} autoFocus>{boss ? (stars ? 'Rematch' : 'Start duel') : stars ? 'Replay lesson' : 'Start lesson'}</button>
        )}
      </div>
    </div>
  )
}

const scoreOf = ({ answers, score }: LessonOutcome) => ({
  score, ok: answers.filter(a => a.ok).length, tot: answers.length,
  ms: Math.round(answers.reduce((s, a) => s + a.ms, 0)), grid: answers.map(a => (a.ok ? '1' : '0')).join(''),
})

/** What a game kind looks like in the lesson screen */
function lessonLook(game: Game, profile: Profile) {
  const level = levelById(game.levelId)
  const run = profile.prestige
  switch (game.kind) {
    case 'daily': return { title: `Daily #${dailyNumber(dayKey())}`, color: DAILY_COLOR, mode: 'scored' as LessonMode, seconds: 10, badge: `Daily #${dailyNumber(dayKey())}`, fast: 4500 }
    case 'blitz': return { title: 'Blitz', color: BLITZ_COLOR, mode: 'blitz' as LessonMode, seconds: 10, badge: 'Blitz', fast: 4500 }
    case 'challenge': return {
      title: 'Challenge', color: BLITZ_COLOR, mode: (game.levelId === 'blitz' ? 'blitz' : 'scored') as LessonMode, seconds: 10,
      badge: game.challenge?.from ? `vs ${game.challenge.from.name}` : 'Challenge', fast: 4500,
    }
    case 'duel': return {
      title: 'Challenge', color: BLITZ_COLOR, mode: (game.levelId === 'blitz' ? 'blitz' : 'scored') as LessonMode, seconds: 10,
      badge: game.to ? `For ${game.to.name}` : 'Challenge', fast: 4500,
    }
    // whole positions take longer to read than the drills do
    case 'game': return { title: game.title ?? 'Game room', color: DAILY_COLOR, mode: 'lesson' as LessonMode, seconds: 20, badge: undefined, fast: 7000 }
    case 'taster': return { title: 'Your first squares', color: UNITS[0].color, mode: 'scored' as LessonMode, seconds: 600, badge: undefined, fast: 4500 }
    default: return {
      title: level ? level.title : 'Practice', color: level ? UNITS[level.unit - 1].color : PRACTICE_COLOR, mode: 'lesson' as LessonMode,
      seconds: secondsFor(run), badge: undefined, fast: level && bossFor(level) ? level.fast : (level?.fast ?? 4500) * (secondsFor(run) / 10),
    }
  }
}

/**
 * Rank & File: learn chess notation like a language. A path of levels, ten-second prompts on a 3D board,
 * XP, stars, a daily streak, stats, a Daily challenge, Blitz, friends, leagues and challenge links.
 * Progress lives in localStorage and, when the backend is there, in Convex under an anonymous code
 * (convex/rankfile.ts); the social side is convex/rankfileSocial.ts.
 */
export default function RankFileGame() {
  const [profile, setProfile] = useState<Profile>(() => loadProfile())
  const [code, setCode] = useState(() => playerCode())
  const [publicId, setPublicId] = useState<string | null>(() => loadPublicId(playerCode()))
  const [sync, setSync] = useState<SyncStatus>(hasBackend() ? 'syncing' : 'local')
  const [screen, setScreen] = useState<Screen>({ name: 'title' })
  const [card, setCard] = useState<string | null>(null)
  const [settings, setSettingsState] = useState<SettingsData>(() => loadSettings())
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const profileRef = useRef(profile)
  useEffect(() => { profileRef.current = profile }, [profile])
  const settingsRef = useRef(settings)
  useEffect(() => { settingsRef.current = settings }, [settings])
  /* ---------------- sound, music, vibration */
  useEffect(() => {
    setMusicEnabled(settings.music)
    setMusicVolume(settings.musicVol)
    setMuted(!settings.sound)
    setSfxVolume(settings.sfxVol)
    setHaptics(settings.haptics)
  }, [settings])
  // browsers only allow audio after a tap or key press
  useEffect(() => {
    const go = () => unlockAudio()
    window.addEventListener('pointerdown', go)
    window.addEventListener('keydown', go)
    return () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go) }
  }, [])
  useEffect(() => () => stopMusic(), [])
  const track: Track = screen.name === 'lesson'
    ? (screen.game.levelId === 'blitz' ? 'blitz' : 'lesson')
    : screen.name === 'title' || screen.name === 'avatar' || screen.name === 'landing' ? 'title' : 'path'
  useEffect(() => { setTrack(track) }, [track])
  // the fanfare plays over a quieter tune
  useEffect(() => {
    if (screen.name !== 'results') { duckMusic(1); return }
    duckMusic(0.35)
    const t = setTimeout(() => duckMusic(1), 2600)
    return () => clearTimeout(t)
  }, [screen.name])

  const changeSettings = (s: SettingsData) => {
    const listedChanged = s.listed !== settings.listed
    setSettingsState(s)
    saveSettings(s)
    if (listedChanged) void publish(profileRef.current, code, s)
  }

  /* ---------------- toasts */
  const toastId = useRef(0)
  const toastFree = useRef(0)
  /** Toasts queue up: one shows at a time, briefly overlapping the next */
  const toast = useCallback((t: Omit<Toast, 'id'>, delay = 0) => {
    const id = ++toastId.current
    const now = performance.now()
    const at = Math.max(now + delay, toastFree.current)
    toastFree.current = at + 2700
    setTimeout(() => {
      if (t.kind === 'ach') sfx('achieve')
      setToasts(ts => [...ts, { ...t, id }])
    }, at - now)
    setTimeout(() => setToasts(ts => ts.map(x => (x.id === id ? { ...x, out: true } : x))), at - now + 2900)
    setTimeout(() => setToasts(ts => ts.filter(x => x.id !== id)), at - now + 3250)
  }, [])

  /* ---------------- the public card: name, avatar and this week's XP for boards and friends */
  const publish = useCallback(async (p: Profile, player: string, s: SettingsData = settingsRef.current) => {
    if (!hasBackend()) return null
    const today = dayKey()
    const id = await hello(player, {
      name: p.name, avatar: p.avatar, prestige: p.prestige, xp: p.xp, streak: currentStreak(p, today),
      week: isoWeek(today), weekXp: weekXp(p, today), listed: s.listed,
    })
    if (id) { setPublicId(id); savePublicId(player, id) }
    return id
  }, [])

  /* ---------------- sync: local first, the server merged in when it answers */
  const push = useCallback(async (p: Profile, player: string) => {
    if (!hasBackend()) return
    setSync('syncing')
    const res = await pushProfile(player, p)
    if (res === 'error') { setSync('offline'); return }
    setSync('synced')
    const merged = mergeProfiles(profileRef.current, res)
    if (!sameProfile(merged, profileRef.current)) { setProfile(merged); saveProfile(merged) }
    void publish(merged, player)
  }, [publish])

  const pull = useCallback(async (player: string, local: Profile) => {
    if (!hasBackend()) return
    setSync('syncing')
    const remote = await pullProfile(player)
    if (remote === 'error') { setSync('offline'); return }
    const merged = remote ? mergeProfiles(local, remote) : local
    if (remote && !sameProfile(merged, profileRef.current)) { setProfile(merged); saveProfile(merged) }
    if (!remote || !sameProfile(merged, remote)) {
      if (merged.updated > 0) { await push(merged, player); return }
      setSync('synced')
    } else setSync('synced')
    await publish(merged, player)
  }, [push, publish])

  const commit = useCallback((p: Profile) => {
    setProfile(p)
    saveProfile(p)
    void push(p, code)
  }, [code, push])

  /** New achievements for this profile (and game): stored, and celebrated one toast at a time */
  const award = useCallback((p: Profile, g?: GameFacts): Profile => {
    const fresh = earned(p, g)
    if (!fresh.length) return p
    fresh.forEach(a => toast({ kind: 'ach', title: a.title, desc: a.desc, icon: a.icon as IconName }, 900))
    return { ...p, ach: [...p.ach, ...fresh.map(a => a.id)], updated: Date.now() }
  }, [toast])

  /* ---------------- links: ?friend=<public id> adds a friend, ?c=<code> opens a challenge */
  const befriend = useCallback(async (friend: string, quiet = false) => {
    if (!hasBackend()) { toast({ kind: 'info', title: 'Offline', desc: 'Friends need the online backend.', icon: 'cloudOff' }); return }
    // the server needs our card first
    if (!loadPublicId(code)) await publish(profileRef.current, code)
    const r = await addFriend(code, friend)
    if (!r) { toast({ kind: 'info', title: 'Couldn’t add that friend', desc: 'The server didn’t answer. Try the link again later.', icon: 'cloudOff' }); return }
    if (!r.ok) { if (!quiet) toast({ kind: 'info', title: 'No friend added', desc: r.reason ?? 'That link didn’t work.', icon: 'users' }); return }
    if (!quiet) toast({ kind: 'info', title: `You and ${r.card?.name ?? 'a new friend'} are friends`, desc: 'Race each other in the league, the Daily and Blitz.', icon: 'users' })
    const p = profileRef.current
    commit(award(withBests({ ...p, updated: Date.now() }, { friends: r.count })))
  }, [award, code, commit, publish, toast])

  const booted = useRef(false)
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    const q = new URLSearchParams(window.location.search)
    const friend = q.get('friend')
    const c = q.get('c')
    if (friend || c) window.history.replaceState(null, '', window.location.pathname)
    void pull(code, profileRef.current).then(() => { if (friend) void befriend(friend) })
    if (c) {
      const cc = c.toUpperCase()
      setScreen({ name: 'landing', code: cc, challenge: 'loading' })
      void fetchChallenge(cc).then(ch => setScreen(s => (s.name === 'landing' && s.code === cc ? { ...s, challenge: ch } : s)))
    }
  }, [befriend, code, pull])

  /* ---------------- lessons */
  // stars belong to the current run: each prestige starts the path over
  const run = profile.prestige
  const seconds = secondsFor(run)
  const starsOf = useCallback((id: string) => levelStat(profile, runKey(id, profile.prestige)).stars, [profile])
  const finished = LEVELS.every(l => starsOf(l.id) > 0)
  const [promoting, setPromoting] = useState<null | 'ask' | 'done'>(null)
  const prestige = () => {
    commit(award({ ...profile, prestige: profile.prestige + 1, updated: Date.now() }))
    setPromoting('done')
    sfx('prestige')
  }
  const openIds = useMemo(() => LEVELS.filter(l => unlocked(l.n, starsOf)).map(l => l.id), [starsOf])
  const current = LEVELS.find(l => unlocked(l.n, starsOf) && starsOf(l.id) === 0)
  const journey = screen.name === 'home' ? screen.journey : undefined
  const celebrating = journey && bossFor(LEVELS[journey.from-1])
  const [roster, setRoster] = useState<{ viewer: string; players: MapPlayer[] } | null>(null)
  const visitors = useMemo(() => {
    if (!publicId || !hasBackend()) return mapVisitors([], publicId)
    return roster?.viewer === publicId ? mapVisitors(roster.players, publicId) : []
  }, [roster, publicId])
  const [greeting, setGreeting] = useState<string | null>(null)
  const home = screen.name === 'home'
  useEffect(() => {
    if ((!home && screen.name !== 'title') || !publicId || !hasBackend()) return
    let cancelled = false
    // Prefetch on the title screen so stand-ins do not flash before real players.
    const fallback = window.setTimeout(() => {
      setRoster(old => old?.viewer === publicId ? old : { viewer: publicId, players: [] })
    }, 1500)
    const refresh = async () => {
      const people = await fetchMapPlayers(publicId)
      if (cancelled) return
      window.clearTimeout(fallback)
      setRoster(old => !people && old?.viewer === publicId ? old : { viewer: publicId, players: people ?? [] })
    }
    void refresh()
    const timer = window.setInterval(refresh, 60000)
    return () => { cancelled = true; window.clearTimeout(fallback); window.clearInterval(timer) }
  }, [home, screen.name, publicId])
  const finishJourney = useCallback(() => {
    if (journey?.open && !card && !settingsOpen) setCard(journey.open)
    setScreen(s => s.name === 'home' ? { name: 'home' } : s)
  }, [journey, card, settingsOpen])
  const guests = useRef(visitors)
  useEffect(() => { guests.current = visitors }, [visitors])
  const arrive = useCallback(() => {
    const here = guests.current.filter(v => v.level === journey?.to)
    if (journey && bossFor(LEVELS[journey.from-1])) {
      setGreeting(journey.from===LEVELS.length?'Long live the Grandmaster!':'Victory! The kingdom cheers!')
      return
    }
    if (!here.length) { finishJourney(); return }
    if (here[0].bot) {
      const greetings = ['Welcome, traveller!', 'Nice moves!', 'Ready for another?', 'Onward!', 'You made it!']
      setGreeting(`${here[0].name} · ${greetings[(here[0].level - 1) % greetings.length]}`)
      return
    }
    const who = here.length === 1 ? here[0].name : here.length === 2 ? here.map(v => v.name).join(' and ') : `${here[0].name} and ${here.length - 1} others`
    setGreeting(`${who} ${here.length === 1 ? 'waves' : 'wave'} hello!`)
  }, [journey, finishJourney])
  useEffect(() => {
    if (!greeting) return
    if (!journey) return
    const timer = window.setTimeout(() => { setGreeting(null); finishJourney() }, 1900)
    return () => window.clearTimeout(timer)
  }, [greeting, journey, finishJourney])
  const course = useCourseJourney(home, journey, current?.n, arrive)

  const today = dayKey()
  /* rounds friends have sent, for the dot on the Friends button */
  const [waiting, setWaiting] = useState(0)
  const lobby = home || screen.name === 'title'
  useEffect(() => {
    if (!lobby || !publicId || !hasBackend()) return
    let cancelled = false
    void fetchInbox(code).then(r => { if (!cancelled && r) setWaiting(r.waiting.length) })
    return () => { cancelled = true }
  }, [lobby, publicId, code])
  /* say once when a freeze has saved the streak */
  const saved = streakOf(profile, today)
  const frozenDay = saved.days > 0 ? saved.frozen.at(-1) : undefined
  useEffect(() => {
    if (!lobby || !frozenDay || frozenDay < shiftDay(today, -2) || toldFrozen() >= frozenDay) return
    saveToldFrozen(frozenDay)
    toast({ kind: 'info', from: 'Streak freeze used', title: 'Your streak is safe', desc: 'A freeze covered the day you missed.', icon: 'snow' }, 700)
  }, [lobby, frozenDay, today, toast])
  const due = dueReviews(profile, today).length
  const dailyDone = profile.best.lastDaily === today

  const play = (game: Game) => {
    sfx('go')
    setCard(null)
    setScreen({ name: 'lesson', game, key: nextKey() })
  }
  const start = (levelId: string, exercises?: Exercise[]) => {
    if (levelId === PRACTICE_ID) { play({ kind: 'practice', levelId, exercises: exercises ?? practiceLesson(profile, openIds, today) }); return }
    const seed = lessonSeed(levelId)
    play({ kind: 'path', levelId, seed, exercises: makeLesson(levelId, undefined, undefined, seed) })
  }
  const startDaily = () => play({ kind: 'daily', levelId: 'daily', seed: today, exercises: dailyLesson(today) })
  const startBlitz = () => { const seed = newSeed(); play({ kind: 'blitz', levelId: 'blitz', seed, exercises: blitzRound(seed) }) }
  const startChallenge = (ch: Challenge) => {
    if (ch.from) void befriend(ch.from.publicId, true)
    const exercises = ch.levelId === 'blitz' ? blitzRound(ch.seed) : makeLesson(ch.levelId, undefined, undefined, ch.seed)
    play({ kind: 'challenge', levelId: ch.levelId, seed: ch.seed, exercises, challenge: ch })
  }
  /** A new round for one friend: it lands in their inbox when it is finished */
  const startDuel = (to: Card, levelId: string) => {
    const seed = newSeed()
    play({ kind: 'duel', levelId, seed, to, exercises: levelId === 'blitz' ? blitzRound(seed) : makeLesson(levelId, undefined, undefined, seed) })
  }
  const startFamous = (g: FamousGame) => play({ kind: 'game', levelId: famousKey(g.id), title: g.title, exercises: famousLesson(g), again: () => startFamous(g) })
  const startOwn = (g: OwnGame) => play({ kind: 'game', levelId: OWN_KEY, title: `${g.white} – ${g.black}`, exercises: ownLesson(g, profileRef.current), again: () => startOwn(g) })
  const openDaily = () => { if (dailyDone) { sfx('tap'); setScreen({ name: 'social', tab: 'daily' }) } else startDaily() }

  const done = (game: Game, outcome: LessonOutcome) => {
    // a visitor's first squares count once there is a player to give them to
    if (game.kind === 'taster') { sfx('win'); setScreen({ name: 'avatar', taster: outcome }); return }
    const before = streakOf(profile, today)
    const right = outcome.answers.filter(a => a.ok).length
    const mistakes = outcome.answers.length - right
    const result: LessonResult = {
      day: today,
      level: game.kind === 'path' ? runKey(game.levelId, profile.prestige) : game.kind === 'practice' ? PRACTICE_ID : game.kind === 'game' ? game.levelId : game.kind,
      xp: outcome.xp,
      stars: outcome.stars,
      ok: right,
      tot: outcome.answers.length,
      ms: Math.round(outcome.answers.reduce((s, a) => s + a.ms, 0)),
      squares: outcome.answers.map(a => [squareIndex(a.ex.square), a.ok, Math.round(a.ms)]),
    }
    const prevBlitz = profile.best.blitz
    let next = learnFrom(applyLesson(profile, result), outcome.answers, today)
    next = withBests(next, {
      combo: outcome.maxCombo,
      quick: outcome.quickest,
      blitz: game.kind === 'blitz' ? outcome.score : 0,
      blitzOk: game.kind === 'blitz' ? right : 0,
      sent: game.kind === 'duel' ? profile.best.sent + 1 : 0,
      dailies: game.kind === 'daily' && profile.best.lastDaily !== today ? profile.best.dailies + 1 : 0,
      lastDaily: game.kind === 'daily' ? today : '',
    })
    const facts: GameFacts = {
      levelId: game.kind === 'path' ? game.levelId : undefined,
      mode: game.kind === 'path' ? 'lesson' : game.kind,
      passed: outcome.passed, mistakes, answers: outcome.answers.length,
      avgMs: result.ms / Math.max(1, result.tot), hour: new Date().getHours(),
    }
    next = award(next, facts)
    commit(next)

    const key = nextKey()
    const scored = game.kind === 'daily' || game.kind === 'blitz' || game.kind === 'challenge'
    const online = hasBackend()
    const after = streakOf(next, today)
    const level = game.kind === 'path' ? levelById(game.levelId) : undefined
    const reward = level && bossFor(level) ? rewardFor(level.unit) : undefined
    setScreen({
      name: 'results', advanced: game.kind === 'path' && outcome.passed && current?.id === game.levelId,
      game, outcome, key, streakGrew: after.days > before.days, freeze: after.freezes > before.freezes,
      prize: reward && !won(profile, reward) && won(next, reward) ? reward : undefined,
      duel: game.kind === 'duel' ? { state: online ? 'sending' : 'failed' } : undefined,
      rank: scored ? (online ? 'pending' : null) : undefined,
      newBest: game.kind === 'blitz' && prevBlitz > 0 && outcome.score > prevBlitz,
    })
    if (game.kind === 'duel' && online) {
      void publish(next, code).then(() => createChallenge(code, game.levelId, game.seed!, scoreOf(outcome), game.to?.publicId))
        .then(c => setScreen(s => (s.name === 'results' && s.key === key ? { ...s, duel: c ? { state: 'sent', code: c } : { state: 'failed' } } : s)))
    }
    if (scored && online) {
      const boardKey = game.kind === 'daily' ? today : game.kind === 'blitz' ? isoWeek(today) : game.challenge!.code
      // the card first, so the board can show our name
      void publish(next, code).then(() => submitScore(code, game.kind as 'daily' | 'blitz' | 'challenge', boardKey, scoreOf(outcome))).then(r => setScreen(s => (s.name === 'results' && s.key === key ? { ...s, rank: r } : s)))
    }
  }

  /* ---------------- sharing */
  const shareResult = async (game: Game, outcome: LessonOutcome) => {
    const right = outcome.answers.filter(a => a.ok).length
    const grid = gridText(outcome.answers.map(a => (a.ok ? '1' : '0')).join(''))
    const level = levelById(game.levelId)
    const text = game.kind === 'daily'
      ? `Rank & File Daily #${dailyNumber(today)}: ${outcome.score.toLocaleString('en-GB')} points, ${right}/${outcome.answers.length}\n${grid}`
      : game.kind === 'blitz' || game.levelId === 'blitz'
        ? `I named ${right} chess squares and pieces in a minute on Rank & File Blitz: ${outcome.score.toLocaleString('en-GB')} points. Beat that.`
        : game.kind === 'challenge' && game.challenge?.from
          ? `${outcome.score.toLocaleString('en-GB')} vs ${game.challenge.fromScore.toLocaleString('en-GB')}: my answer to ${game.challenge.from.name}’s Rank & File challenge.\n${grid}`
          : `Rank & File, ${level?.title ?? game.title ?? 'practice'}: ${right}/${outcome.answers.length}${outcome.stars ? `, ${outcome.stars} star${outcome.stars === 1 ? '' : 's'}` : ''}\n${grid}`
    const r = await share(text, gameLink())
    return r === 'copied' ? 'Copied: paste it anywhere.' : r === 'shared' ? 'Shared!' : 'Couldn’t share this time.'
  }
  const sendChallenge = async (game: Game, outcome: LessonOutcome) => {
    if (!hasBackend() || !game.seed) return 'Challenges need the online backend.'
    if (!loadPublicId(code)) await publish(profileRef.current, code)
    const c = await createChallenge(code, game.levelId, game.seed, scoreOf(outcome))
    if (!c) return 'Couldn’t reach the server. Try again in a moment.'
    const what = game.levelId === 'blitz' ? 'a minute of Blitz' : `“${levelById(game.levelId)?.title ?? 'a lesson'}”`
    const r = await share(`I scored ${outcome.score.toLocaleString('en-GB')} on ${what} in Rank & File. Same prompts, your turn:`, challengeLink(c))
    commit(award(withBests({ ...profileRef.current, updated: Date.now() }, { sent: profileRef.current.best.sent + 1 })))
    return r === 'copied' ? 'Challenge link copied: send it to a friend.' : r === 'shared' ? 'Challenge sent!' : `Send this link: ${challengeLink(c)}`
  }

  const nudge = async (game: Game, outcome: LessonOutcome, c: string) => {
    const r = await share(`${game.to?.name}, I left you a round in Rank & File: ${outcome.score.toLocaleString('en-GB')} to beat.`, challengeLink(c))
    return r === 'copied' ? 'Message copied: paste it to them.' : r === 'shared' ? 'Sent!' : 'It’s in their Friends tab anyway.'
  }

  /* ---------------- device code */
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
    setPublicId(loadPublicId(c))
    setProfile(merged)
    saveProfile(merged)
    void push(merged, c)
    return 'Done: this device now uses that code, and both records are combined.'
  }
  const resetAll = () => {
    const c = newCode()
    const p = emptyProfile()
    setPlayerCode(c)
    setCode(c)
    setPublicId(null)
    setProfile(p)
    saveProfile(p)
    setSettingsOpen(false)
    setScreen({ name: 'title' })
  }

  const menu = () => window.postMessage({ type: 'project:menu' }, window.location.origin)

  /* ---------------- shared bits */
  const overlays = (
    <>
      {settingsOpen && (
        <Settings settings={settings} code={code} onChange={changeSettings} onClose={() => setSettingsOpen(false)} onReset={resetAll} onPreview={() => sfx('ok', 2)} />
      )}
      {toasts.length > 0 && (
        <div className={styles.toasts} aria-live="polite">
          {toasts.map(t => (
            <div key={t.id} className={`${styles.toast} ${t.kind === 'info' ? styles.toastInfo : ''}`} data-out={t.out ? '1' : undefined}>
              <span className={styles.toastIcon}><Icon name={t.icon} /></span>
              <div><span className={styles.kicker}>{t.from ?? (t.kind === 'ach' ? 'Achievement unlocked' : 'Friends')}</span><b>{t.title}</b><small className={styles.dim}>{t.desc}</small></div>
            </div>
          ))}
        </div>
      )}
    </>
  )
  const wrap = (body: React.ReactNode) => (
    <div className={styles.game} data-screen={screen.name}>{body}{overlays}</div>
  )

  /** Where leaving a game leads */
  const exitOf = (game: Game): Screen => {
    switch (game.kind) {
      case 'path': case 'practice': return { name: 'home' }
      case 'game': return { name: 'games', tab: game.levelId === OWN_KEY ? 'mine' : 'famous' }
      case 'duel': return { name: 'social', tab: 'friends' }
      default: return { name: 'title' }
    }
  }

  /* ---------------- screens */
  if (screen.name === 'lesson') {
    const look = lessonLook(screen.game, profile)
    return wrap(
      <Lesson
        pieces3D={settings.pieces3D}
        askPieceStyle={screen.game.kind === 'path' && !settings.pieceStyleChosen}
        onPieceStyle={pieces3D => changeSettings({ ...settings, pieces3D, pieceStyleChosen: true })}
        key={screen.key}
        avatar={profile.avatar}
        world={levelById(screen.game.levelId)?.unit ?? current?.unit ?? UNITS.length}
        title={look.title}
        exercises={screen.game.exercises}
        fast={look.fast}
        seconds={look.seconds}
        xpMult={xpMultiplier(run)}
        color={look.color}
        mode={look.mode}
        relaxed={screen.game.kind === 'taster'}
        badge={look.badge}
        courseId={screen.game.kind === 'path' ? screen.game.levelId : undefined}
        boss={screen.game.kind === 'path' ? bossFor(levelById(screen.game.levelId)) : undefined}
        onDone={o => done(screen.game, o)}
        onQuit={() => setScreen(exitOf(screen.game))}
      />,
    )
  }

  const streak = currentStreak(profile, today)
  const todayXp = dayStat(profile, today).xp

  if (screen.name === 'results') {
    const { game, outcome } = screen
    const level = game.kind === 'path' ? levelById(game.levelId) : undefined
    const nextLevel = level && (screen.advanced ? current : LEVELS.find(l => l.n === level.n + 1))
    const ch = game.challenge
    const returnToPath = (open?: string) => {
      if (screen.advanced && level) {
        setGreeting(null)
        setScreen({ name: 'home', journey: { from: level.n, to: nextLevel?.n ?? level.n, open } })
      } else if (open) setCard(open)
      else setScreen(exitOf(game))
    }
    return wrap(
      <>
        <Results
          key={screen.key}
          nextLevel={nextLevel}
          guests={visitors.filter(v => LEVELS[v.level-1]?.unit === level?.unit).map(v=>v.avatar)}
          onPromote={level?.id==='master' && outcome.passed && finished ? () => { setScreen({name:'home'}); setPromoting('ask') } : undefined}
          outcome={outcome}
          kind={game.kind}
          level={level}
          label={game.kind === 'daily' ? `Daily #${dailyNumber(today)}` : game.kind === 'blitz' ? 'Blitz · one minute' : game.kind === 'challenge' ? `Challenge${ch?.from ? ` from ${ch.from.name}` : ''}` : game.kind === 'duel' ? `Challenge for ${game.to?.name}` : game.title}
          prize={screen.prize}
          wearing={!!screen.prize && profile.avatar?.[screen.prize.part] === screen.prize.kind}
          onWear={() => { const p = screen.prize; if (p && profile.avatar) { sfx('win'); commit({ ...profile, avatar: { ...profile.avatar, [p.part]: p.kind }, updated: Date.now() }) } }}
          freeze={screen.freeze}
          duel={screen.duel && game.to ? { name: game.to.name, state: screen.duel.state } : undefined}
          onRematch={game.kind === 'challenge' && ch?.from && ch.from.publicId !== publicId ? () => startDuel(ch.from!, game.levelId) : undefined}
          onNudge={screen.duel?.code ? () => nudge(game, outcome, screen.duel!.code!) : undefined}
          me={{ avatar: profile.avatar, prestige: run }}
          streak={streak}
          streakGrew={screen.streakGrew}
          goal={profile.goal}
          todayXp={todayXp}
          rank={screen.rank}
          newBest={screen.newBest}
          rival={ch?.from ? { name: ch.from.name, avatar: cleanAvatar(ch.from.avatar), prestige: ch.from.prestige, score: ch.fromScore } : undefined}
          onHome={() => returnToPath()}
          onRetry={game.kind === 'path' ? () => start(game.levelId) : game.kind === 'practice' ? () => start(PRACTICE_ID) : game.kind === 'blitz' ? startBlitz : game.again}
          onNext={nextLevel ? () => returnToPath(nextLevel.id) : undefined}
          onShare={() => shareResult(game, outcome)}
          onChallenge={(game.kind === 'path' || game.kind === 'blitz') && game.seed ? () => sendChallenge(game, outcome) : undefined}
          onBoard={game.kind === 'daily' || game.kind === 'blitz' ? () => setScreen({ name: 'social', tab: game.kind as SocialTab }) : undefined}
        />
        {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} onStart={() => start(card)} onClose={() => setCard(null)} />}
      </>,
    )
  }

  const titleControls = (
    <>
      <button className={styles.iconBtn} onClick={() => { sfx('tap'); setSettingsOpen(true) }} aria-label="Settings"><Icon name="gear" /></button>
      <button className={`${styles.iconBtn} ${styles.menuBtn}`} aria-label="Blog menu" onClick={menu}><Icon name="menu" /></button>
    </>
  )

  const go = (s: Screen) => () => { sfx('tap'); setScreen(s) }
  const topbar = (
    <header className={styles.topbar}>
      <button className={styles.logo} onClick={go({ name: 'title' })} aria-label="Rank & File: title screen"><Logo compact /></button>
      <button className={styles.crestBtn} onClick={go({ name: 'avatar' })} aria-label={`${profile.name || 'Your player'}${run ? `, prestige ${roman(run)} ${tierFor(run).name}` : ''}: edit`} title={profile.name}>
        {profile.avatar ? <Figurine spec={profile.avatar} /> : <Icon name="pawn" />}
      </button>
      <span className={styles.spacer} />
      <span className={styles.chip} title={`${streak} day streak`} data-on={streak > 0 && dayStat(profile, today).n > 0 ? '1' : undefined}><Icon name="flame" /> {streak}</span>
      <span className={`${styles.chip} ${styles.chipGoal}`} title={`${todayXp} of ${profile.goal} XP today`}><GoalRing value={todayXp} goal={profile.goal} /> {todayXp}<small>/{profile.goal}</small></span>
      <button className={styles.iconBtn} onClick={go(screen.name === 'social' ? { name: 'home' } : { name: 'social', tab: 'world' })} aria-label="Friends and leaderboards"><Icon name="users" /></button>
      <button className={styles.iconBtn} onClick={go(screen.name === 'stats' ? { name: 'home' } : { name: 'stats' })} aria-label="Stats"><Icon name="chart" /></button>
      <button className={styles.iconBtn} onClick={() => { sfx('tap'); setSettingsOpen(true) }} aria-label="Settings"><Icon name="gear" /></button>
      <button className={`${styles.iconBtn} ${styles.menuBtn}`} aria-label="Blog menu" onClick={menu}><Icon name="menu" /></button>
    </header>
  )

  if (screen.name === 'landing') {
    const ch = screen.challenge
    const level = ch && ch !== 'loading' ? levelById(ch.levelId) : undefined
    return wrap(
      <div className={styles.landing}>
        <div className={styles.landingCard}>
          {ch === 'loading' ? <p className={styles.dim}>Opening the challenge…</p> : !ch ? (
            <>
              <Icon name="swords" size={48} />
              <h1>That challenge wasn’t found</h1>
              <p className={styles.dim}>{hasBackend() ? 'The link may be mistyped.' : 'Challenges need the online backend, which can’t be reached.'}</p>
              <button className={styles.btn} onClick={go({ name: 'title' })}>Play Rank &amp; File</button>
            </>
          ) : (
            <>
              <p className={styles.kicker}>You’ve been challenged</p>
              <PlayerPortrait spec={cleanAvatar(ch.from?.avatar ?? null)} size={110} prestige={ch.from?.prestige ?? 0} />
              <h1>{ch.from?.name ?? 'A friend'} scored {ch.fromScore.toLocaleString('en-GB')}</h1>
              <p className={styles.dim}>
                {ch.levelId === 'blitz' ? 'One minute of Blitz' : `${lessonLength(ch.levelId, ch.seed)} prompts of “${level?.title ?? 'a lesson'}”`}: the same prompts they had, ten seconds each.
                Right answers score 100, plus up to 100 for speed.{ch.from && ch.from.publicId !== publicId ? ' You’ll become friends, so you can race again.' : ''}
              </p>
              <button className={styles.btn} style={{ ['--unit' as string]: 'var(--rf-pink)', ['--unitShade' as string]: 'var(--rf-pinkShade)' }} onClick={() => startChallenge(ch)}>Accept the challenge</button>
              <button className={styles.linkBtn} onClick={go({ name: 'title' })}>Not now</button>
            </>
          )}
        </div>
      </div>,
    )
  }

  if (screen.name === 'title') {
    return wrap(
      <Title
        avatar={profile.avatar}
        name={profile.name}
        prestige={run}
        streak={streak}
        xp={profile.xp}
        controls={titleControls}
        dailyNo={dailyNumber(today)}
        dailyDone={dailyDone}
        blitzBest={profile.best.blitz}
        waiting={waiting}
        due={due}
        onTry={() => play({ kind: 'taster', levelId: 'taster', exercises: tasterLesson() })}
        onCode={go({ name: 'stats', section: 'Goal & code' })}
        onGames={go({ name: 'games', tab: 'famous' })}
        onPlay={go({ name: 'home' })}
        onPractice={() => start(PRACTICE_ID)}
        onProgress={go({ name: 'stats' })}
        onEdit={go({ name: 'avatar' })}
        onDaily={openDaily}
        onBlitz={startBlitz}
        onSocial={go({ name: 'social', tab: waiting ? 'friends' : 'world' })}
      />,
    )
  }

  if (screen.name === 'avatar') {
    const first = !profile.avatar || !profile.name
    const taster = screen.taster
    return wrap(
      <AvatarMaker
        profile={profile}
        heading={taster && 'You can read a chessboard. Now make your player'}
        initial={profile.avatar}
        initialName={profile.name}
        prestige={run}
        first={first}
        onSave={(avatar, name) => {
          const made = { ...profile, avatar, name, updated: Date.now() }
          commit(taster ? applyLesson(made, {
            day: today, level: 'taster', xp: taster.xp, stars: 0, ok: scoreOf(taster).ok, tot: taster.answers.length, ms: scoreOf(taster).ms,
            squares: taster.answers.map(a => [squareIndex(a.ex.square), a.ok, Math.round(a.ms)]),
          }) : made)
          sfx('win')
          setScreen(first ? { name: 'home' } : { name: 'title' })
        }}
        onCancel={() => setScreen({ name: 'title' })}
      />,
    )
  }

  if (screen.name === 'stats') {
    return wrap(
      <>
        {topbar}
        <Stats
          profile={profile}
          code={code}
          sync={sync}
          initial={screen.section}
          onPractice={() => start(PRACTICE_ID)}
          onBack={() => setScreen({ name: 'home' })}
          onDrill={() => start(PRACTICE_ID, weakSquaresLesson(profile))}
          onGoal={g => commit({ ...profile, goal: g, updated: Date.now() })}
          onUseCode={applyCode}
        />
      </>,
    )
  }

  if (screen.name === 'social') {
    return wrap(
      <>
        {topbar}
        <Social
          key={screen.tab}
          player={code}
          publicId={publicId}
          week={isoWeek(today)}
          today={today}
          initial={screen.tab}
          dailyPlayed={dailyDone}
          onBack={() => setScreen({ name: 'home' })}
          onPlayDaily={startDaily}
          onPlayBlitz={startBlitz}
          onPlayRound={startChallenge}
          onDuel={startDuel}
        />
      </>,
    )
  }

  if (screen.name === 'games') {
    return wrap(
      <>
        {topbar}
        <Games key={screen.tab} profile={profile} initial={screen.tab} onBack={() => setScreen({ name: 'home' })} onFamous={startFamous} onOwn={startOwn} />
      </>,
    )
  }

  // home: the week strip, the hero board, the modes and the path
  const weekDays = Array.from({ length: 7 }, (_, k) => shiftDay(today, k - 6))
  return wrap(
    <>
      {topbar}
      <CourseScenery initial={current?.unit ?? 1} />
      <div className={styles.home}>
        <aside className={styles.side}>
          <div className={styles.hero}>
            <div className={styles.heroStage}><BoardView pieces3D={settings.pieces3D} idle onReady={(b: Board3D) => b.setPosition(START_FEN)} /></div>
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
                  <p className={styles.kicker}>{current ? `Unit ${current.unit} · ${UNITS[current.unit - 1].title}` : 'Course complete'}</p>
                  <h1>{current?.title ?? 'All lessons complete'}</h1>
                  {current && <p className={styles.dim}>{current.goal}</p>}
                </>
              )}
            </div>
          </div>
          <div className={styles.card}>
            <div className={styles.week}>
              {weekDays.map(d => {
                const s = dayStat(profile, d)
                return (
                  <div key={d} className={styles.weekDay} data-on={s.n > 0 ? '1' : undefined} data-frozen={saved.frozen.includes(d) ? '1' : undefined} data-today={d === today ? '1' : undefined}>
                    <span>{new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>
                    <b>{s.n > 0 ? <Icon name="flame" /> : saved.frozen.includes(d) ? <Icon name="snow" title="Covered by a streak freeze" /> : <span className={styles.weekDot} />}</b>
                  </div>
                )
              })}
            </div>
            <p className={styles.dim}>
              {streak === 0 ? 'Finish a lesson today to start a streak.'
                : dayStat(profile, today).n > 0 ? `${streak} day streak. See you tomorrow!`
                  : `${streak} day streak: one lesson today keeps it alive.`}
              {saved.freezes > 0 && <span className={styles.freezeCount}><Icon name="snow" /> {saved.freezes} freeze{saved.freezes > 1 ? 's' : ''} ready</span>}
            </p>
            <div className={styles.row}>
              {current
                ? <button className={styles.btn} style={{ ['--unit' as string]: UNITS[current.unit - 1].color, ['--unitShade' as string]: UNITS[current.unit - 1].shade }} onClick={() => setCard(current.id)}>Continue: {current.title}</button>
                : null}
              <button className={current ? styles.btnGhost : styles.btn} onClick={() => start(PRACTICE_ID)}>Practice{due > 0 && <span className={styles.due}>{due} to retry</span>}</button>
            </div>
            <p className={styles.syncNote}>
              <Icon name={sync === 'synced' || sync === 'syncing' ? 'cloud' : 'cloudOff'} /> {sync === 'synced' ? 'Saved online' : sync === 'syncing' ? 'Syncing…' : sync === 'offline' ? 'Offline: saved in this browser' : 'Saved in this browser'}
              {' · '}<button className={styles.linkBtn} onClick={() => setScreen({ name: 'stats' })}>stats &amp; device code</button>
            </p>
          </div>
          <Modes dailyNo={dailyNumber(today)} dailyDone={dailyDone} blitzBest={profile.best.blitz} waiting={waiting} onDaily={openDaily} onBlitz={startBlitz} onGames={go({ name: 'games', tab: 'famous' })} onSocial={go({ name: 'social', tab: 'friends' })} />
        </aside>

        <main ref={course} className={styles.path}>
          {UNITS.map(u => {
            const levels = LEVELS.filter(l => l.unit === u.n)
            const complete = levels.filter(l => starsOf(l.id) > 0).length
            return (
              <section key={u.n} data-parade={celebrating && levels.some(l=>l.n===journey?.from || l.n===journey?.to) || undefined} className={styles.worldMap} data-arriving={journey && levels.some(l => l.n === journey.to) || undefined}>
                <div className={styles.mapBanner}>
                  <span>Unit {u.n}</span>
                  <h2>{u.title}</h2>
                  <strong>{complete} of {levels.length} complete</strong>
                </div>
                <ol className={styles.trail}>
                  {levels.map((l, index) => {
                    const nearby = visitors.filter(v => v.level === l.n)
                    const { x, distance, curve, side, spectatorStyle } = trailStop(u.n, index, nearby.length)
                    const stars = starsOf(l.id)
                    const open = openIds.includes(l.id)
                    const active = current?.id === l.id
                    const boss = bossFor(l)
                    return (
                      <li key={l.id} data-level={l.n} data-approach={journey?.to === l.n || undefined} style={{ height: distance || 0 }}>
                        {curve && <svg data-road="" className={styles.route} aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
                          <path className={styles.roadEdge} d={curve} vectorEffect="non-scaling-stroke" />
                          <path className={styles.roadBed} d={curve} vectorEffect="non-scaling-stroke" />
                          <path d={curve} vectorEffect="non-scaling-stroke" />
                        </svg>}
                        {boss && <span className={styles.guard} style={{left:x > 50 ? '82%' : '18%'}} title={boss.name}>
                          <PlayerPortrait spec={boss.avatar} size={98} prestige={0} lazy frameless facing={x > 50 ? -1 : 1} />
                        </span>}
                        {nearby.length > 0 && <div className={styles.neighbours} style={spectatorStyle}>
                          {nearby.map(v => (
                            <span key={v.publicId} role="img" aria-label={v.bot ? `${v.name}, game companion` : v.name} title={v.bot ? `${v.name} · Game companion` : v.name}>
                              <PlayerPortrait spec={v.avatar} size={v.bot ? 48 : 41} prestige={0} lazy frameless facing={-side} />
                              {v.bot && <small>{v.name}</small>}
                            </span>
                          ))}
                        </div>}
                        {greeting && journey?.to === l.n && <div className={styles.greeting} role="status">{greeting}</div>}
                        <button className={styles.stop} data-boss={boss ? true : undefined} data-side={x > 50 ? 'left' : 'right'}
                          style={{ [x > 50 ? 'right' : 'left']: `calc(${x > 50 ? 100 - x : x}% - var(--radius))` }}
                          data-state={active ? 'active' : !open ? 'locked' : 'won'}
                          onClick={() => { sfx('tap'); setCard(l.id) }}
                          aria-label={`${boss ? `Boss ${boss.name} · ` : ''}Level ${l.n}: ${l.title} · ${!open ? 'locked' : active ? 'play' : stars+' stars'}`}>
                          <span className={styles.coin}>
                            {(active || (finished && l.n === LEVELS.length)) && profile.avatar
                              ? <span className={styles.traveller}><Figurine spec={profile.avatar} frameless /></span>
                              : <Icon name={open ? l.icon as IconName : 'lock'} />}
                            {stars > 0 && <span className={styles.levelStars}>{[1,2,3].map(n => <Icon key={n} name="star" className={n <= stars ? styles.starOn : styles.starOff} />)}</span>}
                          </span>
                          <span className={styles.sign}>
                            {boss && <small><Icon name="crown" /> Boss</small>}
                            <b>{l.n}　{l.title}</b>
                            {active && <strong>{boss ? 'Duel' : 'Play'} ▶</strong>}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {UNITS[u.n] && <div className={styles.gate}><Icon name={complete === levels.length ? 'rook' : 'lock'} /> Unit {u.n+1} · {UNITS[u.n].title}</div>}
              </section>
            )
          })}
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
              <Icon name="crown" /> Finish every level to earn a promoted avatar and less time per prompt on your next run.
            </p>
          )}
        </main>
      </div>
      {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} onStart={() => start(card)} onClose={() => setCard(null)} />}
      {promoting === 'ask' && (
        <div className={styles.modalWrap} onClick={() => setPromoting(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Prestige">
            <h2>Prestige {roman(run + 1)}?</h2>
            <p>Your stars reset and the levels lock again, from White’s view onwards. Your XP, streak, calendar, achievements and square stats all stay.</p>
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
            <Victory royal player={profile.avatar} guests={visitors.slice(-4).map(v=>v.avatar)} />
            <div className={styles.promotedCrest}><Crest prestige={run} size={88} /></div>
            <p className={styles.kicker}>Prestige {roman(run)}</p>
            <h2>Promoted to {tierFor(run).name}!</h2>
            <p className={styles.dim}>The path starts again, now with {seconds} seconds a prompt. Good luck.</p>
            <button className={styles.btnPrestige} onClick={() => setPromoting(null)} autoFocus>Let’s go</button>
          </div>
        </div>
      )}
    </>,
  )
}
