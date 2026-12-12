/**
 * Everything players can meet in a run: clears, comrades and their banes, Posters, Launches, State Secrets,
 * Tools, Vouchers, Tickets, Inspectors and Ministries. Effects are small hooks the run and the round call.
 * The design document (Tetratro artifact) is the source of truth for names and numbers; this is the first batch.
 */
import type { ClearId, Rules, ScoreCtx, ToolId, Upgrade } from './types'
import { BASE, PENTAS, type Paint, type Shape } from './pieces'

// ---------------------------------------------------------------- clears
export interface ClearDef { name: string; chips: number; mult: number; lc: number; lm: number; launch: string; secret?: boolean; hard?: boolean }
export const CLEARS: Record<ClearId, ClearDef> = {
  single: { name: 'Single', chips: 10, mult: 1, lc: 10, lm: 1, launch: 'Sputnik' },
  double: { name: 'Double', chips: 25, mult: 2, lc: 15, lm: 1, launch: 'Vostok' },
  triple: { name: 'Triple', chips: 45, mult: 3, lc: 20, lm: 2, launch: 'Voskhod' },
  tetris: { name: 'Tetris', chips: 80, mult: 5, lc: 30, lm: 3, launch: 'Mir', hard: true },
  tspin1: { name: 'T-Spin Single', chips: 40, mult: 3, lc: 20, lm: 2, launch: 'Salyut', hard: true },
  tspin2: { name: 'T-Spin Double', chips: 70, mult: 5, lc: 25, lm: 2, launch: 'Salyut', hard: true },
  tspin3: { name: 'T-Spin Triple', chips: 110, mult: 7, lc: 30, lm: 3, launch: 'Salyut', hard: true },
  mono: { name: 'Mono Line', chips: 35, mult: 4, lc: 20, lm: 2, launch: 'Luna' },
  rainbow: { name: 'Rainbow Line', chips: 30, mult: 3, lc: 15, lm: 2, launch: 'Venera' },
  pentris: { name: 'Pentris', chips: 140, mult: 8, lc: 40, lm: 4, launch: 'Buran', secret: true, hard: true },
  monotetris: { name: 'Mono Tetris', chips: 200, mult: 12, lc: 40, lm: 4, launch: 'Soyuz', secret: true, hard: true },
}
export const clearBase = (id: ClearId, level: number) => ({
  chips: CLEARS[id].chips + CLEARS[id].lc * (level - 1),
  mult: CLEARS[id].mult + CLEARS[id].lm * (level - 1),
})
/** Launches level a clear type; Salyut levels all three T-Spins */
export const LAUNCHES: { name: string; clears: ClearId[]; secret?: boolean }[] = [
  { name: 'Sputnik', clears: ['single'] },
  { name: 'Vostok', clears: ['double'] },
  { name: 'Voskhod', clears: ['triple'] },
  { name: 'Mir', clears: ['tetris'] },
  { name: 'Salyut', clears: ['tspin1', 'tspin2', 'tspin3'] },
  { name: 'Luna', clears: ['mono'] },
  { name: 'Venera', clears: ['rainbow'] },
  { name: 'Buran', clears: ['pentris'], secret: true },
  { name: 'Soyuz', clears: ['monotetris'], secret: true },
]

// ---------------------------------------------------------------- comrades & banes
export type Rank = 'C' | 'U' | 'R' | 'L'
export const RANK_NAME: Record<Rank, string> = { C: 'Apprentice', U: 'Foreman', R: 'Commissar', L: 'Hero' }
export const RANK_POWER: Record<Rank, number> = { C: 1, U: 2, R: 4, L: 5 }
export const RANK_PRICE: Record<Rank, number> = { C: 4, U: 6, R: 8, L: 20 }
export type WorkerRole = 'flag' | 'brick' | 'box' | 'coin' | 'stamp' | 'shovel' | 'binoc' | 'hero' | 'hammer' | 'torch' | 'none'

export interface ComradeInst { uid: string; id: string; baneCleared?: boolean; state: Record<string, number> }
export interface PaydayCtx { add: (label: string, amount: number) => void; subtotal: () => number; tetrises: number; comboBreaks: number }
/** over = production ÷ target at the whistle (1.5 means 50% overproduction) */
export interface QuotaEndCtx { passed: boolean; over: number }
export interface LockInfo { cleared: boolean; shape: string; fromHold: boolean }
/** the last stretch of a shift, in seconds, for Overtime Rush and the Night Shift */
export const LATE_SEC = 20
export interface Hooks {
  mods?: (r: Rules) => void
  score?: (s: ScoreCtx, me: ComradeInst) => void
  onClear?: (clear: ClearId, me: ComradeInst) => void
  /** every locked piece; mem is this comrade's memory for the current shift */
  onLock?: (l: LockInfo, me: ComradeInst, mem: Record<string, number>) => void
  payday?: (p: PaydayCtx, me: ComradeInst) => void
  quotaEnd?: (q: QuotaEndCtx, me: ComradeInst) => void
}
export interface ComradeDef extends Hooks { id: string; name: string; rank: Rank; cat: string; boon: string; bane: string; role: WorkerRole; outfit?: string }
export interface BaneDef extends Hooks { id: string; name: string; text: string; power: number }

/** Score helpers: every step records what it did, to whom, so the freeze and the shift ledger can show it */
const short = (name: string) => name.replace(/^The /, '')
const addMult = (s: ScoreCtx, me: ComradeInst, label: string, n: number, bane = false) => {
  const v = !bane && n > 0 ? n * s.addBoost : n
  s.mult += v
  s.steps.push({ label, kind: 'add', amount: v, uid: me.uid, bane })
}
const mulMult = (s: ScoreCtx, me: ComradeInst, label: string, n: number, bane = false) => {
  const f = Math.round(n * 100) / 100
  s.mult *= f
  s.steps.push({ label, kind: 'mul', amount: f, uid: me.uid, bane })
}
const addChips = (s: ScoreCtx, me: ComradeInst, label: string, n: number, bane = false) => {
  s.chips += n
  s.steps.push({ label, kind: 'chips', amount: n, uid: me.uid, bane })
}
const w = (r: Rules, s: Shape, f: (v: number) => number) => { r.weights[s] = Math.max(0, f(r.weights[s] ?? 0)) }
const cellsOf = (s: ScoreCtx, shape: string) => s.cleared.filter(c => c.s === shape).length

