import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { blitzRound, dailyLesson, makeLesson, newSeed, weakSquaresLesson, type Exercise } from '../../lib/rankfile/exercises'
import { LEVELS, PRACTICE_ID, UNITS, levelById, unlocked, type LevelDef } from '../../lib/rankfile/levels'
import {
  applyLesson, cleanAvatar, currentStreak, dayKey, dayStat, emptyProfile, isoWeek, levelStat, mergeProfiles, runKey, sameProfile, secondsFor, shiftDay,
  squareIndex, weekXp, withBests, xpMultiplier,
  type LessonResult, type Profile,
} from '../../lib/rankfile/profile'
import {
  loadProfile, loadPublicId, loadSettings, markTipSeen, newCode, parseCode, playerCode, saveProfile, savePublicId, saveSettings, seenTips, setPlayerCode,
  type Settings as SettingsData,
} from '../../lib/rankfile/storage'
import {
  addFriend, createChallenge, fetchChallenge, hasBackend, hello, pullProfile, pushProfile, submitScore,
  type Challenge, type SyncStatus,
} from '../../lib/rankfile/sync'
import { duckMusic, setMusicEnabled, setMusicVolume, setMuted, setSfxVolume, setTrack, sfx, stopMusic, unlockAudio, type Track } from '../../lib/rankfile/audio'
import { setHaptics } from '../../lib/rankfile/haptics'
import { earned, type GameFacts } from '../../lib/rankfile/achievements'
import { challengeLink, dailyNumber, gameLink, gridText, share } from '../../lib/rankfile/share'
import type { Board3D } from '../../lib/rankfile/board3d'
import BoardView from './BoardView'
import Lesson, { type LessonMode, type LessonOutcome } from './Lesson'
import Results, { type GameKind, type RankInfo } from './Results'
import Stats from './Stats'
import Social, { type SocialTab } from './Social'
import Settings from './Settings'
import Backdrop from './Backdrop'
import { themeOf, unitLook, type ThemeId } from '../../lib/rankfile/themes'
import { setBoardPalette } from '../../lib/rankfile/board3d'
import Icon, { type IconName } from './Icons'
import Crest, { roman, tierFor } from './Crest'
import Avatar from './Avatar'
import AvatarMaker from './AvatarMaker'
import Title, { Modes } from './Title'
import styles from './RankFile.module.css'

/** One game being played: where it came from, and the prompts (a seed makes them repeatable for challenges) */
interface Game {
  kind: GameKind
  levelId: string
  seed?: string
  exercises: Exercise[]
  challenge?: Challenge
}

type Screen =
  | { name: 'title' }
  | { name: 'avatar' }
  | { name: 'home' }
  | { name: 'lesson'; game: Game; key: number }
  | { name: 'results'; game: Game; outcome: LessonOutcome; streakGrew: boolean; key: number; rank?: RankInfo | null | 'pending'; newBest?: boolean }
  | { name: 'stats' }
  | { name: 'social'; tab: SocialTab }
  | { name: 'landing'; code: string; challenge: Challenge | null | 'loading' }

/** The 3D board's palette follows the theme (set before any board of this render is built) */
let boardTheme: ThemeId | null = null
function applyBoardTheme(id: ThemeId) {
  if (boardTheme === id) return
  boardTheme = id
  setBoardPalette(themeOf(id).board)
}

/** Keys that remount a lesson or results screen */
let keySeq = 0
const nextKey = () => ++keySeq

