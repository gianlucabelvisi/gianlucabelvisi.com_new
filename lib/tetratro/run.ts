/**
 * The run: eight Plans of three quotas, the brigade, the kopeki, the Supply Plan and the Commissary.
 * Pure data + functions so the page can keep it in React state (always replace, never mutate in place from React).
 */
import { BASE, type Paint, type Shape } from './pieces'
import {
  BANES, CLEARS, COMRADES, COMRADE_BY, INSPECTORS, NOBODY_BONUS, STARTER_POOL, INSPECTOR_BY, LAUNCHES, POSTERS, POSTER_BY, QUOTA_NAMES,
  RANK_PRICE, SECRETS, TICKETS, TOOLS, TOOL_BY, VOUCHERS, baseGravity, hasBane, overPay, paceOf, quotaTarget, shiftSeconds, sortBrigade,
  type ComradeInst, type PaydayCtx, type Rank,
} from './content'
import type { Board, ClearId, Rules, ToolId, Upgrade } from './types'
import type { RoundResult } from './engine'

export interface RunState {
  ministry: string
  plan: number
  quota: number
  money: number
  brigade: ComradeInst[]
  slots: number
  levels: Record<ClearId, number>
  weightDelta: Partial<Record<Shape, number>>
  upgrades: Partial<Record<Shape, Upgrade>>
  paints: Partial<Record<Shape, Paint>>
  tools: ToolId[]
  amnesty: number
  extraRows: number
  board: Board | null
  vouchers: string[]
  inspectors: string[]
  doublePay: boolean
  calmShift: boolean
  lastUsed: { kind: 'poster' | 'launch'; id: string } | null
  /** every Poster hung this run, with the shapes it was aimed at (older saves don't have it) */
  posters?: { id: string; shapes: Shape[] }[]
  discovered: ClearId[]
  totalProduction: number
  bestClear: number
  quotasMet: number
  tetrises: number
  uidSeq: number
  over: boolean
  won: boolean
  endless: boolean
}

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]
const clone = (r: RunState): RunState => JSON.parse(JSON.stringify(r))
export const TOOLBELT = 3

function inspectorFor(plan: number): string {
  if (plan === 8) return pick(INSPECTORS.filter(i => i.finale)).id
  return pick(INSPECTORS.filter(i => !i.finale && i.from <= plan)).id
}

/** A new run. `starter` is the comrade you picked (null: nobody, for a few extra kopeki) */
export function newRun(ministry: string, starter: string | null = null): RunState {
  const levels = Object.fromEntries(Object.keys(CLEARS).map(k => [k, 1])) as Record<ClearId, number>
  return {
    ministry, plan: 1, quota: 0, money: 4 + (starter ? 0 : NOBODY_BONUS), brigade: starter ? [{ uid: 'c0', id: starter, state: {} }] : [], slots: 5, levels,
    weightDelta: {}, upgrades: {}, paints: {}, tools: [], amnesty: 1, extraRows: 0, board: null,
    vouchers: [], inspectors: Array.from({ length: 8 }, (_, i) => inspectorFor(i + 1)),
    doublePay: false, calmShift: false, lastUsed: null, discovered: [], posters: [],
    totalProduction: 0, bestClear: 0, quotasMet: 0, tetrises: 0, uidSeq: 1, over: false, won: false, endless: false,
  }
}

export const currentInspector = (run: RunState) => {
  const id = run.inspectors[run.plan - 1] ?? (run.inspectors[run.plan - 1] = inspectorFor(Math.min(run.plan, 7)))
  return INSPECTOR_BY[id]
}
export const target = (run: RunState) => quotaTarget(run.plan, run.quota)
export const quotaName = (run: RunState) => QUOTA_NAMES[run.quota]
export const totalPace = (run: RunState) => run.brigade.reduce((a, c) => a + paceOf(c), 0)