export const BANES: Record<string, BaneDef> = {
  needtoknow: { id: 'needtoknow', name: 'Need to Know', text: "You can't see the next pieces.", power: 4, mods: r => { r.previewHidden = true } },
  disinfo: { id: 'disinfo', name: 'Capitalist Disinformation', text: "1 in 3 of the next pieces shown is wrong.", power: 3, mods: r => { r.previewLie = Math.max(r.previewLie, 1 / 3) } },
  redacted: { id: 'redacted', name: 'Redacted', text: "No landing shadow (ghost piece).", power: 2, mods: r => { r.ghost = false } },
  delay: { id: 'delay', name: 'Bureaucratic Delay', text: "Your controls react a little late (0.12 s).", power: 3, mods: r => { r.inputDelay = 120 } },
  discipline: { id: 'discipline', name: 'Iron Discipline', text: "No soft drop: pieces can't be sped down gently.", power: 1, mods: r => { r.softDrop = false } },
  committee: { id: 'committee', name: 'Committee Decision', text: "Every 6th piece appears in a random column.", power: 3, mods: r => { r.committeeEvery = 6 } },
  westwind: { id: 'westwind', name: 'Market Forces', text: "1 piece in 5 has left and right swapped.", power: 3, mods: r => { r.swapLR = 0.2 } },
  hangover: { id: 'hangover', name: 'Monday Morning', text: "Every 7th piece arrives already turned.", power: 1, mods: r => { r.hangoverEvery = 7 } },
  accelerated: { id: 'accelerated', name: 'Accelerated Plan', text: "Pieces fall faster (gravity +3).", power: 3, mods: r => { r.gravity += 3 } },
  overtime: { id: 'overtime', name: 'Overtime Rush', text: "Pieces fall twice as fast in the last 20 seconds.", power: 2, mods: r => { r.gravityMulLate = 2 } },
  surplus: { id: 'surplus', name: 'Surplus Zigzags', text: "More S and Z pieces, the awkward zigzags.", power: 1, mods: r => { w(r, 'S', v => v + 2); w(r, 'Z', v => v + 2) } },
  redsurplus: { id: 'redsurplus', name: 'Red Surplus', text: "Twice as many Z pieces.", power: 1, mods: r => { w(r, 'Z', v => v * 2) } },
  crooked: { id: 'crooked', name: 'Crooked Production', text: "Five-cell pieces (pentominoes) start to appear.", power: 2, mods: r => { PENTAS.forEach(p => w(r, p, v => Math.max(v, 2))) } },
  housing: { id: 'housing', name: 'Housing Shortage', text: "The board is 2 rows shorter.", power: 2, mods: r => { r.rows -= 2 } },
  steppe: { id: 'steppe', name: 'Endless Steppe', text: "The board is 12 columns wide: rows take longer to fill.", power: 3, mods: r => { r.cols = 12 } },
  wagons: { id: 'wagons', name: 'Smaller Wagons', text: "Narrow rows hold fewer cells, so fewer Bricks.", power: 1 },
  rubble: { id: 'rubble', name: 'Rubble from the Last Shift', text: "Every shift starts with 2 junk rows at the bottom.", power: 2, mods: r => { r.startGarbage += 2 } },
  shortshift: { id: 'shortshift', name: 'Short Shift', text: "Every shift is 10 seconds shorter.", power: 2, mods: r => { r.shift -= 10 } },
  fuel: { id: 'fuel', name: 'Fuel Rationing', text: "One Burn fewer per shift.", power: 1, mods: r => { r.burns -= 1 } },
  requisition: { id: 'requisition', name: 'Requisition', text: "Every payday is 20% smaller.", power: 2, payday: p => { const t = p.subtotal(); if (t > 0) p.add('Requisition', -Math.floor(t * 0.2)) } },
  kickback: { id: 'kickback', name: 'Kickback', text: "Everything in the shop costs 1к more.", power: 1 },
  combofee: { id: 'combofee', name: 'Fine for Idleness', text: "Each time a combo ends, you pay 1к.", power: 1, payday: p => { if (p.comboBreaks) p.add(`Idleness fines ×${p.comboBreaks}`, -p.comboBreaks) } },
  egal: { id: 'egal', name: 'Egalitarian Pay', text: "Every clear scores like a Double: big clears lose their edge.", power: 3, mods: r => { r.egal = true } },
  smalltax: { id: 'smalltax', name: 'Tax on Small Plots', text: "Clearing 1 or 2 rows at once scores nothing.", power: 3, mods: r => { r.taxSmall = true } },
  zealcut: { id: 'zealcut', name: 'Low Morale', text: "−3 Zeal on every clear.", power: 2, score: (s, me) => addMult(s, me, 'Low Morale', -3, true) },
  goslow: { id: 'goslow', name: 'Go-Slow', text: "Every clear's Zeal is cut by a quarter.", power: 2, score: (s, me) => mulMult(s, me, 'Go-Slow', 0.75, true) },
  tithe: { id: 'tithe', name: 'Party Dues', text: "Every clear's Zeal is cut by 10%.", power: 1, score: (s, me) => mulMult(s, me, 'Party Dues', 0.9, true) },
  jealous: { id: 'jealous', name: 'Jealousy', text: "−1 Zeal for every other comrade you have.", power: 1, score: (s, me) => { if (s.brigadeSize > 1) addMult(s, me, 'Jealousy', -(s.brigadeSize - 1), true) } },
  nospin: { id: 'nospin', name: 'Ban on Acrobatics', text: "T-Spins count as ordinary clears.", power: 1, mods: r => { r.tspin = false } },
  blackout: { id: 'blackout', name: 'Power Cut', text: "The board goes dark for a second after every clear.", power: 2, mods: r => { r.blackout = true } },
  revision: { id: 'revision', name: 'Plan Revision', text: "Loses all its growth if you beat a quota by less than 10%.", power: 1 },
  melt: { id: 'melt', name: 'Thaw', text: "Every 1-row clear melts 12 of its Bricks away.", power: 1 },
  strike: { id: 'strike', name: 'Work to Rule', text: "Does nothing on every 4th clear.", power: 1 },
  expensive: { id: 'expensive', name: 'Expensive Tastes', text: "−2к at every payday.", power: 1, payday: p => p.add('Expensive Tastes', -2) },
  paranoid: { id: 'paranoid', name: 'Paranoia', text: "You only see the very next piece.", power: 2, mods: r => { r.preview = Math.min(r.preview, 1) } },
  nohold: { id: 'nohold', name: 'No Hoarding', text: "You can't hold pieces.", power: 2, mods: r => { r.hold = false } },
  lazy: { id: 'lazy', name: 'Slack Foreman', text: "Pieces fall a bit faster and lock sooner.", power: 2, mods: r => { r.gravity += 1; r.lockDelay -= 150 } },
  sabotage: { id: 'sabotage', name: 'Sabotage', text: "Every 12 pieces, a junk row pushes up from the bottom.", power: 2, mods: r => { r.risingEvery = r.risingEvery ? Math.min(r.risingEvery, 12) : 12 } },
  clumsy: { id: 'clumsy', name: 'Butterfingers', text: "1 turn in 10 fails.", power: 1, mods: r => { r.rotFail = Math.max(r.rotFail, 0.1) } },
  ambition: { id: 'ambition', name: 'Ambitious Targets', text: "Every quota target is 15% higher.", power: 2, mods: r => { r.target = Math.round(r.target * 1.15) } },
  nohard: { id: 'nohard', name: 'Careful Handling', text: "No hard drop: pieces must fall on their own or be sped down.", power: 3, mods: r => { r.noHard = true } },
}

