/**
 * The board in three.js. Blocks are real lit boxes wearing the same pixel-bevel sprite texture as the 2D
 * board, so the game keeps its pixel look but gains depth, light, glow and camera motion.
 * It only draws: the engine decides, the motion layer (motion.ts) eases. One instance per cell, so even a full
 * board plus hundreds of shards is a handful of draw calls.
 */
import * as THREE from 'three'
import type { Round } from './engine'
import type { Motion } from './motion'
import type { Cell, Upgrade } from './types'
import { SHAPES } from './pieces'

const MAX_CELLS = 16 * 32
const MAX_SHARDS = 800
const UPGRADES: Upgrade[] = ['reinforced', 'zealous', 'lucky', 'glass', 'steel', 'gold', 'lead', 'wild']

/** The block sprite: a 16×16 pixel bevel in greys, tinted per instance */
function blockTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 16
  const x = c.getContext('2d')!
  x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, 16, 16)
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 16, 2); x.fillRect(0, 0, 2, 16)
  x.fillStyle = '#6e6e6e'; x.fillRect(0, 14, 16, 2); x.fillRect(14, 0, 2, 16)
  x.fillStyle = '#e4e4e4'; x.fillRect(3, 3, 3, 2)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** One small sprite per shape upgrade, drawn on top of the block (same marks as the 2D board) */
function upgradeTexture(up: Upgrade): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const x = c.getContext('2d')!
  const s = 32, m = 16
  switch (up) {
    case 'reinforced': x.fillStyle = '#00000066'; x.fillRect(5, m - 2, s - 10, 4); x.fillRect(m - 2, 5, 4, m - 5); break
    case 'zealous': x.fillStyle = '#e2382f'; x.beginPath(); x.arc(m, m, 6, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(m - 2, m - 2, 4, 4); break
    case 'lucky': x.fillStyle = '#5bbf6a'; x.beginPath(); x.arc(m, m, 5, 0, 7); x.fill(); break
    case 'glass': x.fillStyle = '#ffffff77'; x.beginPath(); x.moveTo(5, s - 10); x.lineTo(s - 10, 5); x.lineTo(s - 5, 10); x.lineTo(10, s - 5); x.fill(); break
    case 'steel': x.strokeStyle = '#e6e9f2'; x.lineWidth = 3; x.strokeRect(4, 4, s - 8, s - 8); break
    case 'gold': x.strokeStyle = '#f0b429'; x.lineWidth = 5; x.strokeRect(4, 4, s - 8, s - 8); break
    case 'lead': x.fillStyle = '#222222aa'; x.fillRect(6, 6, s - 12, s - 12); break
    case 'wild': ['#e2382f', '#f0b429', '#5bbf6a', '#3d6fd9'].forEach((col, i) => { x.fillStyle = col; x.fillRect(6 + i * 5, m - 3, 5, 6) }); break
  }
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace
  return t
}

function gridTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const x = c.getContext('2d')!
  x.fillStyle = '#0b0c15'; x.fillRect(0, 0, 32, 32)
  x.fillStyle = '#1b1d2d'; x.fillRect(0, 0, 32, 1); x.fillRect(0, 0, 1, 32)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace
  return t
}

function streakTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 4; c.height = 64
  const x = c.getContext('2d')!
  const g = x.createLinearGradient(0, 0, 0, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 4, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

let webglOk: boolean | null = null
/** Can this browser draw WebGL? Checked once; the test context is released straight away (browsers cap live contexts) */
export function webglAvailable(): boolean {
  if (webglOk !== null) return webglOk
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    webglOk = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { webglOk = false }
  return webglOk
}

export class Board3D {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(20, 0.5, 1, 400)
  private stack: THREE.InstancedMesh
  private piece: THREE.InstancedMesh
  private pieceGroup = new THREE.Group()
  private ghost: THREE.InstancedMesh
  private shards: THREE.InstancedMesh
  private marks = new Map<Upgrade, THREE.InstancedMesh>()
  private pieceMarks = new Map<Upgrade, THREE.InstancedMesh>()
  private well: THREE.Mesh
  private danger: THREE.Mesh
  private flashes: THREE.Mesh[] = []
  private streaks: THREE.Mesh[] = []
  private blackout: THREE.Mesh
  private tmp = new THREE.Object3D()
  private col = new THREE.Color()
  private white = new THREE.Color('#fff8e8')
  private cols = 10
  private rows = 20
  private time = 0
  private disposables: { dispose: () => void }[] = []

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor('#0b0c15')
    const blockTex = blockTexture()
    const box = new THREE.BoxGeometry(0.94, 0.94, 0.6)
    const blockMat = new THREE.MeshLambertMaterial({ map: blockTex })
    this.stack = new THREE.InstancedMesh(box, blockMat, MAX_CELLS)
    this.piece = new THREE.InstancedMesh(box, blockMat, 32)
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false })
    this.ghost = new THREE.InstancedMesh(box, ghostMat, 32)
    const shardGeo = new THREE.BoxGeometry(1, 1, 0.5)
    this.shards = new THREE.InstancedMesh(shardGeo, new THREE.MeshLambertMaterial({ map: blockTex }), MAX_SHARDS)
    for (const m of [this.stack, this.piece, this.ghost, this.shards]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0 }
    // instance colours need a first write to exist
    this.stack.setColorAt(0, this.col); this.piece.setColorAt(0, this.col); this.ghost.setColorAt(0, this.col); this.shards.setColorAt(0, this.col)
    const markGeo = new THREE.PlaneGeometry(0.94, 0.94)
    for (const up of UPGRADES) {
      const tex = upgradeTexture(up)
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      const a = new THREE.InstancedMesh(markGeo, mat, MAX_CELLS); a.count = 0; a.frustumCulled = false
      const b = new THREE.InstancedMesh(markGeo, mat, 32); b.count = 0; b.frustumCulled = false
      this.marks.set(up, a); this.pieceMarks.set(up, b)
      this.scene.add(a); this.pieceGroup.add(b)
      this.disposables.push(tex, mat)
    }
    const grid = gridTexture()
    this.well = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: grid }))
    this.danger = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.06), new THREE.MeshBasicMaterial({ color: '#e2382f', transparent: true, opacity: 0.35 }))
    this.blackout = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#05050a', transparent: true, opacity: 0.93, depthTest: false }))
    this.blackout.renderOrder = 10
    this.scene.add(this.well, this.danger, this.stack, this.ghost, this.shards, this.blackout)
    this.pieceGroup.add(this.piece)
    this.scene.add(this.pieceGroup)
    this.scene.add(new THREE.AmbientLight('#ffffff', 1.9))
    const sun = new THREE.DirectionalLight('#fff4e0', 1.3)
    sun.position.set(-4, 8, 10)
    this.scene.add(sun)
    const streakTex = streakTexture()
    for (let i = 0; i < 12; i++) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff4d6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
      f.visible = false; this.flashes.push(f); this.scene.add(f)
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
      s.visible = false; this.streaks.push(s); this.scene.add(s)
    }
    this.disposables.push(blockTex, box, blockMat, ghostMat, shardGeo, markGeo, grid, streakTex)
  }

  /** Size the drawing buffer to the board's pixel size (cs per cell) */
  resize(cols: number, rows: number, cs: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(cols * cs, rows * cs, true)
    if (cols !== this.cols || rows !== this.rows) { this.cols = cols; this.rows = rows }
    this.camera.aspect = cols / rows
    // frame the board: a narrow lens from slightly below, so blocks show a hint of depth but the grid stays readable
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const dist = (rows / 2 + 0.25) / Math.tan(fov / 2)
    this.camera.position.set(cols / 2, rows / 2 - rows * 0.035, dist)
    this.camera.lookAt(cols / 2, rows / 2, 0)
    this.camera.updateProjectionMatrix()
    this.well.scale.set(cols, rows, 1)
    this.well.position.set(cols / 2, rows / 2, -0.32)
    ;(this.well.material as THREE.MeshBasicMaterial).map!.repeat.set(cols, rows)
    this.danger.scale.set(cols, 1, 1)
    this.danger.position.set(cols / 2, rows - 2, -0.3)
    this.blackout.scale.set(cols + 1, rows + 1, 1)
    this.blackout.position.set(cols / 2, rows / 2, 1)
  }

  private cellColor(c: Pick<Cell, 's' | 'paint' | 'grey'>): string {
    if (c.grey) return '#6b6e80'
    if (c.paint) return ({ ochre: '#d9a63a', blue: '#2f6bd6', red: '#d8332b', black: '#34343f' } as const)[c.paint]
    return SHAPES[c.s]?.color ?? '#888'
  }

  render(g: Round, mo: Motion, dt: number) {
    this.time += dt
    const R = this.rows
    const toY = (y: number) => R - y - 0.5
    // late in the shift the well warms up red
    const late = g.state === 'play' && !g.clockFrozen && g.timeLeft <= 10000
    ;(this.well.material as THREE.MeshBasicMaterial).color.set(late ? '#ffd6d2' : '#ffffff')

    // ---- the stack
    let n = 0
    const markCount = new Map<Upgrade, number>()
    UPGRADES.forEach(u => markCount.set(u, 0))
    g.board.forEach((row, y) => {
      const lift = mo.rowLift[y] ?? 0
      row.forEach((c, x) => {
        if (!c || c.hidden || n >= MAX_CELLS) return
        const sq = mo.squashAt(x, y)
        const glow = mo.glowAt(x, y)
        this.tmp.position.set(x + 0.5, toY(y - lift) - (1 - sq) * 0.47, 0)
        this.tmp.rotation.set(0, 0, 0)
        this.tmp.scale.set(1 + (1 - sq) * 0.5, sq, 1)
        this.tmp.updateMatrix()
        this.stack.setMatrixAt(n, this.tmp.matrix)
        this.col.set(this.cellColor(c))
        if (glow > 0) this.col.lerp(this.white, glow)
        this.stack.setColorAt(n, this.col)
        n++
        if (c.up && !c.grey) {
          const m = this.marks.get(c.up)!, k = markCount.get(c.up)!
          this.tmp.position.z = 0.31
          this.tmp.updateMatrix()
          m.setMatrixAt(k, this.tmp.matrix)
          markCount.set(c.up, k + 1)
        }
      })
    })
    this.stack.count = n
    this.stack.instanceMatrix.needsUpdate = true
    if (this.stack.instanceColor) this.stack.instanceColor.needsUpdate = true
    UPGRADES.forEach(u => { const m = this.marks.get(u)!; m.count = markCount.get(u)!; m.instanceMatrix.needsUpdate = true })

    // ---- the falling piece (glides and turns with the motion layer) and its ghost
    const p = g.cur
    const showPiece = !!p && g.state !== 'over'
    this.piece.count = 0; this.ghost.count = 0
    this.pieceMarks.forEach(m => { m.count = 0 })
    if (showPiece && p) {
      const half = p.m.length / 2
      this.pieceGroup.position.set(mo.px + half, R - (mo.py + half), 0)
      this.pieceGroup.rotation.set(0, 0, mo.turn)
      const bomb = p.s === 'BOMB'
      const cell: Cell = { s: p.s, paint: g.rules.paints[p.s], grey: g.rules.monolith || undefined, up: g.rules.collector ? undefined : g.rules.upgrades[p.s] }
      this.col.set(bomb ? ((this.time / 120 | 0) % 2 ? '#e2382f' : '#2a2a33') : this.cellColor(cell))
      let k = 0
      p.m.forEach((row, r) => row.forEach((v, c) => {
        if (!v) return
        this.tmp.position.set(c - half + 0.5, -(r - half + 0.5), 0.02)
        this.tmp.rotation.set(0, 0, 0); this.tmp.scale.set(1, 1, 1)
        this.tmp.updateMatrix()
        this.piece.setMatrixAt(k, this.tmp.matrix)
        this.piece.setColorAt(k, this.col)
        if (cell.up && !cell.grey && !bomb) {
          const m = this.pieceMarks.get(cell.up)!
          this.tmp.position.z = 0.33; this.tmp.updateMatrix()
          m.setMatrixAt(m.count++, this.tmp.matrix)
          m.instanceMatrix.needsUpdate = true
        }
        k++
      }))
      this.piece.count = k
      this.piece.instanceMatrix.needsUpdate = true
      if (this.piece.instanceColor) this.piece.instanceColor.needsUpdate = true
      if (g.rules.ghost && !bomb) {
        const gy = g.ghostY()
        let j = 0
        g.cells({ ...p, y: gy }).forEach(([x, y]) => {
          if (y < 0) return
          this.tmp.position.set(x + 0.5, toY(y), -0.05)
          this.tmp.rotation.set(0, 0, 0); this.tmp.scale.set(0.9, 0.9, 0.4)
          this.tmp.updateMatrix()
          this.ghost.setMatrixAt(j, this.tmp.matrix)
          this.ghost.setColorAt(j, this.col)
          j++
        })
        this.ghost.count = j
        this.ghost.instanceMatrix.needsUpdate = true
        if (this.ghost.instanceColor) this.ghost.instanceColor.needsUpdate = true
      }
    }

    // ---- shards from cleared lines
    let s = 0
    for (const sh of mo.shards) {
      if (s >= MAX_SHARDS) break
      const a = Math.min(1, sh.life / 300)
      this.tmp.position.set(sh.x, R - sh.y, 0.3 + (1 - sh.life / sh.max) * 2)
      this.tmp.rotation.set(sh.r * 0.7, sh.r, sh.r * 0.4)
      this.tmp.scale.setScalar(sh.size * (0.4 + 0.6 * a))
      this.tmp.updateMatrix()
      this.shards.setMatrixAt(s, this.tmp.matrix)
      this.col.set(sh.color)
      this.shards.setColorAt(s, this.col)
      s++
    }
    this.shards.count = s
    this.shards.instanceMatrix.needsUpdate = true
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true

    // ---- flashes on cleared rows, streaks behind hard drops
    let fi = 0
    for (const f of mo.flashes) for (const y of f.rows) {
      const mesh = this.flashes[fi++]
      if (!mesh) break
      const k = f.t / 320
      mesh.visible = true
      mesh.scale.set(this.cols + k * 2 * (1 + f.power), 1 + k * (1 + f.power), 1)
      mesh.position.set(this.cols / 2, toY(y), 0.45)
      ;(mesh.material as THREE.MeshBasicMaterial).opacity = (0.6 + 0.4 * f.power) * (1 - k)
    }
    for (; fi < this.flashes.length; fi++) this.flashes[fi].visible = false
    let si = 0
    for (const st of mo.streaks) for (const x of st.cols) {
      const mesh = this.streaks[si++]
      if (!mesh) break
      const len = st.bottom + 1 - st.top
      mesh.visible = true
      mesh.scale.set(0.7, len, 1)
      mesh.position.set(x + 0.5, R - (st.top + len / 2), -0.1)
      const m = mesh.material as THREE.MeshBasicMaterial
      m.color.set(st.color); m.opacity = 0.55 * (1 - st.t / 220)
      mesh.rotation.z = Math.PI
    }
    for (; si < this.streaks.length; si++) this.streaks[si].visible = false

    // ---- camera: a thud on hard drops and clears, and a slow breath so the board feels alive
    const breath = Math.sin(this.time / 2400) * 0.02
    this.camera.position.x = this.cols / 2 + breath * this.cols * 0.3
    this.camera.position.y = R / 2 - R * 0.035 - mo.thud * 0.03
    this.camera.lookAt(this.cols / 2, R / 2 - mo.thud * 0.015, 0)
    this.blackout.visible = g.clock < g.blackoutUntil
    this.renderer.render(this.scene, this.camera)
  }

  /** Free everything, including the WebGL context itself (otherwise each shift leaks one and the browser starts killing them) */
  dispose() {
    this.disposables.forEach(d => d.dispose())
    this.stack.dispose(); this.piece.dispose(); this.ghost.dispose(); this.shards.dispose()
    this.marks.forEach(m => m.dispose()); this.pieceMarks.forEach(m => m.dispose())
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
