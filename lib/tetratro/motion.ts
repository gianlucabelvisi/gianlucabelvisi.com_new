/**
 * Motion: how the board *looks* between engine ticks. The engine stays a strict grid (so T-Spins, kicks and
 * lock delay behave like Tetris); this layer eases everything the eye sees:
 * the falling piece glides between rows, slides and turns with a short ease, lands with a squash,
 * hard drops leave a streak, cleared lines burst into shards and the rows above fall into place.
 * No drawing here, so the 2D canvas today and the three.js board later can share it.
 */
import type { GameEvent } from './engine'

export interface Shard { x: number; y: number; vx: number; vy: number; r: number; vr: number; size: number; color: string; life: number; max: number }
export interface Streak { cols: number[]; top: number; bottom: number; color: string; t: number }
export interface Landing { cells: [number, number][]; t: number; power: number }

const ease = (cur: number, target: number, dt: number, ms: number) => cur + (target - cur) * (1 - Math.exp(-dt / ms))

export class Motion {
  /** drawn piece position in cells (floats) and turn left to animate (radians, eases to 0) */
  px = 0
  py = 0
  turn = 0
  private piece = -1
  /** per board row, how many cells above its real place it is still drawn (rows falling after a clear) */
  rowLift: number[] = []
  /** board nudge in px: a thud on hard drops, a kick on big clears */
  thud = 0
  shards: Shard[] = []
  streaks: Streak[] = []
  landings: Landing[] = []
  /** cleared rows flashing, in their old positions */
  flashes: { rows: number[]; t: number; power: number }[] = []

  /** Follow the engine's falling piece. Call every frame before drawing. */
  follow(pieceNo: number, x: number, y: number, frac: number, dt: number) {
    const ty = y + frac
    if (pieceNo !== this.piece) { this.piece = pieceNo; this.px = x; this.py = ty; this.turn = 0; return }
    this.px = ease(this.px, x, dt, 28)
    // falling is driven by the engine's own timer, so it is already smooth; only catch up on kicks and soft drop
    this.py = Math.abs(ty - this.py) > 1.5 ? ty : ease(this.py, ty, dt, 22)
    this.turn = ease(this.turn, 0, dt, 38)
  }
  rotated(dir: number) { this.turn += dir * (Math.PI / 2) }

  /** React to engine events (lock, clear) */
  event(ev: GameEvent, rows: number) {
    if (ev.type === 'lock') {
      const fall = ev.hard ? Math.max(0, Math.min(...ev.cells.map(c => c[1])) - ev.from) : 0
      this.landings.push({ cells: ev.cells, t: 0, power: ev.hard ? Math.min(1, 0.4 + fall / 14) : 0.35 })
      if (ev.hard && fall > 0) {
        const cols = [...new Set(ev.cells.map(c => c[0]))]
        this.streaks.push({ cols, top: ev.from, bottom: Math.max(...ev.cells.map(c => c[1])), color: ev.color, t: 0 })
        this.thud = Math.min(6, 1.5 + fall * 0.35)
      }
    }
    if (ev.type === 'turn') this.rotated(ev.dir)
    if (ev.type === 'clear') {
      this.landings = []
      const power = Math.min(1, ev.rows.length / 4)
      this.flashes.push({ rows: ev.rows, t: 0, power })
      // every cleared cell becomes a shard flying out from the line's centre
      ev.rows.forEach((y, ri) => ev.colors[ri].forEach((color, x) => {
        const cx = ev.colors[ri].length / 2
        const dir = (x + 0.5 - cx) / cx
        for (let k = 0; k < 2; k++) {
          const max = 600 + Math.random() * 500
          this.shards.push({
            x: x + 0.5, y: y + 0.5, vx: dir * (0.004 + Math.random() * 0.006) * (1 + power) + (Math.random() - 0.5) * 0.004,
            vy: -(0.006 + Math.random() * 0.01) * (1 + power), r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.02,
            size: 0.35 + Math.random() * 0.3, color, life: max, max,
          })
        }
      }))
      if (this.shards.length > 700) this.shards.splice(0, this.shards.length - 700)
      // rows above the cleared ones are drawn where they were and fall into place
      const cleared = [...ev.rows].sort((a, b) => a - b)
      const lift: number[] = Array(rows).fill(0)
      for (let r = 0; r < rows; r++) {
        if (cleared.includes(r)) continue
        const below = cleared.filter(c => c > r).length
        const ny = r + below
        if (ny < rows) lift[ny] = below
      }
      this.rowLift = lift.map((v, i) => Math.max(v, this.rowLift[i] ?? 0))
      this.thud = Math.max(this.thud, 2 + 4 * power)
    }
  }

  /** Advance the animations by dt ms (runs during the score freeze too: the burst plays while the world waits) */
  tick(dt: number) {
    const fall = dt / 90
    this.rowLift = this.rowLift.map(v => (v > 0 ? Math.max(0, v - fall * (0.6 + v * 0.5)) : 0))
    this.thud = ease(this.thud, 0, dt, 60)
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i]
      s.life -= dt
      if (s.life <= 0) { this.shards.splice(i, 1); continue }
      s.vy += 0.00003 * dt
      s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt
    }
    this.streaks = this.streaks.filter(s => (s.t += dt) < 220)
    this.landings = this.landings.filter(l => (l.t += dt) < 260)
    this.flashes = this.flashes.filter(f => (f.t += dt) < 320)
  }

  /** Squash factor for a just-landed cell (1 = normal); a quick dip and spring back */
  squashAt(x: number, y: number): number {
    for (const l of this.landings) {
      if (l.cells.some(c => c[0] === x && c[1] === y)) {
        const k = l.t / 260
        return 1 - l.power * 0.22 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k)
      }
    }
    return 1
  }
  /** White glow on a just-landed cell (0..1) */
  glowAt(x: number, y: number): number {
    for (const l of this.landings) if (l.cells.some(c => c[0] === x && c[1] === y)) return (1 - l.t / 260) * 0.55
    return 0
  }
}