const C = (d: ComradeDef) => d
export const COMRADES: ComradeDef[] = [
  // ------------------------------------------------ Apprentices (4к)
  C({ id: 'stakhanovite', name: 'The Stakhanovite', rank: 'C', cat: 'Zeal', role: 'hammer', outfit: 'miner', bane: 'hangover', boon: '+4 Zeal on every clear.', score: (s, me) => addMult(s, me, 'Stakhanovite', 4) }),
  C({ id: 'shockworker', name: 'The Shock Worker', rank: 'C', cat: 'Combo', role: 'hammer', outfit: 'shock', bane: 'combofee', boon: '+3 Zeal for each link in the current combo.', score: (s, me) => { if (s.chain > 1) addMult(s, me, 'Shock Worker', 3 * (s.chain - 1)) } }),
  C({ id: 'redguard', name: 'The Red Guard', rank: 'C', cat: 'Colour', role: 'flag', outfit: 'redguard', bane: 'redsurplus', boon: '+1 Zeal for each red cell still on the board when you clear.', score: (s, me) => { const n = s.board.flat().filter(c => c && (c.paint === 'red' || (!c.paint && c.s === 'Z'))).length; if (n) addMult(s, me, 'Red Guard', n) } }),
  C({ id: 'miner', name: 'The Miner', rank: 'C', cat: 'Board', role: 'hammer', outfit: 'miner', bane: 'housing', boon: '+1 Zeal for every empty row above your stack. Keep it low.', score: (s, me) => { if (s.emptyAbove > 0) addMult(s, me, 'Miner', s.emptyAbove) } }),
  C({ id: 'bricklayer', name: 'The Bricklayer', rank: 'C', cat: 'Bricks', role: 'brick', outfit: 'worker', bane: 'clumsy', boon: 'Cleared cells give 2 Bricks instead of 1.', score: (s, me) => addChips(s, me, 'Bricklayer', s.cleared.length) }),
  C({ id: 'piledriver', name: 'The Pile Driver', rank: 'C', cat: 'Speed', role: 'hammer', outfit: 'hardhat', bane: 'discipline', boon: '+2 Bricks for every row you hard-dropped since the last clear.', score: (s, me) => { if (s.hardDropRows) addChips(s, me, 'Pile Driver', 2 * s.hardDropRows) } }),
  C({ id: 'lumberjack', name: 'The Lumberjack', rank: 'C', cat: 'Supply', role: 'hammer', outfit: 'lumberjack', bane: 'surplus', boon: 'I pieces appear more often (+4 weight), and clears made with an I get +20 Bricks.', mods: r => w(r, 'I', v => v + 4), score: (s, me) => { if (s.shape === 'I') addChips(s, me, 'Lumberjack', 20) } }),
  C({ id: 'tractor', name: 'The Tractor Driver', rank: 'C', cat: 'Kopeki', role: 'coin', outfit: 'farmer', bane: 'fuel', boon: '+2к at payday for each Tetris this shift.', payday: p => { if (p.tetrises) p.add('Tractor Driver', 2 * p.tetrises) } }),
  C({ id: 'pawnbroker', name: 'The Pawnbroker', rank: 'C', cat: 'Kopeki', role: 'coin', outfit: 'pawn', bane: 'shortshift', boon: '+4к at every payday.', payday: p => p.add('Pawnbroker', 4) }),
  C({ id: 'forecaster', name: 'The Forecaster', rank: 'C', cat: 'Safety', role: 'binoc', outfit: 'labcoat', bane: 'blackout', boon: '+2 preview slots.', mods: r => { r.preview += 2 } }),
  C({ id: 'pensioner', name: 'The Pensioner', rank: 'C', cat: 'Safety', role: 'none', outfit: 'pensioner', bane: 'goslow', boon: 'Gravity −2 levels.', mods: r => { r.gravity -= 2 } }),
  C({ id: 'welder', name: 'The Welder', rank: 'C', cat: 'Shape', role: 'torch', outfit: 'welder', bane: 'clumsy', boon: '+3 Zeal for each T cell cleared.', score: (s, me) => { const n = cellsOf(s, 'T'); if (n) addMult(s, me, 'Welder', 3 * n) } }),
  C({ id: 'pipefitter', name: 'The Pipe Fitter', rank: 'C', cat: 'Shape', role: 'hammer', outfit: 'worker', bane: 'surplus', boon: 'Clears completed by an I piece get ×2 Zeal.', score: (s, me) => { if (s.shape === 'I') mulMult(s, me, 'Pipe Fitter', 2) } }),
  C({ id: 'mason', name: 'The Stonemason', rank: 'C', cat: 'Shape', role: 'brick', outfit: 'mason', bane: 'tithe', boon: '+5 Bricks for each O cell cleared.', score: (s, me) => { const n = cellsOf(s, 'O'); if (n) addChips(s, me, 'Stonemason', 5 * n) } }),
  C({ id: 'scavenger', name: 'The Scavenger', rank: 'C', cat: 'Garbage', role: 'box', outfit: 'pedlar', bane: 'rubble', boon: 'Garbage cells give +8 Bricks each when cleared.', score: (s, me) => { if (s.garbageCleared) addChips(s, me, 'Scavenger', 8 * s.garbageCleared) } }),
  C({ id: 'stoker', name: 'The Stoker', rank: 'C', cat: 'Burns', role: 'shovel', outfit: 'shock', bane: 'fuel', boon: '+4 Zeal for every Burn used this shift.', score: (s, me) => { if (s.burnsUsed) addMult(s, me, 'Stoker', 4 * s.burnsUsed) } }),
  C({ id: 'sprinter', name: 'The Sprinter', rank: 'C', cat: 'Speed', role: 'flag', outfit: 'athlete', bane: 'lazy', boon: '×1.5 Zeal if this clear came within 3 seconds of the last one.', score: (s, me) => { if (s.sinceLast <= 3000) mulMult(s, me, 'Sprinter', 1.5) } }),
  C({ id: 'rooster', name: 'The Early Riser', rank: 'C', cat: 'Speed', role: 'flag', outfit: 'farmer', bane: 'shortshift', boon: '×2 Zeal in the first 20 seconds of a shift.', score: (s, me) => { if (s.elapsed <= 20000) mulMult(s, me, 'Early Riser', 2) } }),
  C({ id: 'queuekeeper', name: 'The Queue Keeper', rank: 'C', cat: 'Patience', role: 'stamp', outfit: 'clerk', bane: 'hangover', boon: 'Saves +2 Zeal for every piece locked without a clear, and spends it all on the next clear.',
    onLock: (l, _me, m) => { if (!l.cleared) m.saved = (m.saved ?? 0) + 2 },
    score: (s, me) => { const m = s.mem(me.uid); if (m.saved) { addMult(s, me, 'Queue Keeper', m.saved); m.saved = 0 } } }),
  // ------------------------------------------------ Foremen (6к)
  C({ id: 'ghostwriter', name: 'The Ghostwriter', rank: 'U', cat: 'Growth', role: 'stamp', outfit: 'writer', bane: 'redacted', boon: '+1 Zeal for every clear made this shift (counts up as you go).', score: (s, me) => addMult(s, me, 'Ghostwriter', s.clearsThisShift) }),
  C({ id: 'believer', name: 'The True Believer', rank: 'U', cat: 'Zeal', role: 'flag', outfit: 'pioneer', bane: 'needtoknow', boon: '×2 Zeal.', score: (s, me) => mulMult(s, me, 'True Believer', 2) }),
  C({ id: 'steeplejack', name: 'The Steeplejack', rank: 'U', cat: 'Speed', role: 'hammer', outfit: 'hardhat', bane: 'accelerated', boon: '×(1 + gravity ÷ 4) Zeal: the faster it falls, the more it pays.', score: (s, me) => mulMult(s, me, 'Steeplejack', 1 + s.gravity / 4) }),
  C({ id: 'nightshift', name: 'The Night Shift', rank: 'U', cat: 'Speed', role: 'torch', outfit: 'miner', bane: 'overtime', boon: '×2 Zeal in the last 20 seconds of a shift.', score: (s, me) => { if (s.secLeft <= LATE_SEC) mulMult(s, me, 'Night Shift', 2) } }),
  C({ id: 'radio', name: 'The Radio Listener', rank: 'U', cat: 'Variety', role: 'none', outfit: 'radio', bane: 'disinfo', boon: '+3 Zeal for each different kind of clear made this shift.', score: (s, me) => addMult(s, me, 'Radio Listener', 3 * s.typesThisShift) }),
  C({ id: 'architect', name: 'The Architect', rank: 'U', cat: 'Bricks', role: 'stamp', outfit: 'suit', bane: 'rubble', boon: '+4 Bricks for every occupied row when you clear.', score: (s, me) => { const n = s.board.filter(r => r.some(Boolean)).length; if (n) addChips(s, me, 'Architect', 4 * n) } }),
  C({ id: 'electrician', name: 'The Electrician', rank: 'U', cat: 'Bricks', role: 'torch', outfit: 'hardhat', bane: 'blackout', boon: '+3 Bricks per cleared cell.', score: (s, me) => addChips(s, me, 'Electrician', 3 * s.cleared.length) }),
  C({ id: 'egalitarian', name: 'The Egalitarian', rank: 'U', cat: 'Bricks', role: 'brick', outfit: 'worker', bane: 'egal', boon: '+60 Bricks on every clear.', score: (s, me) => addChips(s, me, 'Egalitarian', 60) }),
  C({ id: 'snowplough', name: 'The Snowplough Driver', rank: 'U', cat: 'Growth', role: 'shovel', outfit: 'snow', bane: 'melt', boon: 'Gains +6 Bricks for good with every Tetris.', score: (s, me) => { if (me.state.bonus) addChips(s, me, 'Snowplough', me.state.bonus) }, onClear: (c, me) => { if (c === 'tetris') me.state.bonus = (me.state.bonus ?? 0) + 6; else if (c === 'single') me.state.bonus = Math.max(0, (me.state.bonus ?? 0) - 12) } }),
  C({ id: 'hoarder', name: 'The Hoarder', rank: 'U', cat: 'Kopeki', role: 'coin', outfit: 'pawn', bane: 'kickback', boon: '+1 Zeal for every 4к you hold.', score: (s, me) => { const n = Math.floor(s.money / 4); if (n > 0) addMult(s, me, 'Hoarder', n) } }),
  C({ id: 'banker', name: 'The Reformed Banker', rank: 'U', cat: 'Kopeki', role: 'coin', outfit: 'banker', bane: 'westwind', boon: 'Pays interest again at payday: another 1к per 5к you hold (max 5к).' }),
  C({ id: 'ballerina', name: 'The Ballerina', rank: 'U', cat: 'Safety', role: 'none', outfit: 'ballerina', bane: 'nospin', boon: 'Pieces never lock while you keep rotating them.', mods: r => { r.infiniteSpin = true } }),
  C({ id: 'clerk', name: 'The Clerk', rank: 'U', cat: 'Safety', role: 'stamp', outfit: 'clerk', bane: 'delay', boon: '+500 ms before a piece locks and +1 preview slot.', mods: r => { r.lockDelay += 500; r.preview += 1 } }),
  C({ id: 'railwayman', name: 'The Railwayman', rank: 'U', cat: 'Board', role: 'shovel', outfit: 'conductor', bane: 'wagons', boon: 'The board is 8 columns wide: lines fill much faster.', mods: r => { r.cols = 8 } }),
  C({ id: 'toolsmith', name: 'The Toolsmith', rank: 'U', cat: 'Tools', role: 'hammer', outfit: 'smith', bane: 'requisition', boon: 'Hands you a random Tool at the start of every shift.' }),
  C({ id: 'loudspeaker', name: 'The Loudspeaker', rank: 'U', cat: 'Order', role: 'flag', outfit: 'radio', bane: 'jealous', boon: 'The comrade to the right works twice on every clear.' }),
  C({ id: 'agitator', name: 'The Agitator', rank: 'U', cat: 'Brigade', role: 'flag', outfit: 'redguard', bane: 'tithe', boon: '+3 Zeal for every other comrade in the brigade.', score: (s, me) => { if (s.brigadeSize > 1) addMult(s, me, 'Agitator', 3 * (s.brigadeSize - 1)) } }),
  C({ id: 'archivist', name: 'The Archivist', rank: 'U', cat: 'Hold', role: 'box', outfit: 'clerk', bane: 'paranoid', boon: '+12 Zeal when the clearing piece came out of Hold. Needs the Hold Permit.', score: (s, me) => { if (s.fromHold) addMult(s, me, 'Archivist', 12) } }),
  C({ id: 'painter', name: 'The Sign Painter', rank: 'U', cat: 'Colour', role: 'brick', outfit: 'painter', bane: 'crooked', boon: 'Mono Lines get ×3 Zeal.', score: (s, me) => { if (s.clear === 'mono' || s.clear === 'monotetris') mulMult(s, me, 'Sign Painter', 3) } }),
  C({ id: 'critic', name: 'The Art Critic', rank: 'U', cat: 'Colour', role: 'binoc', outfit: 'suit', bane: 'nospin', boon: '+2 Zeal for each different colour in the cleared rows.', score: (s, me) => { if (s.colours) addMult(s, me, 'Art Critic', 2 * s.colours) } }),
  C({ id: 'propagandist', name: 'The Propagandist', rank: 'U', cat: 'Posters', role: 'flag', outfit: 'writer', bane: 'kickback', boon: '+3 Zeal for every Poster you have hung this run.', score: (s, me) => { if (s.posters) addMult(s, me, 'Propagandist', 3 * s.posters) } }),
  C({ id: 'veteran', name: 'The Veteran', rank: 'U', cat: 'Growth', role: 'none', outfit: 'veteran', bane: 'discipline', boon: '+2 Zeal for every quota met this run.', score: (s, me) => { if (s.quotasMet) addMult(s, me, 'Veteran', 2 * s.quotasMet) } }),
  C({ id: 'craneop', name: 'The Crane Operator', rank: 'U', cat: 'Risk', role: 'binoc', outfit: 'hardhat', bane: 'housing', boon: '×(1 + stack height ÷ 8) Zeal: the taller the stack you leave, the more it pays.', score: (s, me) => { if (s.stackRows) mulMult(s, me, 'Crane Operator', 1 + s.stackRows / 8) } }),
  C({ id: 'accountant', name: 'The Accountant', rank: 'U', cat: 'Kopeki', role: 'coin', outfit: 'clerk', bane: 'requisition', boon: 'Doubles your overproduction pay (up to 12к).' }),
  // ------------------------------------------------ Commissars (8к)
  C({ id: 'driller', name: 'The Driller', rank: 'R', cat: 'Tetris', role: 'hammer', outfit: 'hardhat', bane: 'smalltax', boon: '×3 Zeal on Tetrises and Pentrises.', score: (s, me) => { if (s.clear === 'tetris' || s.clear === 'pentris' || s.clear === 'monotetris') mulMult(s, me, 'Driller', 3) } }),
  C({ id: 'trucker', name: 'The Trucker', rank: 'R', cat: 'Zeal', role: 'box', outfit: 'trucker', bane: 'steppe', boon: '×2 Zeal on every clear.', score: (s, me) => mulMult(s, me, 'Trucker', 2) }),
  C({ id: 'chair', name: 'The Committee Chair', rank: 'R', cat: 'Brigade', role: 'stamp', outfit: 'chair', bane: 'committee', boon: '×0.5 Zeal for every comrade in the brigade, herself included (×2.5 with five).', score: (s, me) => mulMult(s, me, 'Committee Chair', Math.max(1, 0.5 * s.brigadeSize)) }),
  C({ id: 'acrobat', name: 'The Acrobat', rank: 'R', cat: 'T-Spin', role: 'none', outfit: 'acrobat', bane: 'hangover', boon: 'T-Spins get ×3 Zeal.', score: (s, me) => { if (s.clear.startsWith('tspin')) mulMult(s, me, 'Acrobat', 3) } }),
  C({ id: 'purist', name: 'The Purist', rank: 'R', cat: 'Supply', role: 'box', outfit: 'labcoat', bane: 'delay', boon: 'S and Z are taken out of the Supply Plan.', mods: r => { r.weights.S = 0; r.weights.Z = 0 } }),
  C({ id: 'pentathlete', name: 'The Pentathlete', rank: 'R', cat: 'Supply', role: 'flag', outfit: 'athlete', bane: 'crooked', boon: 'Unlocks Pentris. Clears with pentomino cells get ×2 Zeal.', score: (s, me) => { if (s.pentaHit) mulMult(s, me, 'Pentathlete', 2) } }),
  C({ id: 'kolkhoz', name: 'The Kolkhoz Farmer', rank: 'R', cat: 'Supply', role: 'shovel', outfit: 'farmer', bane: 'zealcut', boon: 'Only I, O, J and L pieces. Mono Lines become easy.', mods: r => { r.weights.S = 0; r.weights.Z = 0; r.weights.T = 0 } }),
  C({ id: 'planner', name: 'The Planner', rank: 'R', cat: 'Growth', role: 'binoc', outfit: 'suit', bane: 'revision', boon: 'Gains ×0.25 Zeal for good every time you overproduce by 50% or more.', score: (s, me) => { const k = me.state.k ?? 0; if (k) mulMult(s, me, 'Planner', 1 + 0.25 * k) }, quotaEnd: (q, me) => { if (!q.passed) return; if (q.over >= 1.5) me.state.k = (me.state.k ?? 0) + 1; else if (q.over < 1.1) me.state.k = 0 } }),
  C({ id: 'brigadier', name: 'The Shock Brigadier', rank: 'R', cat: 'Growth', role: 'hammer', outfit: 'shock', bane: 'nohold', boon: 'Gains ×0.2 Zeal for good with every Tetris.', score: (s, me) => { const k = me.state.t ?? 0; if (k) mulMult(s, me, 'Shock Brigadier', 1 + 0.2 * k) }, onClear: (c, me) => { if (c === 'tetris' || c === 'monotetris' || c === 'pentris') me.state.t = (me.state.t ?? 0) + 1 } }),
  C({ id: 'speculator', name: 'The Ex-Speculator', rank: 'R', cat: 'Kopeki', role: 'coin', outfit: 'banker', bane: 'expensive', boon: '×(1 + kopeki ÷ 25) Zeal: savings become Zeal.', score: (s, me) => { if (s.money > 0) mulMult(s, me, 'Ex-Speculator', 1 + s.money / 25) } }),
  C({ id: 'demolition', name: 'The Demolition Expert', rank: 'R', cat: 'Board', role: 'torch', outfit: 'hardhat', bane: 'sabotage', boon: 'Every Tetris also blasts away the top 2 rows of your stack.', mods: r => { r.demolish = true } }),
  C({ id: 'cellist', name: 'The Concert Cellist', rank: 'R', cat: 'Back-to-back', role: 'none', outfit: 'suit', bane: 'delay', boon: 'Back-to-back hard clears give ×3 instead of ×1.5.', mods: r => { r.b2b = 3 } }),
  // ------------------------------------------------ Heroes (20к)
  C({ id: 'engineer', name: 'The Engineer', rank: 'L', cat: 'Pace', role: 'hammer', outfit: 'labcoat', bane: 'paranoid', boon: '×(1 + 0.25 per level of Pace in your brigade) Zeal: speed becomes Zeal.', score: (s, me) => { if (s.pace) mulMult(s, me, 'Engineer', 1 + 0.25 * s.pace) } }),
  C({ id: 'borderguard', name: 'The Border Guard', rank: 'L', cat: 'Safety', role: 'none', outfit: 'soldier', bane: 'nohold', boon: '+1 Amnesty at the start of every Plan.' }),
  C({ id: 'cosmonaut', name: 'The Cosmonaut', rank: 'L', cat: 'Launches', role: 'flag', outfit: 'cosmonaut', bane: 'paranoid', boon: 'Launches level their clear twice.' }),
  C({ id: 'peddler', name: 'The Peddler', rank: 'L', cat: 'Kopeki', role: 'none', outfit: 'pedlar', bane: 'expensive', boon: 'The first thing you buy in every Commissary visit is free.' }),
  C({ id: 'babushka', name: 'The Babushka', rank: 'L', cat: 'Order', role: 'none', outfit: 'babushka', bane: 'jealous', boon: 'Copies the boon of the comrade to her right, without their bane.' }),
  C({ id: 'strongman', name: 'The Strongman', rank: 'L', cat: 'Zeal', role: 'hammer', outfit: 'strongman', bane: 'ambition', boon: 'Doubles every +Zeal your comrades give.' }),
]
export const COMRADE_BY: Record<string, ComradeDef> = Object.fromEntries(COMRADES.map(c => [c.id, c]))