export function buildRules(run: RunState): Rules {
  const v = (id: string) => run.vouchers.includes(id)
  const weights: Partial<Record<Shape, number>> = {}
  BASE.forEach(s => { weights[s] = 4 })
  for (const [s, d] of Object.entries(run.weightDelta) as [Shape, number][]) weights[s] = Math.max(0, (weights[s] ?? 0) + d)
  const r: Rules = {
    cols: 10, rows: 20,
    gravity: baseGravity(run.plan) + totalPace(run) - (v('calm') ? 1 : 0),
    ramp: run.plan <= 2 ? 2 : 3,
    gravityMulLate: 1, gravityMul: 1, lockDelay: 500, infiniteSpin: false,
    preview: 3 + (v('telescope') ? 1 : 0), previewHidden: false, previewLie: 0, ghost: true, hold: run.vouchers.includes('hold'), softDrop: true,
    inputDelay: 0, swapLR: 0, committeeEvery: 0, hangoverEvery: 0, tspin: true, weights,
    shift: shiftSeconds(run.quota) + (v('overtime') ? 15 : 0) + (run.ministry === 'labour' ? 15 : 0),
    burns: 3 + (v('spare') ? 1 : 0) + (run.ministry === 'fuel' ? 1 : 0),
    startGarbage: 0, risingEvery: 0, blackout: false, mirror: false, censorShape: null, bureaucratEvery: 0,
    monolith: false, garbageZero: false, collector: false, taxSmall: false, egal: false,
    rotFail: 0, noHard: false, demolish: false, b2b: 1.5,
    target: target(run), upgrades: { ...run.upgrades }, paints: { ...run.paints },
  }
  run.brigade.forEach((inst, i) => {
    const d = COMRADE_BY[inst.id]
    if (d.id === 'babushka') { const right = run.brigade[i + 1]; if (right && right.id !== 'babushka') COMRADE_BY[right.id].mods?.(r) }
    else d.mods?.(r)
    if (hasBane(inst) && d.bane) BANES[d.bane].mods?.(r)
  })
  if (run.quota === 2) {
    currentInspector(run).mods(r)
    if (run.calmShift) r.gravity -= 2
  }
  r.gravity = Math.max(1, Math.min(20, r.gravity))
  r.rows = Math.max(12, r.rows)
  r.preview = Math.max(0, Math.min(6, r.preview))
  r.shift = Math.max(45, r.shift)
  r.burns = Math.max(0, r.burns)
  if (!Object.values(r.weights).some(x => (x ?? 0) > 0)) r.weights.O = 4
  return r
}

/** Bonuses that happen as a quota starts (the Toolsmith). Returns a copy and a note for the UI. */
export function startQuota(run: RunState): { run: RunState; note: string | null } {
  const next = clone(run)
  let note: string | null = null
  if (next.brigade.some(c => c.id === 'toolsmith') && next.tools.length < TOOLBELT) {
    const t = pick(TOOLS).id
    next.tools.push(t)
    note = `The Toolsmith hands you a ${TOOL_BY[t].name}.`
  }
  return { run: next, note }
}

export interface PaydayLine { label: string; amount: number }
export interface QuotaReport { passed: boolean; reason: RoundResult['reason']; lines: PaydayLine[]; total: number; drops: ToolId[]; shattered: Shape[]; planCleared: boolean; won: boolean
  /** the board carried into the next shift was eased: 'wiped' after a top-out, 'eased' when it was nearly full */
  relief?: 'wiped' | 'eased' }

