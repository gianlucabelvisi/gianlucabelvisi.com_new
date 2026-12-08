/** Canvas drawing for the board and the little piece previews. Pixel bevels, a CRT glow and the upgrade marks. */
import { SHAPES, shade, toMatrix, type Shape } from './pieces'
import { Round } from './engine'
import type { Cell, Upgrade } from './types'
import type { Motion } from './motion'

export function drawCell(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, alpha = 1) {
  const b = Math.max(2, Math.round(s * 0.14))
  ctx.globalAlpha = alpha
  ctx.fillStyle = col
  ctx.fillRect(x, y, s, s)
  ctx.fillStyle = shade(col, 45)
  ctx.fillRect(x, y, s, b)
  ctx.fillRect(x, y, b, s)
  ctx.fillStyle = shade(col, -55)
  ctx.fillRect(x, y + s - b, s, b)
  ctx.fillRect(x + s - b, y, b, s)
  ctx.globalAlpha = 1
}

function drawUpgrade(ctx: CanvasRenderingContext2D, up: Upgrade, x: number, y: number, s: number) {
  const m = s / 2
  ctx.save()
  switch (up) {
    case 'reinforced':
      ctx.fillStyle = '#00000055'
      ctx.fillRect(x + 3, y + m - 1, s - 6, 2)
      ctx.fillRect(x + m - 1, y + 3, 2, m - 3)
      break
    case 'zealous':
      ctx.fillStyle = '#e2382f'
      ctx.beginPath(); ctx.arc(x + m, y + m, s * 0.18, 0, 7); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.fillRect(x + m - 1, y + m - 1, 2, 2)
      break
    case 'lucky':
      ctx.fillStyle = '#5bbf6a'
      ctx.beginPath(); ctx.arc(x + m, y + m, s * 0.16, 0, 7); ctx.fill()
      break
    case 'glass':
      ctx.fillStyle = '#ffffff55'
      ctx.beginPath(); ctx.moveTo(x + 3, y + s - 6); ctx.lineTo(x + s - 6, y + 3); ctx.lineTo(x + s - 3, y + 6); ctx.lineTo(x + 6, y + s - 3); ctx.fill()
      break
    case 'steel':
      ctx.strokeStyle = '#d6d9e4'; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, s - 4, s - 4)
      break
    case 'gold':
      ctx.strokeStyle = '#f0b429'; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, s - 4, s - 4)
      break
    case 'lead':
      ctx.fillStyle = '#00000066'
      for (let i = -s; i < s; i += 5) { ctx.fillRect(x + Math.max(0, i), y + Math.max(0, -i), 1.5, 1.5) }
      ctx.fillStyle = '#22222299'; ctx.fillRect(x + 3, y + 3, s - 6, s - 6)
      break
    case 'wild': {
      const cols = ['#e2382f', '#f0b429', '#5bbf6a', '#3d6fd9']
      cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 4 + i * ((s - 8) / 4), y + m - 2, (s - 8) / 4, 4) })
      break
    }
  }
  ctx.restore()
}

export function drawBoardCell(ctx: CanvasRenderingContext2D, c: Cell, x: number, y: number, s: number) {
  if (c.hidden) { ctx.strokeStyle = '#ffffff10'; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1); return }
  drawCell(ctx, x, y, s - 1, Round.cellColor(c))
  if (c.up && !c.grey) drawUpgrade(ctx, c.up, x, y, s - 1)
}