export function paceOf(inst: ComradeInst): number {
  const d = COMRADE_BY[inst.id]
  const bp = d.bane && !inst.baneCleared ? BANES[d.bane].power : 0
  return Math.min(3, Math.max(0, RANK_POWER[d.rank] - bp))
}
export const hasBane = (inst: ComradeInst) => !!COMRADE_BY[inst.id]?.bane && !inst.baneCleared

// ---------------------------------------------------------------- posters, secrets, tools, vouchers
export type PosterEffect =
  | { kind: 'upgrade'; up: Upgrade; n: number }
  | { kind: 'paint'; paint: Paint; n: number }
  | { kind: 'weight'; delta: number; n: number }
  | { kind: 'launches'; n: number }
  | { kind: 'money-double' }
  | { kind: 'collectivise' }
  | { kind: 'recruit' }
  | { kind: 'again' }
export interface PosterDef { id: string; num: string; name: string; text: string; effect: PosterEffect }
export const POSTERS: PosterDef[] = [
  { id: 'again', num: '0', name: 'Again, Comrade!', text: 'Repeats the last Poster or Launch you used this run.', effect: { kind: 'again' } },
  { id: 'lottery', num: 'I', name: 'Lottery of Labour', text: 'Up to 2 shapes become Lucky: each cleared cell has 1 in 5 for +20 Zeal, 1 in 15 for 20к.', effect: { kind: 'upgrade', up: 'lucky', n: 2 } },
  { id: 'stars', num: 'II', name: 'To the Stars!', text: 'Two random Launches lift off at once.', effect: { kind: 'launches', n: 2 } },
  { id: 'numbers', num: 'III', name: 'Strength in Numbers', text: 'Up to 2 shapes become Zealous: +1 Zeal per cell cleared.', effect: { kind: 'upgrade', up: 'zealous', n: 2 } },
  { id: 'bricks', num: 'V', name: 'More Bricks!', text: 'Up to 2 shapes become Reinforced: +6 Bricks per cell cleared.', effect: { kind: 'upgrade', up: 'reinforced', n: 2 } },
  { id: 'unity', num: 'VI', name: 'Unity of Colours', text: '1 shape becomes Wild: it counts as any colour for Mono and Rainbow.', effect: { kind: 'upgrade', up: 'wild', n: 1 } },
  { id: 'forged', num: 'VII', name: 'Forged in Steel', text: '1 shape becomes Steel: ×1.1 Zeal per steel cell still on the board at each clear.', effect: { kind: 'upgrade', up: 'steel', n: 1 } },
  { id: 'glory', num: 'VIII', name: 'Fragile Glory', text: '1 shape becomes Glass: ×1.25 Zeal per cell cleared, 1 in 4 per clear that it shatters.', effect: { kind: 'upgrade', up: 'glass', n: 1 } },
  { id: 'saving', num: 'IX', name: 'Saving Is Patriotic', text: 'Doubles your kopeki (max +20к).', effect: { kind: 'money-double' } },
  { id: 'quota', num: 'XI', name: 'Overfulfil the Plan', text: 'Up to 2 shapes gain 3 weight each.', effect: { kind: 'weight', delta: 3, n: 2 } },
  { id: 'scrap', num: 'XII', name: 'Scrap Metal Drive', text: 'Up to 2 shapes lose 2 weight each. Down to zero means gone.', effect: { kind: 'weight', delta: -2, n: 2 } },
  { id: 'collectivise', num: 'XIV', name: 'Collectivise', text: 'Gives the total severance value of your brigade (max 50к).', effect: { kind: 'collectivise' } },
  { id: 'reserve', num: 'XV', name: 'Gold Reserve', text: '1 shape becomes Gold: 1к per cell cleared.', effect: { kind: 'upgrade', up: 'gold', n: 1 } },
  { id: 'heavy', num: 'XVI', name: 'Heavy Industry', text: '1 shape becomes Lead: +10 Bricks per cell, falls twice as fast.', effect: { kind: 'upgrade', up: 'lead', n: 1 } },
  { id: 'wheat', num: 'XVII', name: 'Golden Wheat', text: 'Paints up to 2 shapes Ochre. Same-colour cells count as one colour, so a full row of them is a Mono Line (35 × 4, much more than a Single).', effect: { kind: 'paint', paint: 'ochre', n: 2 } },
  { id: 'sky', num: 'XVIII', name: 'Blue Sky', text: 'Paints up to 2 shapes Blue. Same-colour cells count as one colour, so a full row of them is a Mono Line (35 × 4, much more than a Single).', effect: { kind: 'paint', paint: 'blue', n: 2 } },
  { id: 'dawn', num: 'XIX', name: 'Red Dawn', text: 'Paints up to 2 shapes Red. Same-colour cells count as one colour, so a full row of them is a Mono Line (35 × 4, much more than a Single).', effect: { kind: 'paint', paint: 'red', n: 2 } },
  { id: 'recruit', num: 'XX', name: 'Recruitment Drive', text: 'Hires a random comrade (needs a free brigade slot).', effect: { kind: 'recruit' } },
  { id: 'earth', num: 'XXI', name: 'Black Earth', text: 'Paints up to 2 shapes Black. Same-colour cells count as one colour, so a full row of them is a Mono Line (35 × 4, much more than a Single).', effect: { kind: 'paint', paint: 'black', n: 2 } },
]
export const POSTER_BY: Record<string, PosterDef> = Object.fromEntries(POSTERS.map(p => [p.id, p]))
export const UPGRADE_TEXT: Record<Upgrade, string> = {
  reinforced: 'Reinforced', zealous: 'Zealous', lucky: 'Lucky', glass: 'Glass', steel: 'Steel', gold: 'Gold', lead: 'Lead', wild: 'Wild',
}