export function finishQuota(run: RunState, res: RoundResult): { run: RunState; report: QuotaReport } {
  const next = clone(run)
  next.board = res.board
  // auto-amnesty: never start a shift already topped out. After a top-out the board is wiped;
  // a nearly full board is cleared from the top until at least 6 rows are free
  let relief: QuotaReport['relief']
  if (res.passed && next.board) {
    if (res.reason === 'topout') { next.board = null; relief = 'wiped' }
    else {
      const b = next.board.map(r => [...r])
      const free = () => { const top = b.findIndex(r => r.some(Boolean)); return top < 0 ? b.length : top }
      if (free() < 6) {
        while (free() < 6) { const top = free(); b[top] = b[top].map(() => null) }
        next.board = b; relief = 'eased'
      }
    }
  }
  next.amnesty = res.amnesty
  next.tools = [...res.tools]
  next.totalProduction += res.score
  next.bestClear = Math.max(next.bestClear, res.stats.bestClear)
  next.tetrises += res.stats.tetrises
  res.stats.clears.forEach(c => { if (CLEARS[c].secret && !next.discovered.includes(c)) next.discovered.push(c) })
  res.stats.shattered.forEach(s => { delete next.upgrades[s] })
  for (const inst of next.brigade) COMRADE_BY[inst.id].quotaEnd?.({ passed: res.passed, over: res.over }, inst)

  const report: QuotaReport = { passed: res.passed, reason: res.reason, lines: [], total: 0, drops: [], shattered: res.stats.shattered, planCleared: false, won: false, relief }
  if (!res.passed) {
    next.over = true
    return { run: next, report }
  }
  next.quotasMet++
  const lines: PaydayLine[] = []
  const add = (label: string, amount: number) => { if (amount) lines.push({ label, amount }) }
  const subtotal = () => lines.reduce((a, l) => a + l.amount, 0)
  add(QUOTA_NAMES[next.quota], [3, 4, 5][next.quota])
  const over = overPay(res.over, 1)
  add(`Overproduction +${Math.max(0, Math.round((res.over - 1) * 100))}%`, over)
  if (over && next.brigade.some(c => c.id === 'accountant')) add('Accountant (doubles overproduction)', over)
  const interest = Math.min(next.vouchers.includes('savings') ? 10 : 5, Math.floor(Math.max(0, next.money) / 5))
  add('Interest', interest)
  if (next.brigade.some(c => c.id === 'banker')) add('Reformed Banker (interest again)', Math.min(5, Math.floor(Math.max(0, next.money) / 5)))
  add('Gold cells', res.stats.gold)
  add('Lucky cells', res.stats.luckyMoney)
  const ctx: PaydayCtx = { add, subtotal, tetrises: res.stats.tetrises, comboBreaks: res.stats.comboBreaks }
  next.brigade.forEach((inst, i) => {
    const d = COMRADE_BY[inst.id]
    if (d.id === 'babushka') { const right = next.brigade[i + 1]; if (right && right.id !== 'babushka') COMRADE_BY[right.id].payday?.(ctx, inst) }
    else d.payday?.(ctx, inst)
  })
  next.brigade.forEach(inst => { const d = COMRADE_BY[inst.id]; if (hasBane(inst) && d.bane) BANES[d.bane].payday?.(ctx, inst) })
  if (next.doublePay && subtotal() > 0) { add('Double Ticket', subtotal()); next.doublePay = false }
  report.total = subtotal()
  report.lines = lines
  next.money += report.total

  const drops = res.stats.tetrises + res.stats.tspin3 + res.stats.perfects
  for (let i = 0; i < drops && next.tools.length < TOOLBELT; i++) { const t = pick(TOOLS).id; next.tools.push(t); report.drops.push(t) }

  if (next.quota === 2) next.calmShift = false
  next.quota++
  if (next.quota > 2) {
    next.quota = 0
    next.plan++
    next.board = null
    next.extraRows = 0
    report.planCleared = true
    next.amnesty += next.brigade.filter(c => c.id === 'borderguard').length
    if (next.plan === 9 && !next.endless) { next.won = true; report.won = true }
  }
  return { run: next, report }
}

export function skipQuota(run: RunState): { run: RunState; ticket: (typeof TICKETS)[number] } {
  const next = clone(run)
  const ticket = pick(TICKETS)
  if (ticket.id === 'investment') next.money += 10
  if (ticket.id === 'double') next.doublePay = true
  if (ticket.id === 'tool' && next.tools.length < TOOLBELT) next.tools.push(pick(TOOLS).id)
  if (ticket.id === 'calm') next.calmShift = true
  next.quota++
  return { run: next, ticket }
}

// ------------------------------------------------------------------ the Commissary
export type Offer =
  | { kind: 'comrade'; id: string }
  | { kind: 'poster'; id: string }
  | { kind: 'launch'; id: string }
  | { kind: 'tool'; id: ToolId }
  | { kind: 'secret'; id: string }
  | { kind: 'voucher'; id: string }
export interface Shop { offers: (Offer | null)[]; voucher: Offer | null; restocks: number; freeUsed: boolean }

const RANK_ODDS: [Rank, number][] = [['C', 0.58], ['U', 0.3], ['R', 0.1], ['L', 0.02]]
function randomComrade(run: RunState): string | null {
  let x = Math.random(), rank: Rank = 'C'
  for (const [r, p] of RANK_ODDS) { if ((x -= p) < 0) { rank = r; break } }
  const owned = new Set(run.brigade.map(c => c.id))
  const pool = COMRADES.filter(c => c.rank === rank && !owned.has(c.id))
  const any = COMRADES.filter(c => !owned.has(c.id) && c.rank !== 'L')
  return (pool.length ? pick(pool) : any.length ? pick(any) : null)?.id ?? null
}
function randomOffer(run: RunState): Offer | null {
  const x = Math.random()
  if (x < 0.55) { const id = randomComrade(run); return id ? { kind: 'comrade', id } : null }
  if (x < 0.72) return { kind: 'poster', id: pick(POSTERS).id }
  if (x < 0.85) return { kind: 'launch', id: pick(LAUNCHES.filter(l => !l.secret || l.clears.some(c => run.discovered.includes(c)))).name }
  if (x < 0.96) return { kind: 'tool', id: pick(TOOLS).id }
  return { kind: 'secret', id: pick(SECRETS).id }
}
export function makeShop(run: RunState): Shop {
  const offers: (Offer | null)[] = []
  for (let i = 0; i < 3; i++) offers.push(randomOffer(run))
  const vs = VOUCHERS.filter(v => !run.vouchers.includes(v.id) || v.id === 'petition')
  // Hold is bought, not free: offer the permit early and often until the player has it
  const holdFirst = !run.vouchers.includes('hold') && (run.plan === 1 || Math.random() < 0.4)
  const vid = holdFirst ? 'hold' : vs.length ? pick(vs).id : null
  return { offers, voucher: vid ? { kind: 'voucher', id: vid } : null, restocks: 0, freeUsed: false }
}
export const restockCost = (shop: Shop) => 5 + shop.restocks
export function restock(run: RunState, shop: Shop): { run: RunState; shop: Shop } | null {
  const cost = restockCost(shop)
  if (run.money < cost) return null
  const next = clone(run)
  next.money -= cost
  return { run: next, shop: { ...shop, offers: [0, 1, 2].map(() => randomOffer(next)), restocks: shop.restocks + 1 } }
}

