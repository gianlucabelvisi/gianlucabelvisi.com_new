/**
 * One quota of real-time Tetris. No React here: the page drives `update(dt)` from requestAnimationFrame,
 * feeds inputs through `act()`, draws with render.ts and reads `events` to animate the HUD.
 *
 * Honouring Tetris: gravity always runs, there is no pause, and topping out ends the run unless an Amnesty is left.
 */
import { BASE, MIRROR, PENTAS, SHAPES, isPenta, rotate, toMatrix, type Matrix, type Shape } from './pieces'
import { CLEARS, COMRADE_BY, BANES, LATE_SEC, clearBase, gravityMs, hasBane, type ComradeInst } from './content'
import type { Board, Cell, ClearId, Rules, ScoreCtx, ScoreStep, ToolId } from './types'

export interface Piece { s: Shape; m: Matrix; x: number; y: number }
export type Action = 'left' | 'right' | 'rotcw' | 'rotccw' | 'hard' | 'hold' | 'burn' | `tool:${number}`

export type GameEvent =
  | { type: 'score'; name: string; chips: number; mult: number; score: number; steps: ScoreStep[]; lines: number; perfect: boolean; taxed: boolean; fired: string[] }
  | { type: 'lock' }
  | { type: 'clear'; rows: number[]; colors: string[][]; chain: number }
  | { type: 'amnesty' }
  | { type: 'burn' }
  | { type: 'tool'; id: ToolId }
  | { type: 'boom' }
  | { type: 'shatter'; shape: Shape }
  | { type: 'end'; passed: boolean; reason: EndReason }
  | { type: 'quota' }
  | { type: 'action'; a: 'move' | 'rotate' | 'drop' | 'hold' }

export type EndReason = 'whistle' | 'topout'

export interface RoundStats {
  tetrises: number; singles: number; tspin3: number; perfects: number; bestClear: number
  comboBreaks: number; gold: number; luckyMoney: number; shattered: Shape[]; clears: ClearId[]
}

export interface RoundSetup {
  rules: Rules
  board: Board | null
  amnesty: number
  tools: ToolId[]
  brigade: ComradeInst[]
  levels: Record<ClearId, number>
  money: number
}

export interface RoundResult {
  passed: boolean
  reason: EndReason
  score: number
  /** production ÷ target at the end */
  over: number
  board: Board
  rows: number
  amnesty: number
  amnestyUsed: number
  tools: ToolId[]
  stats: RoundStats
}

const KICKS: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 1], [-1, -1], [1, -1]]
const emptyRow = (cols: number): (Cell | null)[] => Array(cols).fill(null)

export function resizeBoard(board: Board | null, cols: number, rows: number): Board {
  let b: Board = board ? board.map(r => (r.length >= cols ? r.slice(0, cols) : [...r, ...emptyRow(cols - r.length)])) : []
  if (b.length > rows) b = b.slice(b.length - rows)
  while (b.length < rows) b.unshift(emptyRow(cols))
  return b
}

export class Round {
  readonly rules: Rules
  readonly brigade: ComradeInst[]
  readonly levels: Record<ClearId, number>
  readonly money: number
  board: Board
  cols: number
  rows: number
  cur: Piece | null = null
  queue: Shape[] = []
  shown: Shape[] = []
  hold: Shape | null = null
  canHold = true
  score = 0
  used = 0
  /** ms on the shift clock; the whistle blows at 0 */
  timeLeft: number
  shiftMs: number
  /** the training shift keeps the clock still until the guided tour starts it */
  clockFrozen = false
  quotaMet = false
  burns: number
  chain = 0
  lastHard = false
  state: 'countdown' | 'play' | 'over' = 'countdown'
  countdown = 2400
  amnesty: number
  amnestyUsed = 0
  tools: ToolId[]
  events: GameEvent[] = []
  clock = 0
  soft = false
  lastClearAt = -9999
  flashRows: number[] = []
  blackoutUntil = 0
  result: RoundResult | null = null
  stats: RoundStats = { tetrises: 0, singles: 0, tspin3: 0, perfects: 0, bestClear: 0, comboBreaks: 0, gold: 0, luckyMoney: 0, shattered: [], clears: [] }