export interface SecretDef { id: string; name: string; text: string; needsComrade?: boolean }
export const SECRETS: SecretDef[] = [
  { id: 'leap', name: 'Five-Year Leap', text: 'Levels up every clear type by 1.' },
  { id: 'rehab', name: 'Rehabilitation', text: 'Clears the bane from one comrade of your choice.', needsComrade: true },
  { id: 'tunguska', name: 'Tunguska', text: 'Two random shapes lose 3 weight. Gain 15к.' },
]
export const SECRET_BY: Record<string, SecretDef> = Object.fromEntries(SECRETS.map(s => [s.id, s]))

export interface ToolDef { id: ToolId; name: string; text: string; price: number }
export const TOOLS: ToolDef[] = [
  { id: 'dynamite', name: 'Dynamite', text: 'The falling piece becomes a bomb that blasts a 3×3 hole where it lands.', price: 3 },
  { id: 'sickle', name: 'Sickle', text: 'Harvests the bottom row at once. It produces nothing.', price: 3 },
  { id: 'crane', name: 'Crane', text: 'Swaps the falling piece for an I piece.', price: 2 },
  { id: 'hammer', name: 'Hammer', text: 'Smashes the top cell of every column under the falling piece.', price: 2 },
  { id: 'wrecking', name: 'Wrecking Ball', text: 'Destroys the top 2 rows of your stack.', price: 4 },
  { id: 'timecard', name: 'Time Card', text: '+15 seconds on this shift’s clock.', price: 3 },
  { id: 'ration', name: 'Ration Box', text: '+1 Burn this quota.', price: 2 },
  { id: 'redflag', name: 'Red Flag', text: 'The next clear gets ×2 Zeal.', price: 3 },
]
export const TOOL_BY = Object.fromEntries(TOOLS.map(t => [t.id, t])) as Record<ToolId, ToolDef>

