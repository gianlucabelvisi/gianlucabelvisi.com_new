/**
 * Rank & File: the three.js board. Imperative on purpose: React owns the screens, this owns the canvas.
 *
 * World layout: file a…h runs along x (-3.5…3.5), rank 1…8 along z (3.5…-3.5), the camera sits on the
 * rank-1 side. Playing Black spins the whole board group half a turn instead of moving the camera,
 * so picking and highlighting work the same way from both sides. No coordinates are drawn: that's the game.
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type Side = 'w' | 'b'
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type Mark = 'ok' | 'bad' | 'hint' | 'from' | 'to'

export interface MoveToPlay {
  from: string
  to: string
  promotion?: string
  capturedAt?: string
  rook?: { from: string; to: string }
}

export const PALETTE = {
  light: '#ffcf8a',
  dark: '#7b55f0',
  frame: '#251b4d',
  frameTop: '#33266a',
  whiteEdge: '#fff1dc',
  blackEdge: '#ff4d8d',
  glow: '#ff3d81',
  hover: '#2fd2ff',
  ok: '#3fe08a',
  bad: '#ff4545',
  hint: '#3fe08a',
  move: '#ffe14d',
  whitePiece: '#fff6ea',
  blackPiece: '#2b1f4f',
}

const FILES = 'abcdefgh'
const sqX = (sq: string) => FILES.indexOf(sq[0]) - 3.5
const sqZ = (sq: string) => 3.5 - (Number(sq[1]) - 1)
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

interface Tween { start: number; dur: number; step: (p: number) => void; done?: () => void }
interface Particle { mesh: THREE.Mesh; v: THREE.Vector3; life: number; spin: THREE.Vector3 }

/* ------------------------------------------------------------------ pieces */

function lathe(points: [number, number][], segments = 32) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments)
}

const BASE: [number, number][] = [[0, 0], [0.34, 0], [0.35, 0.04], [0.33, 0.08], [0.27, 0.1], [0.25, 0.14]]

function pieceGroup(type: PieceType, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, y = 0, x = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
    return m
  }
  switch (type) {
    case 'p':
      add(lathe([...BASE, [0.17, 0.2], [0.11, 0.36], [0.1, 0.42], [0.17, 0.45], [0.17, 0.48], [0.08, 0.5], [0, 0.5]]))
      add(new THREE.SphereGeometry(0.14, 28, 20), 0.6)
      break
    case 'r':
      add(lathe([...BASE, [0.22, 0.2], [0.2, 0.5], [0.25, 0.54], [0.26, 0.66], [0.17, 0.66], [0.17, 0.62], [0, 0.62]]))
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        const m = add(new THREE.BoxGeometry(0.11, 0.1, 0.13), 0.7, Math.cos(a) * 0.205, Math.sin(a) * 0.205)
        m.rotation.y = -a
      }
      break
    case 'b':
      add(lathe([...BASE, [0.18, 0.2], [0.12, 0.42], [0.11, 0.5], [0.18, 0.52], [0.18, 0.55], [0.09, 0.58], [0, 0.58]]))
      {
        const head = add(new THREE.SphereGeometry(0.15, 28, 20), 0.72)
        head.scale.set(1, 1.35, 1)
        add(new THREE.SphereGeometry(0.055, 16, 12), 0.95)
      }
      break
    case 'q':
      add(lathe([...BASE, [0.2, 0.2], [0.12, 0.5], [0.11, 0.6], [0.2, 0.63], [0.2, 0.66], [0.13, 0.69], [0.2, 0.84], [0.0, 0.8]]))
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        add(new THREE.SphereGeometry(0.04, 12, 10), 0.86, Math.cos(a) * 0.19, Math.sin(a) * 0.19)
      }
      add(new THREE.SphereGeometry(0.07, 18, 14), 0.9)
      break
    case 'k':
      add(lathe([...BASE, [0.21, 0.2], [0.13, 0.52], [0.12, 0.64], [0.21, 0.67], [0.21, 0.7], [0.14, 0.72], [0.18, 0.86], [0, 0.86]]))
      add(new THREE.BoxGeometry(0.07, 0.24, 0.07), 0.98)
      add(new THREE.BoxGeometry(0.2, 0.07, 0.07), 1.0)
      break
    case 'n': {
      add(lathe([...BASE, [0.24, 0.2], [0, 0.2]]))
      const s = new THREE.Shape()
      const pts: [number, number][] = [
        [0.22, 0.17], [0.25, 0.42], [0.2, 0.62], [0.1, 0.8], [0.04, 0.9], [-0.02, 0.82], [-0.16, 0.73], [-0.3, 0.56],
        [-0.34, 0.46], [-0.27, 0.41], [-0.15, 0.45], [-0.05, 0.38], [-0.14, 0.17],
      ]
      s.moveTo(...pts[0])
      for (const p of pts.slice(1)) s.lineTo(...p)
      s.closePath()
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 4 })
      geo.translate(0, 0, -0.1)
      geo.computeVertexNormals()
      add(geo)
      break
    }
  }
  return g
}

