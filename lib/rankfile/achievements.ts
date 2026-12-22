/**
 * Rank & File achievements. Each is a check against the profile (and, right after a game, that game's
 * result); `earned` returns the ones newly unlocked so the game can celebrate them. Ids are stored in
 * profile.ach, so never rename one.
 */
import { LEVELS, UNITS } from './levels'
import { currentStreak, levelStat, runKey, type Profile } from './profile'

export interface GameFacts {
  levelId?: string
  mode: 'lesson' | 'practice' | 'daily' | 'blitz' | 'challenge' | 'game' | 'duel'
  passed: boolean
  mistakes: number
  answers: number
  avgMs: number
  /** local hour the game finished */
  hour: number
}

export interface Achievement {
  id: string
  title: string
  desc: string
  /** an IconName */
  icon: string
  /** groups them on the achievements page */
  group: 'Learning' | 'Mastery' | 'Speed' | 'Habit' | 'Modes' | 'Social'
  check: (p: Profile, g?: GameFacts) => boolean
}

const starsIn = (p: Profile, ids: string[], min: number) => ids.every(id => levelStat(p, runKey(id, p.prestige)).stars >= min || levelStat(p, id).stars >= min)
const unitIds = (n: number) => LEVELS.filter(l => l.unit === n).map(l => l.id)
const threeStarCount = (p: Profile) => p.levels.filter(l => l.stars >= 3 && !l.id.startsWith('game:')).length
const lessons = (p: Profile) => p.days.reduce((s, d) => s + d.n, 0)