export interface VoucherDef { id: string; name: string; text: string }
export const VOUCHERS: VoucherDef[] = [
  { id: 'hold', name: 'Hold Permit', text: 'Unlocks Hold (C): put the falling piece aside and bring it back later.' },
  { id: 'overtime', name: 'Overtime Permit', text: 'Every shift lasts 15 seconds longer.' },
  { id: 'spare', name: 'Spare Hands', text: '+1 Burn per quota.' },
  { id: 'brigade', name: 'Bigger Brigade', text: '+1 brigade slot.' },
  { id: 'telescope', name: 'Telescope', text: '+1 preview slot.' },
  { id: 'clearance', name: 'Clearance', text: 'Commissary prices −25%.' },
  { id: 'calm', name: 'Calm Mind', text: 'Gravity −1 for the rest of the run.' },
  { id: 'savings', name: 'Savings Book', text: 'Interest cap raised to 10к.' },
  { id: 'petition', name: 'Amnesty Petition', text: '+1 Amnesty now.' },
]
export const VOUCHER_BY: Record<string, VoucherDef> = Object.fromEntries(VOUCHERS.map(v => [v.id, v]))

export interface TicketDef { id: string; name: string; text: string }
export const TICKETS: TicketDef[] = [
  { id: 'investment', name: 'Investment', text: '+10к right away.' },
  { id: 'double', name: 'Double Ticket', text: 'Your next payday is doubled.' },
  { id: 'tool', name: 'Tool Ticket', text: 'A free random Tool.' },
  { id: 'calm', name: 'Calm Shift', text: 'The next Inspector runs at gravity −2.' },
]
export const TICKET_BY: Record<string, TicketDef> = Object.fromEntries(TICKETS.map(t => [t.id, t]))

// ---------------------------------------------------------------- inspectors
export interface InspectorDef { id: string; name: string; text: string; from: number; finale?: boolean; mods: (r: Rules) => void }
export const INSPECTORS: InspectorDef[] = [
  { id: 'frost', name: 'The Frost', text: 'Hold is disabled.', from: 1, mods: r => { r.hold = false } },
  { id: 'fog', name: 'The Fog', text: 'Need to Know: the preview is censored.', from: 1, mods: r => { r.previewHidden = true } },
  { id: 'anchor', name: 'The Anchor', text: 'Start with 4 more rows of garbage.', from: 1, mods: r => { r.startGarbage += 4 } },
  { id: 'drought', name: 'The Drought', text: 'No Burns this quota.', from: 1, mods: r => { r.burns = 0 } },
  { id: 'censor', name: 'The Censor', text: 'One shape turns invisible after it locks.', from: 2, mods: r => { r.censorShape = BASE[Math.floor(Math.random() * 7)] } },
  { id: 'gale', name: 'The Gale', text: 'Gravity is doubled.', from: 2, mods: r => { r.gravityMul *= 2 } },
  { id: 'bureaucrat', name: 'The Bureaucrat', text: 'Every 5th piece is a random pentomino.', from: 2, mods: r => { r.bureaucratEvery = 5 } },
  { id: 'collector', name: 'The Collector', text: 'Upgraded shapes lose their upgrades this quota.', from: 2, mods: r => { r.collector = true } },
  { id: 'taxman', name: 'The Tax Man', text: 'Singles and Doubles produce nothing.', from: 3, mods: r => { r.taxSmall = true } },
  { id: 'mirror', name: 'The Mirror', text: 'Capitalist Disinformation: pieces spawn mirrored and the preview lies.', from: 3, mods: r => { r.mirror = true; r.previewLie = Math.max(r.previewLie, 0.3) } },
  { id: 'monolith', name: 'The Monolith', text: 'Every piece is grey: no Mono or Rainbow lines. Gravity +3.', from: 8, finale: true, mods: r => { r.monolith = true; r.gravity += 3 } },
  { id: 'avalanche', name: 'The Avalanche', text: 'A garbage row rises every 6 pieces, and garbage cells give 0 Bricks.', from: 8, finale: true, mods: r => { r.risingEvery = 6; r.garbageZero = true } },
]
export const INSPECTOR_BY: Record<string, InspectorDef> = Object.fromEntries(INSPECTORS.map(i => [i.id, i]))