  private lockTimer = 0
  private resets = 0
  private gravAcc = 0
  private lastRot = false
  private swapped = false
  private lead = false
  private pieceNo = 0
  private genNo = 0
  private hardRows = 0
  private redFlag = false
  private pending: { t: number; a: Action }[] = []

  constructor(setup: RoundSetup) {
    const r = setup.rules
    this.rules = r
    this.brigade = setup.brigade
    this.levels = setup.levels
    this.money = setup.money
    this.cols = r.cols
    this.rows = r.rows
    this.board = resizeBoard(setup.board, r.cols, r.rows)
    this.shiftMs = this.timeLeft = Math.max(10, r.shift) * 1000
    this.burns = Math.max(0, r.burns)
    this.amnesty = setup.amnesty
    this.tools = [...setup.tools]
    for (let i = 0; i < r.startGarbage; i++) this.pushGarbage()
    this.fillQueue()
    this.spawn()
  }

  // ------------------------------------------------------------ supply
  private weighted(): Shape {
    const ws = Object.entries(this.rules.weights).filter(([, v]) => (v ?? 0) > 0) as [Shape, number][]
    const total = ws.reduce((a, [, v]) => a + v, 0)
    if (!total) return 'O'
    let x = Math.random() * total
    for (const [s, v] of ws) { x -= v; if (x < 0) return s }
    return ws[ws.length - 1][0]
  }
  private fillQueue() {
    while (this.queue.length < 8) {
      this.genNo++
      let s = this.weighted()
      if (this.rules.bureaucratEvery && this.genNo % this.rules.bureaucratEvery === 0) s = PENTAS[Math.floor(Math.random() * PENTAS.length)]
      let shown = s
      const actual = this.rules.mirror ? MIRROR[s] ?? s : s
      if (this.rules.previewLie > 0 && Math.random() < this.rules.previewLie) {
        const others = BASE.filter(b => b !== actual)
        shown = others[Math.floor(Math.random() * others.length)]
      }
      this.queue.push(actual)
      this.shown.push(shown)
    }
  }
  visibleQueue(): Shape[] { return this.shown.slice(0, Math.max(0, Math.min(6, this.rules.preview))) }