/* ------------------------------------------------------------------ board */

export class Board3D {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
  private world = new THREE.Group()
  private tiles = new Map<string, THREE.Mesh>()
  private tileBase = new Map<string, THREE.Color>()
  private marks = new Map<string, Mark>()
  private pieces = new Map<string, THREE.Object3D>()
  private templates = new Map<string, THREE.Group>()
  private mats: Record<Side, THREE.MeshPhysicalMaterial>
  private tweens: Tween[] = []
  private particles: Particle[] = []
  private particleGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07)
  private ring: THREE.Mesh
  private glowSquare: string | null = null
  private hoverSquare: string | null = null
  private pickable = false
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private raf = 0
  private ro: ResizeObserver
  private last = performance.now()
  private t0 = performance.now()
  private pov: Side = 'w'
  private idle: boolean
  private disposed = false
  private shakeUntil = 0

  constructor(private host: HTMLElement, private opts: { onPick?: (sq: string) => void; idle?: boolean } = {}) {
    this.idle = !!opts.idle
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.style.touchAction = 'manipulation'
    host.appendChild(this.renderer.domElement)

    this.mats = {
      w: new THREE.MeshPhysicalMaterial({ color: PALETTE.whitePiece, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 }),
      b: new THREE.MeshPhysicalMaterial({ color: PALETTE.blackPiece, roughness: 0.28, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.15, sheen: 0.6, sheenColor: new THREE.Color('#ff7ab6') }),
    }

    // lights: a warm key with shadows, a sky fill, and a pink rim from behind
    this.scene.add(new THREE.HemisphereLight('#cfe0ff', '#4a2a7a', 1.1))
    const key = new THREE.DirectionalLight('#fff1dd', 2.4)
    key.position.set(-4, 10, 6)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6
    key.shadow.bias = -0.0004
    key.shadow.radius = 4
    this.scene.add(key)
    const rim = new THREE.DirectionalLight('#ff5ca8', 1.3)
    rim.position.set(5, 4, -8)
    this.scene.add(rim)
    const fill = new THREE.DirectionalLight('#5ad8ff', 0.6)
    fill.position.set(6, 3, 6)
    this.scene.add(fill)

    // the board: a chunky frame, a coloured lip on each player's side, and 64 rounded tiles
    const frame = new THREE.Mesh(new RoundedBoxGeometry(9.1, 0.55, 9.1, 4, 0.22), new THREE.MeshStandardMaterial({ color: PALETTE.frame, roughness: 0.5 }))
    frame.position.y = -0.46
    frame.receiveShadow = true
    this.world.add(frame)
    const inner = new THREE.Mesh(new RoundedBoxGeometry(8.3, 0.2, 8.3, 2, 0.06), new THREE.MeshStandardMaterial({ color: PALETTE.frameTop, roughness: 0.6 }))
    inner.position.y = -0.2
    inner.receiveShadow = true
    this.world.add(inner)
    for (const [side, z] of [['w', 4.32], ['b', -4.32]] as const) {
      const lip = new THREE.Mesh(
        new RoundedBoxGeometry(8.2, 0.12, 0.26, 2, 0.05),
        new THREE.MeshStandardMaterial({ color: side === 'w' ? PALETTE.whiteEdge : PALETTE.blackEdge, roughness: 0.4, emissive: side === 'w' ? '#000000' : PALETTE.blackEdge, emissiveIntensity: side === 'w' ? 0 : 0.25 }),
      )
      lip.position.set(0, -0.16, z)
      this.world.add(lip)
    }
    const tileGeo = new RoundedBoxGeometry(0.97, 0.3, 0.97, 2, 0.07)
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const sq = FILES[f] + (r + 1)
        const color = new THREE.Color((f + r) % 2 === 0 ? PALETTE.dark : PALETTE.light)
        const tile = new THREE.Mesh(tileGeo, new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.55, emissive: '#000000' }))
        tile.position.set(f - 3.5, -0.15, 3.5 - r)
        tile.receiveShadow = true
        tile.userData.square = sq
        this.world.add(tile)
        this.tiles.set(sq, tile)
        this.tileBase.set(sq, color)
      }
    }
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 12, 48), new THREE.MeshStandardMaterial({ color: PALETTE.glow, emissive: PALETTE.glow, emissiveIntensity: 1.4 }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.visible = false
    this.world.add(this.ring)

    this.scene.add(this.world)

    this.renderer.domElement.addEventListener('pointermove', this.onMove)
    this.renderer.domElement.addEventListener('pointerleave', this.onLeave)
    this.renderer.domElement.addEventListener('pointerdown', this.onDown)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.loop()
  }

  /* ---------------- view */

  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // place the camera along a fixed slant, then pull it back until the whole board fits
    const dir = new THREE.Vector3(0, 1.1, 1).normalize()
    const target = new THREE.Vector3(0, -0.3, 0.25)
    const corners = [-4.6, 4.6].flatMap(x => [-4.6, 4.6].flatMap(z => [-0.7, 0.4].map(y => new THREE.Vector3(x, y, z))))
    let d = 14
    for (let i = 0; i < 4; i++) {
      this.camera.position.copy(target).addScaledVector(dir, d)
      this.camera.lookAt(target)
      this.camera.updateProjectionMatrix()
      this.camera.updateMatrixWorld()
      let m = 0
      for (const c of corners) { const p = c.clone().project(this.camera); m = Math.max(m, Math.abs(p.x), Math.abs(p.y)) }
      d *= m / 0.94
    }
    this.camera.position.copy(target).addScaledVector(dir, d)
    this.camera.lookAt(target)
    this.camera.updateProjectionMatrix()
  }

  setPov(side: Side, animate = true) {
    if (side === this.pov && !animate) return
    const from = this.world.rotation.y
    const to = side === 'w' ? 0 : Math.PI
    this.pov = side
    if (!animate || Math.abs(from - to) < 1e-3) { this.world.rotation.y = to; return }
    // spin the short way, with a little hop so the turn reads as deliberate
    this.tween(700, p => {
      const e = ease(p)
      this.world.rotation.y = from + (to - from) * e
      this.world.position.y = Math.sin(p * Math.PI) * 0.35
    })
  }

  /** Pieces from the first field of a FEN */
  setPosition(fen: string) {
    for (const o of this.pieces.values()) this.world.remove(o)
    this.pieces.clear()
    const rows = fen.split(' ')[0].split('/')
    rows.forEach((row, i) => {
      let f = 0
      for (const ch of row) {
        if (/\d/.test(ch)) { f += Number(ch); continue }
        const sq = FILES[f] + (8 - i)
        this.place(sq, ch.toLowerCase() as PieceType, ch === ch.toUpperCase() ? 'w' : 'b')
        f++
      }
    })
  }

  private make(type: PieceType, color: Side): THREE.Object3D {
    const key = type + color
    let t = this.templates.get(key)
    if (!t) { t = pieceGroup(type, this.mats[color]); this.templates.set(key, t) }
    const o = t.clone()
    // knights show their profile to the camera, turned a little towards the enemy
    if (type === 'n') o.rotation.y = color === 'w' ? -0.45 : Math.PI - 0.45
    return o
  }

  private place(sq: string, type: PieceType, color: Side) {
    const o = this.make(type, color)
    o.position.set(sqX(sq), 0, sqZ(sq))
    o.userData = { type, color }
    this.world.add(o)
    this.pieces.set(sq, o)
    return o
  }

  /* ---------------- marks */

  /** The glowing, raised square of a "name this square" prompt (null clears it) */
  glow(sq: string | null) {
    const prev = this.glowSquare
    this.glowSquare = sq
    if (prev && prev !== sq) {
      const t = this.tiles.get(prev)!
      const y0 = t.position.y
      this.tween(200, p => { t.position.y = y0 + (-0.15 - y0) * p })
    }
    this.ring.visible = !!sq
    if (sq) {
      const t = this.tiles.get(sq)!
      this.ring.position.set(t.position.x, 0.1, t.position.z)
      this.tween(260, p => { t.position.y = -0.15 + 0.22 * easeOut(p); this.ring.scale.setScalar(0.4 + 0.6 * easeOut(p)) })
    }
    this.paint()
  }

  mark(sq: string, kind: Mark) { this.marks.set(sq, kind); this.paint() }
  clearMarks() { this.marks.clear(); this.paint() }

  private paint() {
    for (const [sq, tile] of this.tiles) {
      const mat = tile.material as THREE.MeshStandardMaterial
      const base = this.tileBase.get(sq)!
      const m = this.marks.get(sq)
      mat.color.copy(base)
      mat.emissive.set('#000000')
      mat.emissiveIntensity = 1
      if (m === 'from' || m === 'to') { mat.color.lerp(new THREE.Color(PALETTE.move), m === 'to' ? 0.85 : 0.6); mat.emissive.set(PALETTE.move); mat.emissiveIntensity = m === 'to' ? 0.22 : 0.1 }
      if (m === 'ok' || m === 'hint') { mat.color.set(PALETTE.ok); mat.emissive.set(PALETTE.ok); mat.emissiveIntensity = 0.35 }
      if (m === 'bad') { mat.color.set(PALETTE.bad); mat.emissive.set(PALETTE.bad); mat.emissiveIntensity = 0.35 }
      if (sq === this.glowSquare && !m) { mat.color.set(PALETTE.glow); mat.emissive.set(PALETTE.glow) }
      if (sq === this.hoverSquare && this.pickable && !m) { mat.color.lerp(new THREE.Color(PALETTE.hover), 0.55); mat.emissive.set(PALETTE.hover); mat.emissiveIntensity = 0.25 }
    }
  }

  setPickable(on: boolean) {
    this.pickable = on
    this.renderer.domElement.style.cursor = on ? 'pointer' : 'default'
    if (!on) this.hoverSquare = null
    this.paint()
  }

  private squareAt(e: PointerEvent): string | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = this.raycaster.intersectObjects([...this.tiles.values()], false)[0]
    if (hit) return hit.object.userData.square as string
    // a piece standing on the square counts too
    const ph = this.raycaster.intersectObjects([...this.pieces.values()], true)[0]
    if (ph) { for (const [sq, o] of this.pieces) { let n: THREE.Object3D | null = ph.object; while (n) { if (n === o) return sq; n = n.parent } } }
    // the thin gaps between tiles: take the square under the point where the ray meets the board's surface
    const p = new THREE.Vector3()
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null
    this.world.worldToLocal(p)
    const f = Math.round(p.x + 3.5), k = Math.round(3.5 - p.z)
    return f >= 0 && f < 8 && k >= 0 && k < 8 && Math.abs(p.x) < 4.1 && Math.abs(p.z) < 4.1 ? FILES[f] + (k + 1) : null
  }
  private onMove = (e: PointerEvent) => {
    if (!this.pickable || e.pointerType === 'touch') return
    const sq = this.squareAt(e)
    if (sq !== this.hoverSquare) { this.hoverSquare = sq; this.paint() }
  }
  private onLeave = () => { if (this.hoverSquare) { this.hoverSquare = null; this.paint() } }
  private onDown = (e: PointerEvent) => {
    if (!this.pickable) return
    const sq = this.squareAt(e)
    if (sq) this.opts.onPick?.(sq)
  }

  /* ---------------- motion */

  private tween(dur: number, step: (p: number) => void, done?: () => void) {
    this.tweens.push({ start: performance.now(), dur, step, done })
  }

  /** Animate a move; resolves when the pieces have landed */
  playMove(m: MoveToPlay, dur = 620): Promise<void> {
    return new Promise(resolve => {
      const piece = this.pieces.get(m.from)
      if (!piece) { resolve(); return }
      const victim = m.capturedAt ? this.pieces.get(m.capturedAt) : undefined
      const isKnight = piece.userData.type === 'n'
      const hop = isKnight ? 1.1 : 0.45 + 0.08 * Math.hypot(sqX(m.to) - sqX(m.from), sqZ(m.to) - sqZ(m.from))
      const a = new THREE.Vector3(sqX(m.from), 0, sqZ(m.from)), b = new THREE.Vector3(sqX(m.to), 0, sqZ(m.to))
      this.pieces.delete(m.from)
      if (m.capturedAt) this.pieces.delete(m.capturedAt)
      this.pieces.set(m.to, piece)
      let rookDone = true
      if (m.rook) {
        const rook = this.pieces.get(m.rook.from)
        if (rook) {
          rookDone = false
          this.pieces.delete(m.rook.from)
          this.pieces.set(m.rook.to, rook)
          const ra = rook.position.clone(), rb = new THREE.Vector3(sqX(m.rook.to), 0, sqZ(m.rook.to))
          this.tween(dur, p => { const e = ease(p); rook.position.lerpVectors(ra, rb, e); rook.position.y = Math.sin(p * Math.PI) * 0.9 }, () => { rookDone = true })
        }
      }
      let hit = false
      this.tween(dur, p => {
        const e = ease(p)
        piece.position.lerpVectors(a, b, e)
        piece.position.y = Math.sin(p * Math.PI) * hop
        if (victim && !hit && p > 0.72) {
          hit = true
          this.burst(m.capturedAt!, piece.userData.color === 'w' ? PALETTE.whitePiece : PALETTE.blackEdge, 18)
          const v0 = victim.position.clone()
          this.tween(320, q => { victim.scale.setScalar(1 - q); victim.position.y = v0.y - q * 0.3; victim.rotation.z = q * 1.5 }, () => this.world.remove(victim))
        }
      }, () => {
        if (m.promotion) {
          this.world.remove(piece)
          const np = this.place(m.to, m.promotion as PieceType, piece.userData.color)
          this.burst(m.to, PALETTE.move, 26)
          this.tween(260, p => np.scale.setScalar(0.3 + 0.7 * easeOut(p)))
        }
        const finish = () => (rookDone ? resolve() : setTimeout(finish, 30))
        finish()
      })
    })
  }

  /** Confetti from a square */
  burst(sq: string, color: string = PALETTE.ok, n = 30) {
    const mat = this.confetti(color)
    const extra = [PALETTE.glow, PALETTE.move, PALETTE.hover].map(c => this.confetti(c))
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, i % 3 === 0 ? extra[i % extra.length] : mat)
      mesh.position.set(sqX(sq), 0.3, sqZ(sq))
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2.5
      this.world.add(mesh)
      this.particles.push({ mesh, v: new THREE.Vector3(Math.cos(a) * s * 0.6, 3 + Math.random() * 3, Math.sin(a) * s * 0.6), life: 0.9 + Math.random() * 0.4, spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, 0) })
    }
  }

  private confettiMats = new Map<string, THREE.MeshStandardMaterial>()
  private confetti(color: string) {
    let m = this.confettiMats.get(color)
    if (!m) { m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5 }); this.confettiMats.set(color, m) }
    return m
  }

  /** A short wobble for a wrong answer */
  shake() { this.shakeUntil = performance.now() + 380 }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const t = (now - this.t0) / 1000
    this.tweens = this.tweens.filter(tw => {
      const p = Math.min(1, (now - tw.start) / tw.dur)
      tw.step(p)
      if (p >= 1) { tw.done?.(); return false }
      return true
    })
    this.particles = this.particles.filter(pt => {
      pt.life -= dt
      pt.v.y -= 9.8 * dt
      pt.mesh.position.addScaledVector(pt.v, dt)
      pt.mesh.rotation.x += pt.spin.x * dt
      pt.mesh.rotation.y += pt.spin.y * dt
      pt.mesh.scale.setScalar(Math.max(0.01, Math.min(1, pt.life * 2)))
      if (pt.life <= 0 || pt.mesh.position.y < -2) { this.world.remove(pt.mesh); return false }
      return true
    })
    if (this.glowSquare) {
      const mat = this.tiles.get(this.glowSquare)!.material as THREE.MeshStandardMaterial
      if (!this.marks.has(this.glowSquare)) mat.emissiveIntensity = 0.45 + 0.25 * Math.sin(t * 6)
      this.ring.position.y = 0.16 + 0.05 * Math.sin(t * 4)
    }
    if (this.idle) this.world.rotation.y = (this.pov === 'w' ? 0 : Math.PI) + Math.sin(t * 0.35) * 0.28
    this.world.position.x = now < this.shakeUntil ? Math.sin(now * 0.08) * 0.12 * ((this.shakeUntil - now) / 380) : 0
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.renderer.domElement.removeEventListener('pointermove', this.onMove)
    this.renderer.domElement.removeEventListener('pointerleave', this.onLeave)
    this.renderer.domElement.removeEventListener('pointerdown', this.onDown)
    const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>()
    const collect = (o: THREE.Object3D) => o.traverse(n => {
      if (n instanceof THREE.Mesh) { geos.add(n.geometry); (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => mats.add(m)) }
    })
    collect(this.scene)
    this.templates.forEach(collect)
    geos.forEach(g => g.dispose())
    mats.forEach(m => m.dispose())
    this.particleGeo.dispose()
    this.confettiMats.forEach(m => m.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