// ---------------------------------------------------------------- ministries & pacing
/** starter: kept for old saves; the first comrade is now chosen by the player (STARTER_POOL) */
export interface MinistryDef { id: string; name: string; text: string; starter?: string }
export const MINISTRIES: MinistryDef[] = [
  { id: 'construction', name: 'Ministry of Construction', text: 'No twist: the plain game. The recommended first run.' },
  { id: 'fuel', name: 'Ministry of Fuel', text: 'One extra Burn every shift (throw away a piece you don’t want).' },
  { id: 'labour', name: 'Ministry of Labour', text: 'Every shift lasts 15 seconds longer.' },
]

/** One-line answers to "what is this card?", shown on every card and in the Handbook */
export const KIND_INFO: Record<string, { name: string; short: string; long: string }> = {
  comrade: { name: 'Comrade', short: 'Hired. Works on every clear, left to right.', long: 'Comrades are the engine of a run. Up to five work in your brigade and trigger on every clear, from left to right. Each one brings a boon, and most bring a bane too. Whatever the bane does not pay for, they charge in Pace: extra gravity while they work.' },
  poster: { name: 'Poster', short: 'Used once. Changes a shape for the rest of the run.', long: 'Posters are single-use propaganda. You aim them at shapes: upgrade them (Gold, Glass, Steel…), repaint them so Mono lines come easier, or change how often they appear in the Supply Plan.' },
  launch: { name: 'Launch', short: 'Used once. Levels up one clear type for good.', long: 'Launches are the space programme. Each one permanently levels up a clear type, adding to its base Bricks and Zeal. Pick the clear you make most often and keep launching.' },
  tool: { name: 'Tool', short: 'Kept on the toolbelt. Use it mid-shift with 1, 2, 3.', long: 'Tools are emergency fixes you carry on your toolbelt (3 slots) and use during a shift: blow a hole with Dynamite, harvest the bottom row with the Sickle, swap the piece for an I with the Crane. Tetrises, T-Spin Triples and perfect clears drop free Tools at payday.' },
  secret: { name: 'State Secret', short: 'Rare and powerful, always at a price.', long: 'State Secrets break the rules: level every clear at once, clear a comrade\u2019s bane, or blow up part of the Supply Plan for cash.' },
  voucher: { name: 'Voucher', short: 'Permanent upgrade for the whole run.', long: 'Vouchers are permanent run upgrades, one on offer per Commissary visit: longer shifts, more Burns, a bigger brigade, cheaper prices, slower gravity.' },
}

export const QUOTA_NAMES = ['Small Quota', 'Big Quota', 'Inspector'] as const
const BASE_QUOTA = [600, 1800, 4800, 12000, 28000, 60000, 120000, 220000]
export function quotaTarget(plan: number, q: number): number {
  const b = plan <= 8 ? BASE_QUOTA[plan - 1] : Math.round(220000 * Math.pow(1.7, plan - 8))
  return Math.round(b * [1, 1.5, 2][q])
}
/** Shift length in seconds: Small and Big quotas get 90, the Inspector 105 */
export const shiftSeconds = (q: number) => [90, 90, 105][q] ?? 90
/** Overproduction pay at the whistle: 1к for every full 25% over the target, up to 6к */
export const overPay = (score: number, target: number) => (target > 0 ? Math.max(0, Math.min(6, Math.floor((score / target - 1) / 0.25))) : 0)
export const baseGravity = (plan: number) => (plan <= 8 ? [2, 3, 3, 4, 5, 6, 7, 8][plan - 1] : 8 + (plan - 8))
/** Tetris guideline drop interval in ms per row, from level 1 (1 s) up to 20 (instant) */
export const gravityMs = (level: number) => {
  const l = Math.max(1, Math.min(20, level))
  return Math.max(16, 1000 * Math.pow(0.8 - (l - 1) * 0.007, l - 1))
}

export const totalPaceLabel = (brigade: ComradeInst[]) => {
  const p = brigade.reduce((a, c) => a + paceOf(c), 0)
  return p ? `Pace +${p} gravity` : 'no extra Pace'
}

// ---------------------------------------------------------------- build readability: what a card does, and what it goes with
/** Play styles. Cards that share a tag work together; the Commissary says so on the card. */
export type Tag = 'tetris' | 'tspin' | 'combo' | 'mono' | 'kopeki' | 'speed' | 'bricks' | 'safety' | 'posters' | 'growth'
export const TAG_INFO: Record<Tag, { name: string; color: string }> = {
  tetris: { name: 'Tetris', color: '#2fb3cc' },
  tspin: { name: 'T-Spin', color: '#9a52d0' },
  combo: { name: 'Combo', color: '#e07a2c' },
  mono: { name: 'Mono', color: '#d8332b' },
  kopeki: { name: 'Kopeki', color: '#c9951f' },
  speed: { name: 'Speed', color: '#d94f86' },
  bricks: { name: 'Bricks', color: '#3d6fd9' },
  safety: { name: 'Safety', color: '#3f9d5c' },
  posters: { name: 'Posters', color: '#8a6d3b' },
  growth: { name: 'Growth', color: '#5a7a2a' },
}
/** What a card does to a clear's score: adds Zeal, multiplies Zeal, adds Bricks, pays kopeki, or changes a rule */
export type Fx = 'add' | 'mul' | 'bricks' | 'money' | 'rule'
export const FX_INFO: Record<Fx, { name: string; order: number }> = {
  bricks: { name: '+Bricks', order: 0 },
  add: { name: '+Zeal', order: 1 },
  money: { name: 'Kopeki', order: 2 },
  rule: { name: 'Rule', order: 2 },
  mul: { name: '×Zeal', order: 3 },
}
const COMRADE_BUILD: Record<string, [Fx, Tag[]]> = {
  stakhanovite: ['add', []], shockworker: ['add', ['combo']], redguard: ['add', ['mono']], miner: ['add', ['safety']],
  bricklayer: ['bricks', ['bricks']], piledriver: ['bricks', ['speed']], lumberjack: ['bricks', ['tetris']], tractor: ['money', ['tetris', 'kopeki']],
  pawnbroker: ['money', ['kopeki']], forecaster: ['rule', ['safety']], pensioner: ['rule', ['safety']],
  welder: ['add', ['tspin']], pipefitter: ['mul', ['tetris']], mason: ['bricks', ['bricks']], scavenger: ['bricks', ['bricks']],
  stoker: ['add', ['speed']], sprinter: ['mul', ['speed', 'combo']], rooster: ['mul', ['speed']], queuekeeper: ['add', ['tetris']],
  ghostwriter: ['add', ['growth']], believer: ['mul', []], steeplejack: ['mul', ['speed']], nightshift: ['mul', ['speed']], radio: ['add', ['growth']],
  architect: ['bricks', ['bricks']], electrician: ['bricks', ['bricks']], egalitarian: ['bricks', ['bricks']], snowplough: ['bricks', ['tetris', 'growth']],
  hoarder: ['add', ['kopeki']], banker: ['money', ['kopeki']], ballerina: ['rule', ['safety']], clerk: ['rule', ['safety']],
  railwayman: ['rule', ['combo']], toolsmith: ['rule', ['safety']], loudspeaker: ['rule', []], agitator: ['add', []],
  archivist: ['add', ['safety']], painter: ['mul', ['mono']], critic: ['add', ['mono']], propagandist: ['add', ['posters']],
  veteran: ['add', ['growth']], craneop: ['mul', ['tetris']], accountant: ['money', ['kopeki']],
  driller: ['mul', ['tetris']], trucker: ['mul', []], chair: ['mul', []], acrobat: ['mul', ['tspin']], purist: ['rule', ['tetris']],
  pentathlete: ['mul', ['tetris']], kolkhoz: ['rule', ['mono']], planner: ['mul', ['growth']], brigadier: ['mul', ['tetris', 'growth']],
  speculator: ['mul', ['kopeki']], demolition: ['rule', ['tetris', 'safety']], cellist: ['rule', ['tetris', 'tspin']],
  engineer: ['mul', ['speed']], borderguard: ['rule', ['safety']], cosmonaut: ['rule', []], peddler: ['money', ['kopeki']], babushka: ['rule', []], strongman: ['rule', []],
}
export const comradeFx = (id: string): Fx => COMRADE_BUILD[id]?.[0] ?? 'rule'
export const comradeTags = (id: string): Tag[] => COMRADE_BUILD[id]?.[1] ?? []