const unitDone = (n: number, id: string, title: string, desc: string, icon: string): Achievement => ({
  id, title, desc, icon, group: 'Learning', check: p => starsIn(p, unitIds(n), 1),
})

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', title: 'First move', desc: 'Finish your first lesson.', icon: 'pawn', group: 'Learning', check: p => lessons(p) >= 1 },
  unitDone(1, 'unit1', 'Cartographer', `Finish unit 1, “${UNITS[0].title}”.`, 'target'),
  unitDone(2, 'unit2', 'Roll call', `Finish unit 2, “${UNITS[1].title}”.`, 'tag'),
  unitDone(3, 'unit3', 'In motion', `Finish unit 3, “${UNITS[2].title}”.`, 'knight'),
  unitDone(4, 'unit4', 'Hands on', `Finish unit 4, “${UNITS[3].title}”.`, 'hand'),
  unitDone(5, 'unit5', 'Small print', `Finish unit 5, “${UNITS[4].title}”.`, 'rook'),
  unitDone(6, 'unit6', 'Book learning', `Finish unit 6, “${UNITS[5].title}”.`, 'book'),
  unitDone(7, 'unit7', 'Blindfold', `Finish unit 7, “${UNITS[6].title}”.`, 'eyeOff'),
  { id: 'perfectSprint', title: 'Twenty straight', desc: 'Beat Square sprint with 20 correct answers in a row.', icon: 'bolt', group: 'Mastery', check: (_,g) => g?.levelId === 'speed' && g.passed && g.answers === 20 && !g.mistakes },
  { id: 'flawless', title: 'Flawless', desc: 'A lesson with no mistakes.', icon: 'check', group: 'Mastery', check: (_, g) => !!g && g.mode === 'lesson' && g.passed && g.mistakes === 0 },
  { id: 'stars3', title: 'Hat-trick', desc: 'Three stars on a level.', icon: 'star', group: 'Mastery', check: p => threeStarCount(p) >= 1 },
  { id: 'stars10', title: 'Star collector', desc: 'Three stars on ten levels.', icon: 'star', group: 'Mastery', check: p => threeStarCount(p) >= 10 },
  { id: 'starsAll', title: 'Constellation', desc: 'Three stars on every level of a run.', icon: 'crown', group: 'Mastery', check: p => starsIn(p, LEVELS.map(l => l.id), 3) },
  { id: 'prestige1', title: 'Promoted', desc: 'Prestige for the first time.', icon: 'crown', group: 'Mastery', check: p => p.prestige >= 1 },
  { id: 'prestige6', title: 'Diamond King', desc: 'Reach prestige VI.', icon: 'king', group: 'Mastery', check: p => p.prestige >= 6 },
  { id: 'quick1', title: 'Lightning', desc: 'A right answer in under a second.', icon: 'bolt', group: 'Speed', check: p => p.best.quick > 0 && p.best.quick < 1000 },
  { id: 'avg2', title: 'Speed reader', desc: 'A whole lesson averaging under two seconds.', icon: 'clock', group: 'Speed', check: (_, g) => !!g && g.mode === 'lesson' && g.passed && g.avgMs < 2000 },
  { id: 'combo10', title: 'On a roll', desc: 'Ten right answers in a row.', icon: 'flame', group: 'Speed', check: p => p.best.combo >= 10 },
  { id: 'combo30', title: 'Unstoppable', desc: 'Thirty right answers in a row.', icon: 'flame', group: 'Speed', check: p => p.best.combo >= 30 },
  { id: 'streak3', title: 'Warming up', desc: 'Practise three days in a row.', icon: 'flame', group: 'Habit', check: p => Math.max(p.bestStreak, currentStreak(p)) >= 3 },
  { id: 'streak7', title: 'Week of chess', desc: 'Practise seven days in a row.', icon: 'flame', group: 'Habit', check: p => Math.max(p.bestStreak, currentStreak(p)) >= 7 },
  { id: 'streak30', title: 'Habit formed', desc: 'Practise thirty days in a row.', icon: 'flame', group: 'Habit', check: p => Math.max(p.bestStreak, currentStreak(p)) >= 30 },
  { id: 'xp1k', title: 'Four figures', desc: 'Earn 1,000 XP.', icon: 'bolt', group: 'Habit', check: p => p.xp >= 1000 },
  { id: 'xp10k', title: 'Five figures', desc: 'Earn 10,000 XP.', icon: 'bolt', group: 'Habit', check: p => p.xp >= 10000 },
  { id: 'owl', title: 'Night owl', desc: 'Finish a game between midnight and 5 am.', icon: 'kingDark', group: 'Habit', check: (_, g) => !!g && g.hour < 5 },
  { id: 'lark', title: 'Early bird', desc: 'Finish a game between 5 and 7 in the morning.', icon: 'king', group: 'Habit', check: (_, g) => !!g && g.hour >= 5 && g.hour < 7 },
  { id: 'daily1', title: 'Daily dose', desc: 'Play a Daily challenge.', icon: 'calendar', group: 'Modes', check: p => p.best.dailies >= 1 },
  { id: 'daily7', title: 'Regular', desc: 'Play seven Daily challenges.', icon: 'calendar', group: 'Modes', check: p => p.best.dailies >= 7 },
  { id: 'dailyPerfect', title: 'Ten out of ten', desc: 'Get every Daily challenge prompt right.', icon: 'check', group: 'Modes', check: (_, g) => !!g && g.mode === 'daily' && g.mistakes === 0 && g.answers >= 10 },
  { id: 'blitz15', title: 'Quick fire', desc: 'Fifteen right in one Blitz.', icon: 'timer', group: 'Modes', check: p => p.best.blitzOk >= 15 },
  { id: 'blitz30', title: 'Rapid', desc: 'Thirty right in one Blitz.', icon: 'timer', group: 'Modes', check: p => p.best.blitzOk >= 30 },
  { id: 'blitz45', title: 'Bullet', desc: 'Forty-five right in one Blitz.', icon: 'timer', group: 'Modes', check: p => p.best.blitzOk >= 45 },
  { id: 'friend1', title: 'Study partner', desc: 'Add a friend.', icon: 'users', group: 'Social', check: p => p.best.friends >= 1 },
  { id: 'friend5', title: 'Chess club', desc: 'Add five friends.', icon: 'users', group: 'Social', check: p => p.best.friends >= 5 },
  { id: 'sent1', title: 'Challenger', desc: 'Send a friend a challenge.', icon: 'swords', group: 'Social', check: p => p.best.sent >= 1 },
  { id: 'challenge', title: 'Accepted', desc: 'Play a challenge a friend sent you.', icon: 'swords', group: 'Social', check: (_, g) => !!g && g.mode === 'challenge' },
]

/** Achievements unlocked by this profile (and game) that it doesn't have yet */
export function earned(p: Profile, g?: GameFacts): Achievement[] {
  const have = new Set(p.ach)
  return ACHIEVEMENTS.filter(a => !have.has(a.id) && a.check(p, g))
}

export const achievementById = (id: string) => ACHIEVEMENTS.find(a => a.id === id)