export function basePrice(o: Offer): number {
  switch (o.kind) {
    case 'comrade': return RANK_PRICE[COMRADE_BY[o.id].rank]
    case 'poster': case 'launch': return 3
    case 'tool': return TOOL_BY[o.id].price
    case 'secret': return 4
    case 'voucher': return o.id === 'hold' ? 6 : 10
  }
}
export function priceOf(run: RunState, shop: Shop, o: Offer): number {
  if (run.brigade.some(c => c.id === 'peddler') && !shop.freeUsed) return 0
  let p = basePrice(o)
  if (run.vouchers.includes('clearance')) p = Math.ceil(p * 0.75)
  p += run.brigade.filter(c => hasBane(c) && COMRADE_BY[c.id].bane === 'kickback').length
  return p
}
export const severance = (inst: ComradeInst) => Math.floor(RANK_PRICE[COMRADE_BY[inst.id].rank] / 2)

/** What a purchase needs from the player before it can be applied */
export function needsTarget(run: RunState, o: Offer): { kind: 'shapes'; n: number } | { kind: 'comrade' } | null {
  if (o.kind === 'poster') {
    let eff = POSTER_BY[o.id].effect
    if (eff.kind === 'again' && run.lastUsed?.kind === 'poster') eff = POSTER_BY[run.lastUsed.id].effect
    if (eff.kind === 'upgrade' || eff.kind === 'paint' || eff.kind === 'weight') return { kind: 'shapes', n: eff.n }
  }
  if (o.kind === 'secret' && o.id === 'rehab') return { kind: 'comrade' }
  return null
}
export function cantBuy(run: RunState, shop: Shop, o: Offer): string | null {
  if (run.money < priceOf(run, shop, o)) return 'Not enough kopeki'
  if (o.kind === 'comrade' && run.brigade.length >= run.slots) return 'Brigade is full'
  if (o.kind === 'tool' && run.tools.length >= TOOLBELT) return 'Toolbelt is full'
  if (o.kind === 'poster' && o.id === 'again' && !run.lastUsed) return 'Nothing to repeat yet'
  if (o.kind === 'poster' && o.id === 'recruit' && run.brigade.length >= run.slots) return 'Brigade is full'
  if (o.kind === 'secret' && o.id === 'rehab' && !run.brigade.some(hasBane)) return 'No comrade has a bane'
  return null
}

function levelUp(next: RunState, launchName: string) {
  const l = LAUNCHES.find(x => x.name === launchName)!
  const n = next.brigade.some(c => c.id === 'cosmonaut') ? 2 : 1
  l.clears.forEach(c => { next.levels[c] += n })
}