const UPGRADE_TAGS: Partial<Record<Upgrade, Tag[]>> = { lucky: ['kopeki'], gold: ['kopeki'], reinforced: ['bricks'], lead: ['bricks', 'speed'], wild: ['mono'] }
const LAUNCH_TAGS: Record<string, Tag[]> = { Mir: ['tetris'], Salyut: ['tspin'], Luna: ['mono'], Venera: ['mono'], Buran: ['tetris'], Soyuz: ['mono', 'tetris'] }
const VOUCHER_TAGS: Record<string, Tag[]> = { hold: ['safety'], calm: ['safety'], telescope: ['safety'], petition: ['safety'], savings: ['kopeki'], clearance: ['kopeki'] }
const TOOL_TAGS: Partial<Record<ToolId, Tag[]>> = { crane: ['tetris'], redflag: [], timecard: [] }
const SECRET_TAGS: Record<string, Tag[]> = { tunguska: ['kopeki'] }
export function posterTags(id: string): Tag[] {
  const e = POSTER_BY[id]?.effect
  if (!e) return []
  if (e.kind === 'upgrade') return ['posters', ...(UPGRADE_TAGS[e.up] ?? [])]
  if (e.kind === 'paint') return ['posters', 'mono']
  if (e.kind === 'weight') return ['posters']
  if (e.kind === 'money-double' || e.kind === 'collectivise') return ['kopeki']
  return []
}
export function offerTags(kind: string, id: string): Tag[] {
  switch (kind) {
    case 'comrade': return comradeTags(id)
    case 'poster': return posterTags(id)
    case 'launch': return LAUNCH_TAGS[id] ?? []
    case 'voucher': return VOUCHER_TAGS[id] ?? []
    case 'tool': return TOOL_TAGS[id as ToolId] ?? ['safety']
    case 'secret': return SECRET_TAGS[id] ?? []
  }
  return []
}

/**
 * Why an offer suits the brigade you have, in a few words ("Works with the Driller"), or null.
 * Shared tags first; then the Zeal chain: +Zeal feeds ×Zeal comrades and ×Zeal multiplies +Zeal ones.
 */
export function worksWith(kind: string, id: string, brigade: ComradeInst[]): string | null {
  const tags = offerTags(kind, id)
  const mates = brigade.filter(b => b.id !== id)
  const shared = mates.find(b => comradeTags(b.id).some(t => tags.includes(t)))
  if (shared) return `Works with ${COMRADE_BY[shared.id].name}`
  if (kind !== 'comrade') return null
  const fx = comradeFx(id)
  if (fx === 'add') { const m = mates.find(b => comradeFx(b.id) === 'mul'); if (m) return `${COMRADE_BY[m.id].name.replace('The ', '')} multiplies this` }
  if (fx === 'mul') { const a = mates.find(b => comradeFx(b.id) === 'add' || comradeFx(b.id) === 'bricks'); if (a) return `Multiplies ${COMRADE_BY[a.id].name.replace('The ', '')}` }
  if (id === 'babushka' && mates.length) return 'Copies whoever stands to her right'
  return null
}

/** How many of each tag the run has collected so far: brigade, shape upgrades and paints, levelled clears */
export function buildTags(run: { brigade: ComradeInst[]; upgrades: Partial<Record<Shape, Upgrade>>; paints: Partial<Record<Shape, Paint>>; levels: Record<ClearId, number> }): [Tag, number][] {
  const n: Partial<Record<Tag, number>> = {}
  const add = (ts: Tag[]) => ts.forEach(t => { n[t] = (n[t] ?? 0) + 1 })
  run.brigade.forEach(b => add(comradeTags(b.id)))
  Object.values(run.upgrades).forEach(u => u && add(UPGRADE_TAGS[u] ?? []))
  if (Object.keys(run.paints).length) add(['mono'])
  LAUNCHES.forEach(l => { if (run.levels[l.clears[0]] > 1) add(LAUNCH_TAGS[l.name] ?? []) })
  return (Object.entries(n) as [Tag, number][]).sort((a, b) => b[1] - a[1])
}

/** True when a ×Zeal comrade fires before a +Zeal or +Bricks one (wasted multiplier) */
export function badOrder(brigade: ComradeInst[]): boolean {
  let seenMul = false
  for (const b of brigade) {
    const fx = comradeFx(b.id)
    if (fx === 'mul') seenMul = true
    else if (seenMul && (fx === 'add' || fx === 'bricks')) return true
  }
  return false
}
/** The brigade sorted so it fires +Bricks, then +Zeal, then the rest, then ×Zeal (the Babushka stays glued to her right-hand neighbour) */
export function sortBrigade<T extends ComradeInst>(brigade: T[]): T[] {
  const groups: T[][] = []
  for (let i = 0; i < brigade.length; i++) {
    if (brigade[i].id === 'babushka' && brigade[i + 1]) { groups.push([brigade[i], brigade[i + 1]]); i++ } else groups.push([brigade[i]])
  }
  const key = (g: T[]) => FX_INFO[comradeFx(g[g.length - 1].id)].order
  return groups.map((g, i) => ({ g, i })).sort((a, b) => key(a.g) - key(b.g) || a.i - b.i).flatMap(x => x.g)
}

/** What each shape upgrade does, in a few words (the Posters sheet) */
export const UPGRADE_EFFECT: Record<Upgrade, string> = {
  reinforced: '+6 Bricks per cell', zealous: '+1 Zeal per cell', lucky: '1 in 5 cells: +20 Zeal', glass: '×1.25 Zeal per cell, may shatter',
  steel: '×1.1 Zeal per cell left on the board', gold: '1к per cell cleared', lead: '+10 Bricks per cell, falls twice as fast', wild: 'counts as any colour',
}

/** Rules that are different from plain Tetris this shift, and who is to blame (or thank) */
export function activeRules(run: { brigade: ComradeInst[] }, inspector?: { name: string; text: string } | null): { text: string; who: string; bad: boolean }[] {
  const out: { text: string; who: string; bad: boolean }[] = []
  run.brigade.forEach(c => {
    const d = COMRADE_BY[c.id]
    if (!d) return
    const who = short(d.name)
    if (comradeFx(c.id) === 'rule' && d.mods) out.push({ text: d.boon, who, bad: false })
    if (hasBane(c)) { const b = BANES[d.bane]; if (b) out.push({ text: `${b.name}: ${b.text}`, who, bad: true }) }
  })
  if (inspector) out.push({ text: inspector.text, who: inspector.name, bad: true })
  return out
}

/** Simple Apprentices to choose your first comrade from: each one's boon and bane are easy to see in play */
export const STARTER_POOL = ['stakhanovite', 'shockworker', 'bricklayer', 'miner', 'welder', 'pipefitter', 'mason', 'sprinter', 'rooster', 'pawnbroker', 'lumberjack', 'queuekeeper']
/** Kopeki for starting with nobody */
export const NOBODY_BONUS = 6