export function drawBoard(ctx: CanvasRenderingContext2D, g: Round, cs: number, mo?: Motion) {
  const W = g.cols * cs, H = g.rows * cs
  ctx.fillStyle = '#0b0c15'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  if (mo?.thud) ctx.translate(0, mo.thud)
  ctx.strokeStyle = '#1b1d2d'
  ctx.lineWidth = 1
  for (let x = 1; x < g.cols; x++) { ctx.beginPath(); ctx.moveTo(x * cs + 0.5, 0); ctx.lineTo(x * cs + 0.5, H); ctx.stroke() }
  for (let y = 1; y < g.rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * cs + 0.5); ctx.lineTo(W, y * cs + 0.5); ctx.stroke() }
  if (g.state === 'play' && !g.clockFrozen && g.timeLeft <= 10000) { ctx.fillStyle = '#e2382f12'; ctx.fillRect(0, 0, W, H) }
  // danger line near the top
  ctx.fillStyle = '#e2382f33'
  ctx.fillRect(0, 2 * cs - 1, W, 1)

  // hard-drop streaks: a fading trail down the columns the piece fell through
  mo?.streaks.forEach(st => {
    const a = 0.32 * (1 - st.t / 220)
    st.cols.forEach(x => {
      const grad = ctx.createLinearGradient(0, st.top * cs, 0, (st.bottom + 1) * cs)
      grad.addColorStop(0, 'rgba(255,255,255,0)')
      grad.addColorStop(1, hexA(st.color, a))
      ctx.fillStyle = grad
      ctx.fillRect(x * cs + cs * 0.15, st.top * cs, cs * 0.7, (st.bottom + 1 - st.top) * cs)
    })
  })

  // the stack: rows still falling after a clear are drawn higher; just-landed cells squash and glow
  g.board.forEach((row, y) => {
    const lift = mo?.rowLift[y] ?? 0
    row.forEach((c, x) => {
      if (!c) return
      const sq = mo ? mo.squashAt(x, y) : 1
      const py = (y - lift) * cs
      if (sq !== 1) {
        ctx.save()
        ctx.translate(x * cs, py + cs)
        ctx.scale(1 + (1 - sq) * 0.5, sq)
        drawBoardCell(ctx, c, -(1 - sq) * 0.25 * cs, -cs, cs)
        ctx.restore()
      } else drawBoardCell(ctx, c, x * cs, py, cs)
      const glow = mo ? mo.glowAt(x, y) : 0
      if (glow > 0) { ctx.fillStyle = `rgba(255,250,235,${glow})`; ctx.fillRect(x * cs, py, cs - 1, cs - 1) }
    })
  })

  if (g.cur && g.state !== 'over') {
    const p = g.cur
    if (g.rules.ghost && p.s !== 'BOMB') {
      const gy = g.ghostY()
      ctx.strokeStyle = SHAPES[p.s].color
      ctx.globalAlpha = 0.45
      ctx.lineWidth = 2
      g.cells({ ...p, y: gy }).forEach(([x, y]) => { if (y >= 0) ctx.strokeRect(x * cs + 2, y * cs + 2, cs - 5, cs - 5) })
      ctx.globalAlpha = 1
    }
    // the falling piece glides: drawn at the motion layer's position, turning around its centre
    const ox = mo ? mo.px : p.x, oy = mo ? mo.py : p.y
    const n = p.m.length, half = n / 2
    ctx.save()
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip()
    ctx.translate((ox + half) * cs, (oy + half) * cs)
    if (mo?.turn) ctx.rotate(-mo.turn)
    p.m.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return
      const x = (c - half) * cs, y = (r - half) * cs
      if (p.s === 'BOMB') {
        const m = cs / 2
        ctx.fillStyle = '#2a2a33'; ctx.beginPath(); ctx.arc(x + m, y + m + 2, m - 3, 0, 7); ctx.fill()
        ctx.fillStyle = '#565a74'; ctx.fillRect(x + m - 2, y + 3, 4, 4)
        ctx.fillStyle = (g.clock / 120 | 0) % 2 ? '#f0b429' : '#e2382f'; ctx.fillRect(x + m + 1, y, 3, 3)
      } else {
        const cell: Cell = { s: p.s, up: g.rules.collector ? undefined : g.rules.upgrades[p.s], paint: g.rules.paints[p.s], grey: g.rules.monolith || undefined }
        drawBoardCell(ctx, cell, x, y, cs)
      }
    }))
    ctx.restore()
  }
  // line clear flash, brighter for bigger clears
  if (mo) {
    mo.flashes.forEach(f => {
      const k = f.t / 320
      ctx.fillStyle = `rgba(255,244,214,${(0.55 + 0.4 * f.power) * (1 - k)})`
      f.rows.forEach(y => { const grow = cs * 0.5 * k * (1 + f.power); ctx.fillRect(-grow, y * cs - grow / 2, W + grow * 2, cs + grow) })
    })
    // shards from the cleared lines
    mo.shards.forEach(sh => {
      ctx.save()
      ctx.globalAlpha = Math.min(1, sh.life / 300)
      ctx.translate(sh.x * cs, sh.y * cs)
      ctx.rotate(sh.r)
      const sz = sh.size * cs
      ctx.fillStyle = sh.color
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz)
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.25)
      ctx.restore()
    })
  } else {
    const since = g.clock - g.lastClearAt
    if (since < 220) {
      ctx.fillStyle = `rgba(255,240,210,${0.7 * (1 - since / 220)})`
      g.flashRows.forEach(y => ctx.fillRect(0, y * cs, W, cs))
    }
  }
  ctx.restore()
  if (g.clock < g.blackoutUntil) {
    ctx.fillStyle = 'rgba(5,5,10,0.93)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#efe5cf55'
    ctx.font = `700 ${Math.round(cs * 0.6)}px ui-monospace, Menlo, monospace`
    ctx.textAlign = 'center'
    ctx.fillText('POWER CUT', W / 2, H / 2)
  }
}

/** '#rrggbb' + alpha → rgba() */
function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1, 7), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export function drawMini(ctx: CanvasRenderingContext2D, s: Shape, cx: number, cy: number, size: number, cellOf?: (s: Shape) => Cell) {
  const m = toMatrix(s)
  const cells: [number, number][] = []
  m.forEach((r, y) => r.forEach((v, x) => { if (v) cells.push([x, y]) }))
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1])
  const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1
  const ox = cx - (w * size) / 2 - Math.min(...xs) * size
  const oy = cy - (h * size) / 2 - Math.min(...ys) * size
  cells.forEach(([x, y]) => {
    const c = cellOf ? cellOf(s) : { s }
    drawBoardCell(ctx, { ...c, hidden: false }, ox + x * size, oy + y * size, size)
  })
}