/** Buy the offer in slot `slot` (0-2 counter, 3 voucher). Returns the new state and a line for the UI. */
export function buy(run: RunState, shop: Shop, slot: number, target?: { shapes?: Shape[]; uid?: string }): { run: RunState; shop: Shop; note: string } | null {
  const o = slot === 3 ? shop.voucher : shop.offers[slot]
  if (!o || cantBuy(run, shop, o)) return null
  const next = clone(run)
  next.money -= priceOf(run, shop, o)
  const newShop: Shop = { ...shop, offers: [...shop.offers], freeUsed: true }
  if (slot === 3) newShop.voucher = null
  else newShop.offers[slot] = null
  let note = ''
  switch (o.kind) {
    case 'comrade':
      next.brigade.push({ uid: `c${next.uidSeq++}`, id: o.id, state: {} })
      note = `${COMRADE_BY[o.id].name} joins the brigade.`
      break
    case 'launch':
      levelUp(next, o.id)
      next.lastUsed = { kind: 'launch', id: o.id }
      note = `${o.id} lifts off.`
      break
    case 'tool':
      next.tools.push(o.id)
      note = `${TOOL_BY[o.id].name} added to the toolbelt.`
      break
    case 'voucher':
      if (o.id !== 'petition') next.vouchers.push(o.id)
      if (o.id === 'brigade') next.slots++
      if (o.id === 'petition') next.amnesty++
      note = 'Voucher stamped.'
      break
    case 'secret':
      if (o.id === 'leap') { (Object.keys(next.levels) as ClearId[]).forEach(k => { next.levels[k]++ }); note = 'Every clear levels up.' }
      if (o.id === 'tunguska') {
        const victims = [...BASE].sort(() => Math.random() - 0.5).slice(0, 2)
        victims.forEach(s => { next.weightDelta[s] = (next.weightDelta[s] ?? 0) - 3 })
        next.money += 15
        note = `Something exploded over the taiga. ${victims.join(' and ')} weight −3, +15к.`
      }
      if (o.id === 'rehab') {
        const c = next.brigade.find(b => b.uid === target?.uid) ?? next.brigade.find(hasBane)
        if (c) { c.baneCleared = true; note = `${COMRADE_BY[c.id].name} is rehabilitated.` }
      }
      break
    case 'poster': {
      let id = o.id
      if (id === 'again') id = next.lastUsed?.kind === 'poster' ? next.lastUsed.id : 'again'
      if (o.id === 'again' && next.lastUsed?.kind === 'launch') { levelUp(next, next.lastUsed.id); note = `${next.lastUsed.id} lifts off again.`; break }
      const eff = POSTER_BY[id].effect
      const shapes = (target?.shapes ?? []).slice(0, 'n' in eff ? eff.n : 0)
      if (eff.kind === 'upgrade') shapes.forEach(s => { next.upgrades[s] = eff.up })
      if (eff.kind === 'paint') shapes.forEach(s => { next.paints[s] = eff.paint })
      if (eff.kind === 'weight') shapes.forEach(s => { next.weightDelta[s] = (next.weightDelta[s] ?? 0) + eff.delta })
      if (eff.kind === 'launches') { const ls = LAUNCHES.filter(l => !l.secret); const a = pick(ls), b = pick(ls); levelUp(next, a.name); levelUp(next, b.name); note = `${a.name} and ${b.name} lift off.` }
      if (eff.kind === 'money-double') { const g = Math.min(20, Math.max(0, next.money)); next.money += g; note = `+${g}к.` }
      if (eff.kind === 'collectivise') { const g = Math.min(50, next.brigade.reduce((a, c) => a + severance(c), 0)); next.money += g; note = `+${g}к.` }
      if (eff.kind === 'recruit') { const cid = randomComrade(next); if (cid) { next.brigade.push({ uid: `c${next.uidSeq++}`, id: cid, state: {} }); note = `${COMRADE_BY[cid].name} volunteers.` } }
      if (!note) note = `${POSTER_BY[id].name}: ${shapes.join(', ') || 'done'}.`
      next.lastUsed = { kind: 'poster', id }
      ;(next.posters ??= []).push({ id, shapes })
      break
    }
  }
  return { run: next, shop: newShop, note }
}

export function fire(run: RunState, uid: string): RunState {
  const next = clone(run)
  const c = next.brigade.find(b => b.uid === uid)
  if (!c) return run
  next.money += severance(c)
  next.brigade = next.brigade.filter(b => b.uid !== uid)
  return next
}
export function moveComrade(run: RunState, uid: string, dir: -1 | 1): RunState {
  const next = clone(run)
  const i = next.brigade.findIndex(b => b.uid === uid)
  const j = i + dir
  if (i < 0 || j < 0 || j >= next.brigade.length) return run
  ;[next.brigade[i], next.brigade[j]] = [next.brigade[j], next.brigade[i]]
  return next
}
export function continueEndless(run: RunState): RunState { const n = clone(run); n.endless = true; n.won = false; return n }
export function sortRun(run: RunState): RunState { const n = clone(run); n.brigade = sortBrigade(n.brigade); return n }

/** What a round needs to know about the run beyond the rules */
export const roundExtras = (run: RunState) => ({ posters: run.posters?.length ?? 0, quotasMet: run.quotasMet, pace: totalPace(run) })

/** Three different Apprentices to choose the first comrade from */
export function starterChoices(): string[] {
  return [...STARTER_POOL].sort(() => Math.random() - 0.5).slice(0, 3)
}