interface Toast { id: number; title: string; desc: string; icon: IconName; kind: 'ach' | 'info'; out?: boolean }

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const PRACTICE_COLOR = 'var(--rf-sun)'
const DAILY_COLOR = 'var(--rf-gold)'
const BLITZ_COLOR = 'var(--rf-pink)'
/** The silhouettes in the background of each unit on the path */
const UNIT_GHOSTS: IconName[][] = [
  ['rook', 'pawn', 'bishop'], ['knight', 'queen', 'pawn'], ['bishop', 'knight', 'rook'], ['hand', 'pawn', 'knight'],
  ['queen', 'rook', 'king'], ['book', 'bishop', 'crown'], ['eyeOff', 'knight', 'king'],
]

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
function LevelCard({ level, stars, locked, seconds, themeId, onStart, onClose }: { level: LevelDef; stars: number; locked: boolean; seconds: number; themeId: ThemeId; onStart: () => void; onClose: () => void }) {
  const [open, setOpen] = useState(() => !seenTips().includes(level.id))
  const unit = { ...UNITS[level.unit - 1], ...unitLook(themeId, level.unit) }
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

/** What a game kind looks like in the lesson screen */
function lessonLook(game: Game, profile: Profile, themeId: ThemeId) {
  const level = levelById(game.levelId)
  const run = profile.prestige
  switch (game.kind) {
    case 'daily': return { title: `Daily #${dailyNumber(dayKey())}`, color: DAILY_COLOR, mode: 'scored' as LessonMode, seconds: 10, badge: `Daily #${dailyNumber(dayKey())}`, fast: 4500 }
    case 'blitz': return { title: 'Blitz', color: BLITZ_COLOR, mode: 'blitz' as LessonMode, seconds: 10, badge: 'Blitz', fast: 4500 }
    case 'challenge': return {
      title: 'Challenge', color: BLITZ_COLOR, mode: (game.levelId === 'blitz' ? 'blitz' : 'scored') as LessonMode, seconds: 10,
      badge: game.challenge?.from ? `vs ${game.challenge.from.name}` : 'Challenge', fast: 4500,
    }
    default: return {
      title: level ? level.title : 'Practice', color: level ? unitLook(themeId, level.unit).color : PRACTICE_COLOR, mode: 'lesson' as LessonMode,
      seconds: secondsFor(run), badge: undefined, fast: (level?.fast ?? 4500) * (secondsFor(run) / 10),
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
  // the whole look follows the theme; boards built from here on take its colours
  const theme = themeOf(settings.bg)
  applyBoardTheme(theme.id)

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
    ? (screen.game.kind === 'blitz' || screen.game.levelId === 'blitz' ? 'blitz' : 'lesson')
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
  const today = dayKey()
  const dailyDone = profile.best.lastDaily === today

  const play = (game: Game) => {
    sfx('go')
    setCard(null)
    setScreen({ name: 'lesson', game, key: nextKey() })
  }
  const start = (levelId: string, exercises?: Exercise[]) => {
    if (levelId !== PRACTICE_ID) markTipSeen(levelId)
    if (levelId === PRACTICE_ID) { play({ kind: 'practice', levelId, exercises: exercises ?? makeLesson(levelId, profile, openIds) }); return }
    const seed = newSeed()
    play({ kind: 'path', levelId, seed, exercises: makeLesson(levelId, undefined, undefined, seed) })
  }
  const startDaily = () => play({ kind: 'daily', levelId: 'daily', seed: today, exercises: dailyLesson(today) })
  const startBlitz = () => { const seed = newSeed(); play({ kind: 'blitz', levelId: 'blitz', seed, exercises: blitzRound(seed) }) }
  const startChallenge = (ch: Challenge) => {
    if (ch.from) void befriend(ch.from.publicId, true)
    const exercises = ch.levelId === 'blitz' ? blitzRound(ch.seed) : makeLesson(ch.levelId, undefined, undefined, ch.seed)
    play({ kind: 'challenge', levelId: ch.levelId, seed: ch.seed, exercises, challenge: ch })
  }
  const openDaily = () => { if (dailyDone) { sfx('tap'); setScreen({ name: 'social', tab: 'daily' }) } else startDaily() }

  const done = (game: Game, outcome: LessonOutcome) => {
    const before = currentStreak(profile, today)
    const right = outcome.answers.filter(a => a.ok).length
    const mistakes = outcome.answers.length - right
    const result: LessonResult = {
      day: today,
      level: game.kind === 'path' ? runKey(game.levelId, profile.prestige) : game.kind === 'practice' ? PRACTICE_ID : game.kind,
      xp: outcome.xp,
      stars: outcome.stars,
      ok: right,
      tot: outcome.answers.length,
      ms: Math.round(outcome.answers.reduce((s, a) => s + a.ms, 0)),
      squares: outcome.answers.map(a => [squareIndex(a.ex.square), a.ok, Math.round(a.ms)]),
    }
    const prevBlitz = profile.best.blitz
    let next = applyLesson(profile, result)
    next = withBests(next, {
      combo: outcome.maxCombo,
      quick: outcome.quickest,
      blitz: game.kind === 'blitz' ? outcome.score : 0,
      blitzOk: game.kind === 'blitz' ? right : 0,
      dailies: game.kind === 'daily' && profile.best.lastDaily !== today ? profile.best.dailies + 1 : 0,
      lastDaily: game.kind === 'daily' ? today : '',
    })
    const facts: GameFacts = {
      mode: game.kind === 'path' ? 'lesson' : game.kind,
      passed: outcome.passed, mistakes, answers: outcome.answers.length,
      avgMs: result.ms / Math.max(1, result.tot), hour: new Date().getHours(),
    }
    next = award(next, facts)
    commit(next)

    const key = nextKey()
    const scored = game.kind === 'daily' || game.kind === 'blitz' || game.kind === 'challenge'
    const online = hasBackend()
    setScreen({
      name: 'results', game, outcome, key, streakGrew: currentStreak(next, today) > before,
      rank: scored ? (online ? 'pending' : null) : undefined,
      newBest: game.kind === 'blitz' && prevBlitz > 0 && outcome.score > prevBlitz,
    })
    if (scored && online) {
      const boardKey = game.kind === 'daily' ? today : game.kind === 'blitz' ? isoWeek(today) : game.challenge!.code
      const grid = outcome.answers.map(a => (a.ok ? '1' : '0')).join('')
      // the card first, so the board can show our name
      void publish(next, code).then(() => submitScore(code, game.kind as 'daily' | 'blitz' | 'challenge', boardKey, {
        score: outcome.score, ok: right, tot: outcome.answers.length, ms: result.ms, grid,
      })).then(r => setScreen(s => (s.name === 'results' && s.key === key ? { ...s, rank: r } : s)))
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
          : `Rank & File, ${level?.title ?? 'practice'}: ${right}/${outcome.answers.length}${outcome.stars ? `, ${outcome.stars} star${outcome.stars === 1 ? '' : 's'}` : ''}\n${grid}`
    const r = await share(text, gameLink())
    return r === 'copied' ? 'Copied: paste it anywhere.' : r === 'shared' ? 'Shared!' : 'Couldn’t share this time.'
  }
  const sendChallenge = async (game: Game, outcome: LessonOutcome) => {
    if (!hasBackend() || !game.seed) return 'Challenges need the online backend.'
    if (!loadPublicId(code)) await publish(profileRef.current, code)
    const c = await createChallenge(code, game.levelId, game.seed, {
      score: outcome.score, ok: outcome.answers.filter(a => a.ok).length, tot: outcome.answers.length,
      ms: Math.round(outcome.answers.reduce((s, a) => s + a.ms, 0)), grid: outcome.answers.map(a => (a.ok ? '1' : '0')).join(''),
    })
    if (!c) return 'Couldn’t reach the server. Try again in a moment.'
    const what = game.levelId === 'blitz' ? 'a minute of Blitz' : `“${levelById(game.levelId)?.title ?? 'a lesson'}”`
    const r = await share(`I scored ${outcome.score.toLocaleString('en-GB')} on ${what} in Rank & File. Same prompts, your turn:`, challengeLink(c))
    commit(award(withBests({ ...profileRef.current, updated: Date.now() }, { sent: profileRef.current.best.sent + 1 })))
    return r === 'copied' ? 'Challenge link copied: send it to a friend.' : r === 'shared' ? 'Challenge sent!' : `Send this link: ${challengeLink(c)}`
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
              <div><span className={styles.kicker}>{t.kind === 'ach' ? 'Achievement unlocked' : 'Friends'}</span><b>{t.title}</b><small className={styles.dim}>{t.desc}</small></div>
            </div>
          ))}
        </div>
      )}
    </>
  )
  // the scenery: full strength on the title and challenge screens, under a veil where there's text to read
  const dim = !(screen.name === 'title' || screen.name === 'landing' || screen.name === 'avatar')
  const wrap = (body: React.ReactNode) => (
    <div className={styles.themeRoot} style={theme.vars as React.CSSProperties}>
      <Backdrop id={settings.bg} dim={dim} still={screen.name === 'lesson'} />
      <div className={styles.game} data-theme={theme.id} data-scheme={theme.scheme}>{body}{overlays}</div>
    </div>
  )

  /* ---------------- screens */
  if (screen.name === 'lesson') {
    const look = lessonLook(screen.game, profile, settings.bg)
    return wrap(
      <Lesson
        key={screen.key}
        title={look.title}
        exercises={screen.game.exercises}
        fast={look.fast}
        seconds={look.seconds}
        xpMult={xpMultiplier(run)}
        color={look.color}
        mode={look.mode}
        badge={look.badge}
        onDone={o => done(screen.game, o)}
        onQuit={() => setScreen(screen.game.kind === 'path' || screen.game.kind === 'practice' ? { name: 'home' } : { name: 'title' })}
      />,
    )
  }

  const streak = currentStreak(profile, today)
  const todayXp = dayStat(profile, today).xp

  if (screen.name === 'results') {
    const { game, outcome } = screen
    const level = game.kind === 'path' ? levelById(game.levelId) : undefined
    const nextLevel = level && LEVELS.find(l => l.n === level.n + 1)
    const ch = game.challenge
    return wrap(
      <>
        <Results
          key={screen.key}
          outcome={outcome}
          kind={game.kind}
          level={level}
          label={game.kind === 'daily' ? `Daily #${dailyNumber(today)}` : game.kind === 'blitz' ? 'Blitz · one minute' : game.kind === 'challenge' ? `Challenge${ch?.from ? ` from ${ch.from.name}` : ''}` : undefined}
          me={{ avatar: profile.avatar, prestige: run }}
          streak={streak}
          streakGrew={screen.streakGrew}
          goal={profile.goal}
          todayXp={todayXp}
          rank={screen.rank}
          newBest={screen.newBest}
          rival={ch?.from ? { name: ch.from.name, avatar: cleanAvatar(ch.from.avatar), prestige: ch.from.prestige, score: ch.fromScore } : undefined}
          onHome={() => setScreen(game.kind === 'path' || game.kind === 'practice' ? { name: 'home' } : { name: 'title' })}
          onRetry={game.kind === 'path' ? () => start(game.levelId) : game.kind === 'practice' ? () => start(PRACTICE_ID) : game.kind === 'blitz' ? startBlitz : undefined}
          onNext={nextLevel ? () => setCard(nextLevel.id) : undefined}
          onShare={() => shareResult(game, outcome)}
          onChallenge={(game.kind === 'path' || game.kind === 'blitz') && game.seed ? () => sendChallenge(game, outcome) : undefined}
          onBoard={game.kind === 'daily' || game.kind === 'blitz' ? () => setScreen({ name: 'social', tab: game.kind as SocialTab }) : undefined}
        />
        {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} seconds={seconds} themeId={settings.bg} onStart={() => start(card)} onClose={() => setCard(null)} />}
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
      <button className={styles.logo} onClick={go({ name: 'title' })} aria-label="Rank & File: title screen"><b className={styles.logoLong}>Rank<span>&amp;</span>File</b><b className={styles.logoShort}>R<span>&amp;</span>F</b></button>
      <button className={styles.crestBtn} onClick={go({ name: 'avatar' })} aria-label={`${profile.name || 'Your player'}${run ? `, prestige ${roman(run)} ${tierFor(run).name}` : ''}: edit`} title={profile.name}>
        <Avatar spec={profile.avatar} size={38} prestige={run} />
      </button>
      <span className={styles.spacer} />
      <span className={styles.chip} title={`${streak} day streak`} data-on={streak > 0 && dayStat(profile, today).n > 0 ? '1' : undefined}><Icon name="flame" /> {streak}</span>
      <span className={`${styles.chip} ${styles.chipGoal}`} title={`${todayXp} of ${profile.goal} XP today`}><GoalRing value={todayXp} goal={profile.goal} /> {todayXp}<small>/{profile.goal}</small></span>
      <button className={styles.iconBtn} onClick={go(screen.name === 'social' ? { name: 'home' } : { name: 'social', tab: 'league' })} aria-label="Friends and leaderboards"><Icon name="users" /></button>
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
              <Avatar spec={cleanAvatar(ch.from?.avatar ?? null)} size={110} prestige={ch.from?.prestige ?? 0} />
              <h1>{ch.from?.name ?? 'A friend'} scored {ch.fromScore.toLocaleString('en-GB')}</h1>
              <p className={styles.dim}>
                {ch.levelId === 'blitz' ? 'One minute of Blitz' : `Ten prompts of “${level?.title ?? 'a lesson'}”`}: the same prompts they had, ten seconds each.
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
        onPlay={go({ name: 'home' })}
        onPractice={() => start(PRACTICE_ID)}
        onProgress={go({ name: 'stats' })}
        onEdit={go({ name: 'avatar' })}
        onDaily={openDaily}
        onBlitz={startBlitz}
        onSocial={go({ name: 'social', tab: 'league' })}
      />,
    )
  }

  if (screen.name === 'avatar') {
    const first = !profile.avatar || !profile.name
    return wrap(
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
          themeId={settings.bg}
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
        />
      </>,
    )
  }

  // home: the week strip, the hero board, the modes and the path
  const weekDays = Array.from({ length: 7 }, (_, k) => shiftDay(today, k - 6))
  return wrap(
    <>
      {topbar}
      <div className={`${styles.home} ${styles.enter}`}>
        <aside className={styles.side}>
          <div className={styles.hero}>
            <div className={styles.heroStage}><BoardView key={theme.id} idle onReady={(b: Board3D) => b.setPosition(START_FEN)} /></div>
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
                ? <button className={styles.btn} style={{ ['--unit' as string]: unitLook(settings.bg, current.unit).color, ['--unitShade' as string]: unitLook(settings.bg, current.unit).shade }} onClick={() => setCard(current.id)}>Continue: {current.title}</button>
                : null}
              <button className={current ? styles.btnGhost : styles.btn} onClick={() => start(PRACTICE_ID)}>Practice</button>
            </div>
            <p className={styles.syncNote}>
              <Icon name={sync === 'synced' || sync === 'syncing' ? 'cloud' : 'cloudOff'} /> {sync === 'synced' ? 'Saved online' : sync === 'syncing' ? 'Syncing…' : sync === 'offline' ? 'Offline: saved in this browser' : 'Saved in this browser'}
              {' · '}<button className={styles.linkBtn} onClick={() => setScreen({ name: 'stats' })}>stats &amp; device code</button>
            </p>
          </div>
          <Modes dailyNo={dailyNumber(today)} dailyDone={dailyDone} blitzBest={profile.best.blitz} onDaily={openDaily} onBlitz={startBlitz} onSocial={go({ name: 'social', tab: 'friends' })} />
        </aside>

        <main className={styles.path}>
          {UNITS.map(u => (
            <section key={u.n} className={styles.unit} style={{ ['--unit' as string]: unitLook(settings.bg, u.n).color, ['--unitShade' as string]: unitLook(settings.bg, u.n).shade }}>
              <div className={styles.unitDeco} aria-hidden="true">
                <div className={styles.checker} />
                {(UNIT_GHOSTS[u.n - 1] ?? UNIT_GHOSTS[0]).map((g, k) => <Icon key={k} name={g} size={[190, 140, 90][k]} className={styles.ghost} />)}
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
      {card && <LevelCard level={levelById(card)!} stars={starsOf(card)} locked={!openIds.includes(card)} seconds={seconds} themeId={settings.bg} onStart={() => start(card)} onClose={() => setCard(null)} />}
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
            <div className={styles.promotedCrest}><Crest prestige={run} size={150} /></div>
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