  // ------------------------------------------------------------ geometry
  collide(m: Matrix, x: number, y: number): boolean {
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue
      const X = x + c, Y = y + r
      if (X < 0 || X >= this.cols || Y >= this.rows) return true
      if (Y >= 0 && this.board[Y][X]) return true
    }
    return false
  }
  cells(p: Piece): [number, number][] {
    const out: [number, number][] = []
    p.m.forEach((row, r) => row.forEach((v, c) => { if (v) out.push([p.x + c, p.y + r]) }))
    return out
  }
  ghostY(): number {
    if (!this.cur) return 0
    let y = this.cur.y
    while (!this.collide(this.cur.m, this.cur.x, y + 1)) y++
    return y
  }
  private grounded() { return !!this.cur && this.collide(this.cur.m, this.cur.x, this.cur.y + 1) }
  stackHeight(): number {
    for (let y = 0; y < this.rows; y++) if (this.board[y].some(Boolean)) return this.rows - y
    return 0
  }

  private spawn(given?: Shape) {
    let s = given
    if (!s) { s = this.queue.shift()!; this.shown.shift(); this.fillQueue() }
    this.pieceNo++
    let m = toMatrix(s)
    const r = this.rules
    if (r.hangoverEvery && this.pieceNo % r.hangoverEvery === 0) m = rotate(m, Math.random() < 0.5 ? 1 : -1)
    const top = m.findIndex(row => row.some(Boolean))
    let x = Math.floor((this.cols - m.length) / 2)
    if (r.committeeEvery && this.pieceNo % r.committeeEvery === 0) {
      const options: number[] = []
      for (let cx = -2; cx < this.cols; cx++) if (!this.collide(m, cx, -top)) options.push(cx)
      if (options.length) x = options[Math.floor(Math.random() * options.length)]
    }
    this.cur = { s, m, x, y: -top }
    this.swapped = r.swapLR > 0 && Math.random() < r.swapLR
    this.lead = !r.collector && r.upgrades[s] === 'lead'
    this.lockTimer = 0
    this.resets = 0
    this.lastRot = false
    this.gravAcc = 0
    if (this.collide(m, x, -top)) this.topOut(s)
  }

  private topOut(respawn?: Shape) {
    if (this.amnesty > 0) {
      this.amnesty--
      this.amnestyUsed++
      this.rows += 5
      for (let i = 0; i < 5; i++) this.board.unshift(emptyRow(this.cols))
      this.events.push({ type: 'amnesty' })
      this.canHold = true
      this.spawn(respawn)
      return
    }
    this.end(false, 'topout')
  }

  private pushGarbage() {
    const hole = Math.floor(Math.random() * this.cols)
    this.board.shift()
    const row: (Cell | null)[] = emptyRow(this.cols).map((_, i) => (i === hole ? null : { s: 'G' as Shape }))
    this.board.push(row)
    if (this.cur) while (this.cur.y > -4 && this.collide(this.cur.m, this.cur.x, this.cur.y)) this.cur.y--
  }

  // ------------------------------------------------------------ input
  act(a: Action) {
    if (this.state !== 'play') return
    if (this.rules.inputDelay > 0) this.pending.push({ t: this.clock + this.rules.inputDelay, a })
    else this.exec(a)
  }
  setSoft(on: boolean) { this.soft = on && this.rules.softDrop }
  /** End of the training shift's tour: the shift clock starts running */
  startClock() { this.clockFrozen = false }

  private exec(a: Action) {
    if (this.state !== 'play' || !this.cur) return
    switch (a) {
      case 'left': this.move(this.swapped ? 1 : -1); this.events.push({ type: 'action', a: 'move' }); break
      case 'right': this.move(this.swapped ? -1 : 1); this.events.push({ type: 'action', a: 'move' }); break
      case 'rotcw': this.rot(1); this.events.push({ type: 'action', a: 'rotate' }); break
      case 'rotccw': this.rot(-1); this.events.push({ type: 'action', a: 'rotate' }); break
      case 'hard': this.events.push({ type: 'action', a: 'drop' }); this.hardDrop(); break
      case 'hold': this.doHold(); this.events.push({ type: 'action', a: 'hold' }); break
      case 'burn': this.burn(); break
      default: if (a.startsWith('tool:')) this.useTool(Number(a.slice(5)))
    }
  }
  private touchLock(force = false) {
    if (!this.grounded()) return
    if (force || this.resets < 15) { this.lockTimer = 0; this.resets++ }
  }
  private move(dx: number) {
    const c = this.cur!
    if (!this.collide(c.m, c.x + dx, c.y)) { c.x += dx; this.lastRot = false; this.touchLock() }
  }
  private rot(dir: 1 | -1) {
    const c = this.cur!
    if (c.s === 'O' || c.s === 'BOMB') return
    const m = rotate(c.m, dir)
    for (const [kx, ky] of KICKS) {
      if (!this.collide(m, c.x + kx, c.y + ky)) {
        c.m = m; c.x += kx; c.y += ky; this.lastRot = true
        this.touchLock(this.rules.infiniteSpin)
        return
      }
    }
  }
  private hardDrop() {
    const c = this.cur!
    let d = 0
    while (!this.collide(c.m, c.x, c.y + 1)) { c.y++; d++ }
    if (d) { this.lastRot = false; this.hardRows += d }
    this.lock()
  }
  private doHold() {
    if (!this.rules.hold || !this.canHold || !this.cur || this.cur.s === 'BOMB') return
    this.canHold = false
    const s = this.cur.s
    if (this.hold) { const h = this.hold; this.hold = s; this.spawn(h) } else { this.hold = s; this.spawn() }
  }
  private burn() {
    if (this.burns <= 0 || !this.cur) return
    this.burns--
    this.events.push({ type: 'burn' })
    this.spawn()
  }

  useTool(i: number): boolean {
    if (this.state !== 'play' || !this.cur || i < 0 || i >= this.tools.length) return false
    const id = this.tools[i]
    const c = this.cur
    switch (id) {
      case 'dynamite': {
        const cell = this.cells(c).find(([, y]) => y >= 0) ?? this.cells(c)[0]
        this.cur = { s: 'BOMB', m: [[1]], x: cell[0], y: cell[1] }
        this.lockTimer = 0
        break
      }
      case 'sickle':
        this.board.pop(); this.board.unshift(emptyRow(this.cols)); break
      case 'crane': {
        const m = toMatrix('I')
        const k = KICKS.find(([kx, ky]) => !this.collide(m, c.x + kx, c.y + ky))
        if (!k) return false
        this.cur = { s: 'I', m, x: c.x + k[0], y: c.y + k[1] }
        break
      }
      case 'hammer': {
        const xs = [...new Set(this.cells(c).map(([x]) => x))]
        xs.forEach(x => { for (let y = 0; y < this.rows; y++) if (this.board[y][x]) { this.board[y][x] = null; break } })
        break
      }
      case 'wrecking': {
        const top = this.board.findIndex(r => r.some(Boolean))
        if (top < 0) return false
        for (let y = top; y < Math.min(this.rows, top + 2); y++) this.board[y] = emptyRow(this.cols)
        break
      }
      case 'timecard': this.timeLeft += 15000; this.shiftMs += 15000; break
      case 'ration': this.burns += 1; break
      case 'redflag': this.redFlag = true; break
    }
    this.tools.splice(i, 1)
    this.events.push({ type: 'tool', id })
    return true
  }

  // ------------------------------------------------------------ loop
  update(dt: number) {
    this.clock += dt
    if (this.state === 'countdown') { this.countdown -= dt; if (this.countdown <= 0) this.state = 'play'; return }
    if (this.state !== 'play' || !this.cur) return
    if (this.pending.length) {
      const due = this.pending.filter(p => p.t <= this.clock)
      this.pending = this.pending.filter(p => p.t > this.clock)
      due.forEach(p => this.exec(p.a))
      if (this.state !== 'play' || !this.cur) return
    }
    const r = this.rules
    if (!this.clockFrozen) {
      this.timeLeft -= dt
      if (this.timeLeft <= 0) { this.timeLeft = 0; return this.end(this.score >= r.target, 'whistle') }
    }
    const mul = r.gravityMul * (this.timeLeft <= LATE_SEC * 1000 ? r.gravityMulLate : 1) * (this.lead ? 2 : 1)
    let interval = gravityMs(r.gravity) / mul
    if (this.soft) interval = Math.min(interval, 30)
    if (this.grounded()) {
      this.gravAcc = 0
      this.lockTimer += dt
      if (this.lockTimer >= r.lockDelay) this.lock()
    } else {
      this.gravAcc += dt
      while (this.gravAcc >= interval && this.cur && !this.grounded()) { this.gravAcc -= interval; this.cur.y++ }
    }
  }

  // ------------------------------------------------------------ locking & scoring
  private lock() {
    const p = this.cur!
    const r = this.rules
    if (p.s === 'BOMB') {
      for (let y = p.y - 1; y <= p.y + 1; y++) for (let x = p.x - 1; x <= p.x + 1; x++) {
        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) this.board[y][x] = null
      }
      this.used++
      this.events.push({ type: 'boom' })
      return this.afterLock(false)
    }
    let tspin = false
    if (p.s === 'T' && this.lastRot && r.tspin) {
      let k = 0
      for (const [cx, cy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
        const X = p.x + cx, Y = p.y + cy
        if (X < 0 || X >= this.cols || Y >= this.rows || (Y >= 0 && this.board[Y][X])) k++
      }
      tspin = k >= 3
    }
    let lockOut = false
    for (const [X, Y] of this.cells(p)) {
      if (Y < 0) { lockOut = true; continue }
      this.board[Y][X] = {
        s: p.s,
        up: r.collector ? undefined : r.upgrades[p.s],
        paint: r.paints[p.s],
        grey: r.monolith || undefined,
        hidden: r.censorShape === p.s || undefined,
      }
    }
    this.used++
    this.events.push({ type: 'lock' })
    const full: number[] = []
    for (let y = 0; y < this.rows; y++) if (this.board[y].every(Boolean)) full.push(y)
    if (full.length) this.clearRows(full, tspin)
    else { if (this.chain > 0) this.stats.comboBreaks++; this.chain = 0 }
    if (r.risingEvery && this.used % r.risingEvery === 0) this.pushGarbage()
    this.afterLock(lockOut)
  }

  private afterLock(lockOut: boolean) {
    if (this.state !== 'play') return
    if (!this.quotaMet && this.score >= this.rules.target) { this.quotaMet = true; this.events.push({ type: 'quota' }) }
    if (lockOut) { this.canHold = true; return this.topOut() }
    this.canHold = true
    this.spawn()
  }

  private colorKey(c: Cell): string { return c.grey ? 'grey' : c.paint ?? c.s }

  private clearRows(full: number[], tspin: boolean) {
    const r = this.rules
    const lines = full.map(y => this.board[y] as Cell[])
    const n = lines.length
    const cleared = lines.flat()
    this.board = this.board.filter((_, y) => !full.includes(y))
    while (this.board.length < this.rows) this.board.unshift(emptyRow(this.cols))
    const perfect = this.board.every(row => row.every(c => !c))
    this.chain++

    // which clear types qualify; the best one counts
    const cands: ClearId[] = [(['single', 'double', 'triple', 'tetris', 'pentris'] as ClearId[])[Math.min(n, 5) - 1]]
    if (tspin) cands.push((['tspin1', 'tspin2', 'tspin3'] as ClearId[])[Math.min(n, 3) - 1])
    if (!r.monolith) {
      const wild = (c: Cell) => !r.collector && c.up === 'wild'
      const isMono = (row: Cell[]) => {
        if (row.some(c => c.s === 'G' || c.grey)) return false
        const keys = new Set(row.filter(c => !wild(c)).map(c => this.colorKey(c)))
        return keys.size <= 1
      }
      const monoN = lines.filter(isMono).length
      if (monoN) cands.push('mono')
      if (n >= 4 && monoN === n) cands.push('monotetris')
      if (lines.some(row => {
        if (row.some(c => c.s === 'G' || c.grey)) return false
        const keys = new Set(row.filter(c => !wild(c)).map(c => this.colorKey(c)))
        return keys.size + row.filter(wild).length >= 7
      })) cands.push('rainbow')
    }
    const value = (id: ClearId) => { const b = clearBase(id, this.levels[id] ?? 1); return b.chips * b.mult }
    let best = cands[0]
    cands.forEach(c => { if (value(c) > value(best)) best = c })
    const def = CLEARS[best]

    const finish = (score: number, s: ScoreCtx | null, taxed: boolean) => {
      this.score += score
      this.stats.clears.push(best)
      if (best === 'tetris' || best === 'pentris' || best === 'monotetris') this.stats.tetrises++
      if (best === 'single') this.stats.singles++
      if (best === 'tspin3') this.stats.tspin3++
      if (perfect) this.stats.perfects++
      this.stats.bestClear = Math.max(this.stats.bestClear, score)
      for (const inst of this.brigade) COMRADE_BY[inst.id].onClear?.(best, inst)
      this.flashRows = full
      this.lastClearAt = this.clock
      if (r.blackout) this.blackoutUntil = this.clock + 1000
      const fired = s ? [...new Set(s.steps.map(st => st.uid).filter((u): u is string => !!u))] : []
      this.events.push({ type: 'clear', rows: full, colors: lines.map(row => row.map(c => Round.cellColor(c))), chain: this.chain })
      this.events.push({ type: 'score', name: def.name, chips: s ? s.chips : 0, mult: s ? +s.mult.toFixed(2) : 0, score, steps: s ? s.steps : [], lines: n, perfect, taxed, fired })
    }

    if (r.taxSmall && (best === 'single' || best === 'double')) {
      this.lastHard = false
      this.hardRows = 0
      return finish(0, null, true)
    }

    const base = r.egal ? clearBase('double', this.levels.double ?? 1) : clearBase(best, this.levels[best] ?? 1)
    const lvl = this.levels[best] ?? 1
    const s: ScoreCtx = {
      clear: best, lines: n, chips: base.chips, mult: base.mult, steps: [], cleared, board: this.board,
      chain: this.chain, pentaHit: cleared.some(c => isPenta(c.s)), gravity: r.gravity,
      secLeft: this.timeLeft / 1000, money: this.money,
      banes: this.brigade.filter(hasBane).length, hardDropRows: this.hardRows,
    }
    s.steps.push({ label: `${def.name}${lvl > 1 ? ` lvl ${lvl}` : ''}${r.egal ? ' (Egalitarian Pay)' : ''}`, value: `${base.chips} × ${base.mult}` })
    // cells
    let cellChips = 0, glass = 0, zealous = 0, lucky = 0
    for (const c of cleared) {
      cellChips += c.s === 'G' ? (r.garbageZero ? 0 : 1) : isPenta(c.s) ? 2 : 1
      if (r.collector || !c.up) continue
      if (c.up === 'reinforced') cellChips += 6
      if (c.up === 'lead') cellChips += 10
      if (c.up === 'zealous') zealous++
      if (c.up === 'gold') this.stats.gold++
      if (c.up === 'glass') glass++
      if (c.up === 'lucky') {
        if (Math.random() < 0.2) lucky += 20
        if (Math.random() < 1 / 15) this.stats.luckyMoney += 20
      }
    }
    s.chips += cellChips
    s.steps.push({ label: `${cleared.length} cells`, value: `+${cellChips} bricks` })
    if (zealous) { s.mult += zealous; s.steps.push({ label: 'Zealous cells', value: `+${zealous} zeal` }) }
    if (lucky) { s.mult += lucky; s.steps.push({ label: 'Lucky!', value: `+${lucky} zeal` }) }
    if (this.chain > 1) { s.mult += this.chain - 1; s.steps.push({ label: `Combo ×${this.chain}`, value: `+${this.chain - 1} zeal` }) }
    if (glass) { const f = Math.pow(1.25, glass); s.mult *= f; s.steps.push({ label: 'Glass', value: `×${f.toFixed(2)} zeal` }) }
    if (!r.collector) {
      const steel = this.board.flat().filter(c => c && c.up === 'steel').length
      if (steel) { const f = Math.pow(1.1, steel); s.mult *= f; s.steps.push({ label: `${steel} steel cells`, value: `×${f.toFixed(2)} zeal` }) }
    }
    // the brigade, left to right
    this.brigade.forEach((inst, i) => {
      const d = COMRADE_BY[inst.id]
      if (d.id === 'babushka') {
        const right = this.brigade[i + 1]
        if (right && right.id !== 'babushka') COMRADE_BY[right.id].score?.(s, inst)
      } else d.score?.(s, inst)
      if (hasBane(inst) && d.bane) BANES[d.bane].score?.(s, inst)
    })
    const hard = !!def.hard
    if (hard && this.lastHard) { s.mult *= 1.5; s.steps.push({ label: 'Back-to-back', value: '×1.5 zeal' }) }
    this.lastHard = hard
    if (perfect) { s.mult *= 3; s.steps.push({ label: 'Perfect clear', value: '×3 zeal' }) }
    if (this.redFlag) { s.mult *= 2; this.redFlag = false; s.steps.push({ label: 'Red Flag', value: '×2 zeal' }) }
    s.mult = Math.max(0, Math.round(s.mult * 100) / 100)
    s.chips = Math.max(0, Math.round(s.chips))
    if (glass && Math.random() < 0.25) {
      const shape = cleared.find(c => c.up === 'glass')!.s
      this.stats.shattered.push(shape)
      this.events.push({ type: 'shatter', shape })
    }
    this.hardRows = 0
    finish(Math.round(s.chips * s.mult), s, false)
  }

  private end(passed: boolean, reason: EndReason) {
    if (this.state === 'over') return
    this.state = 'over'
    this.result = {
      passed: passed || this.score >= this.rules.target,
      reason,
      score: this.score,
      over: this.rules.target > 0 ? this.score / this.rules.target : 1,
      board: this.board,
      rows: this.rows,
      amnesty: this.amnesty,
      amnestyUsed: this.amnestyUsed,
      tools: this.tools,
      stats: this.stats,
    }
    this.events.push({ type: 'end', passed: this.result.passed, reason })
  }

  /** Colour to draw a cell with */
  static cellColor(c: Cell): string {
    if (c.grey) return '#6b6e80'
    return c.paint ? ({ ochre: '#d9a63a', blue: '#2f6bd6', red: '#d8332b', black: '#34343f' } as const)[c.paint] : SHAPES[c.s].color
  }
}
