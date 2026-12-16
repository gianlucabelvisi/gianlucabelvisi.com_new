/**
 * Rank & File: the three.js board. Imperative on purpose: React owns the screens, this owns the canvas.
 *
 * World layout: file a…h runs along x (-3.5…3.5), rank 1…8 along z (3.5…-3.5), the camera sits on the
 * rank-1 side. Playing Black spins the whole board group half a turn instead of moving the camera,
 * so picking and highlighting work the same way from both sides. No coordinates are drawn: that's the game.
 */
import { maple } from './materials'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type Side = 'w' | 'b'
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type Mark = 'ok' | 'bad' | 'hint' | 'from' | 'to' | 'select' | 'trail'

export interface MoveToPlay {
  from: string
  to: string
  promotion?: string
  capturedAt?: string
  rook?: { from: string; to: string }
}

const TILE_HEIGHT = 0.14
const TILE_Y = -TILE_HEIGHT / 2

export const PALETTE = {
  light: '#fff8e6',
  dark: '#aa7252',
  frame: '#e8ac72',
  whiteEdge: '#fff1dc',
  blackEdge: '#573428',
  glow: '#ffad18',
  hover: '#76c3bf',
  ok: '#098462',
  bad: '#cb382c',
  hint: '#b76a0b',
  move: '#ffe14d',
  whitePiece: '#fff6ea',
  blackPiece: '#321e18',
  /** lights: rim from behind, hemisphere sky and ground, */
  rim: '#ffe0ba',
  sky: '#fffaed',
  ground: '#ebd5b9',
}
type Verdict = 'ok' | 'bad' | 'hint'

// A brass-edged enamel stamp. Leave the centre free when a piece occupies the tile.
function stampTexture(kind: Verdict, occupied: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const color = PALETTE[kind]
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.roundRect(11, 11, 234, 234, 24)
  ctx.strokeStyle = '#572b19'
  ctx.lineWidth = 19
  ctx.stroke()
  ctx.strokeStyle = '#ffe3a2'
  ctx.lineWidth = 15
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 9
  ctx.stroke()

  ctx.translate(occupied ? 202 : 128, occupied ? 202 : 128)
  if (occupied) ctx.scale(.56, .56)
  ctx.beginPath()
  ctx.arc(0, 0, 82, 0, Math.PI * 2)
  ctx.shadowColor = '#36170799'
  ctx.shadowBlur = 9
  ctx.shadowOffsetY = 7
  ctx.fillStyle = color
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 8
  ctx.strokeStyle = '#ffe4a8'
  ctx.stroke()
  ctx.beginPath()
  ctx.strokeStyle = '#fff9e8'
  ctx.lineWidth = 20
  if (kind === 'ok') {
    ctx.moveTo(-44, 0)
    ctx.lineTo(-13, 31)
    ctx.lineTo(45, -33)
  } else if (kind === 'bad') {
    ctx.moveTo(-32, -32)
    ctx.lineTo(32, 32)
    ctx.moveTo(32, -32)
    ctx.lineTo(-32, 32)
  } else {
    ctx.lineWidth = 13
    ctx.arc(0, 0, 45, 0, Math.PI * 2)
    ctx.moveTo(8, 0)
    ctx.arc(0, 0, 8, 0, Math.PI * 2)
  }
  ctx.stroke()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const FILES = 'abcdefgh'
const sqX = (sq: string) => FILES.indexOf(sq[0]) - 3.5
const sqZ = (sq: string) => 3.5 - (Number(sq[1]) - 1)
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

interface Tween { start: number; dur: number; step: (p: number) => void; done?: () => void }
interface Particle { mesh: THREE.Mesh; v: THREE.Vector3; life: number; spin: THREE.Vector3 }

/* ------------------------------------------------------------------ pieces */

function lathe(points: [number, number][], segments = 20) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments)
}

const BASE: [number, number][] = [[0, 0], [0.34, 0], [0.355, 0.035], [0.34, 0.075], [0.28, 0.1], [0.26, 0.14]]

function sculptedPiece(type: PieceType, mat: THREE.Material, side: Side) {
  const ink = new THREE.MeshBasicMaterial({ color: side === 'w' ? '#341c13' : '#ffecc7' })
  const edge = new THREE.MeshBasicMaterial({ color: '#32180e', side: THREE.BackSide })
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, y = 0, x = 0, z = 0, m: THREE.Material = mat, outline = 0.016) => {
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    g.add(mesh)
    if (outline) {
      geo.computeBoundingSphere()
      const r = geo.boundingSphere!.radius || 0.2
      const shell = new THREE.Mesh(geo, edge)
      shell.scale.setScalar(1 + outline / r)
      // grow around the shape's own centre, not its base
      const c = geo.boundingSphere!.center
      shell.position.copy(c).multiplyScalar(-outline / r)
      mesh.add(shell)
    }
    return mesh
  }
  switch (type) {
    case 'p':
      add(lathe([[0, 0], [0.29, 0], [0.3, 0.035], [0.28, 0.07], [0.22, 0.09], [0.2, 0.12], [0.14, 0.2], [0.1, 0.32], [0.09, 0.36], [0.16, 0.38], [0.16, 0.41], [0.07, 0.43], [0, 0.43]]))
      add(new THREE.SphereGeometry(0.135, 28, 20), 0.53)
      break
    case 'r':
      add(lathe([...BASE, [0.24, 0.2], [0.22, 0.5], [0.28, 0.54], [0.29, 0.62], [0.2, 0.62], [0.2, 0.6], [0, 0.6]]))
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        const m = add(new THREE.BoxGeometry(0.1, 0.13, 0.12), 0.68, Math.cos(a) * 0.235, Math.sin(a) * 0.235, mat, 0.025)
        m.rotation.y = -a
      }
      break
    case 'b': {
      add(lathe([...BASE, [0.19, 0.2], [0.12, 0.44], [0.11, 0.52], [0.2, 0.55], [0.2, 0.58], [0.09, 0.61], [0, 0.61]]))
      const head = add(new THREE.SphereGeometry(0.16, 28, 20), 0.79)
      head.scale.set(1, 1.45, 1)
      add(new THREE.SphereGeometry(0.06, 16, 12), 1.07)
      // the slit, cut diagonally across the mitre, facing both ways
      const slit = add(new THREE.BoxGeometry(0.34, 0.045, 0.06), 0.84, 0, 0.12, ink, 0)
      slit.rotation.z = -0.75
      const slit2 = add(new THREE.BoxGeometry(0.34, 0.045, 0.06), 0.84, 0, -0.12, ink, 0)
      slit2.rotation.z = 0.75
      break
    }
    case 'q':
      add(lathe([...BASE, [0.21, 0.2], [0.13, 0.55], [0.12, 0.66], [0.22, 0.69], [0.22, 0.72], [0.14, 0.75], [0.23, 0.9], [0, 0.86]]))
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const spike = add(new THREE.ConeGeometry(0.074, 0.22, 10), 0.97, Math.cos(a) * 0.2, Math.sin(a) * 0.2, mat, 0.02)
        spike.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35)
        add(new THREE.SphereGeometry(0.05, 10, 8), 1.09, Math.cos(a) * 0.23, Math.sin(a) * 0.23, ink, 0)
      }
      add(new THREE.SphereGeometry(0.08, 18, 14), 1.0)
      break
    case 'k':
      add(lathe([...BASE, [0.22, 0.2], [0.14, 0.6], [0.13, 0.72], [0.23, 0.75], [0.23, 0.78], [0.15, 0.8], [0.2, 0.96], [0, 0.97]]))
      add(new THREE.BoxGeometry(0.11, 0.36, 0.11), 1.12, 0, 0, ink, 0)
      add(new THREE.BoxGeometry(0.34, 0.105, 0.11), 1.15, 0, 0, ink, 0)
      break
    case 'n': {
      add(lathe([...BASE, [0.26, 0.2], [0, 0.2]]))
      const s = new THREE.Shape()
      const pts: [number, number][] = [
        [0.24, 0.17], [0.27, 0.45], [0.22, 0.66], [0.13, 0.84], [0.1, 0.98], [0.02, 0.9], [-0.06, 0.88], [-0.2, 0.78],
        [-0.33, 0.6], [-0.37, 0.49], [-0.29, 0.43], [-0.17, 0.47], [-0.06, 0.4], [-0.15, 0.17],
      ]
      s.moveTo(...pts[0])
      for (const p of pts.slice(1)) s.lineTo(...p)
      s.closePath()
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 4 })
      geo.translate(0, 0, -0.11)
      geo.computeVertexNormals()
      add(geo)
      // eyes, one on each side of the head
      add(new THREE.SphereGeometry(0.035, 10, 8), 0.72, -0.12, 0.16, ink, 0)
      add(new THREE.SphereGeometry(0.035, 10, 8), 0.72, -0.12, -0.16, ink, 0)
      break
    }
  }
  if (type === 'n') g.rotation.y = side === 'w' ? -.35 : Math.PI - .35
  g.scale.set(.93, .8, .93)
  return g
}

// Raised maple emblems lie inside the tile and stay upright through a board turn.
function pieceGroup(type: PieceType, mat: THREE.Material, side: Side) {
  const piece = new THREE.Group()
  const ink = new THREE.MeshBasicMaterial({ color: side === 'w' ? '#341c13' : '#ffecc7' })
  const card = new THREE.Group()
  card.rotation.x = -Math.PI / 2
  const height = { p: .46, r: .6, b: .72, n: .73, q: .76, k: .78 }[type]
  const scale = type === 'p' ? 1.24 : type === 'r' ? 1.12 : 1
  card.scale.set(scale, scale, 1)
  card.position.set(0, .055, height * scale / 2)
  piece.add(card)
  const cut = (shape: THREE.Shape) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: .065, bevelSize: .03, bevelThickness: .018, bevelSegments: 1, curveSegments: 12,
    })
    geo.translate(0, 0, -.0325)
    const mesh = new THREE.Mesh(geo, [mat, ink])
    mesh.castShadow = true
    card.add(mesh)
  }
  const line = (x: number, y: number, width: number, height: number, angle = 0) => {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(width, height, .106), ink)
    mark.position.set(x, y, 0)
    mark.rotation.z = angle
    card.add(mark)
  }
  const shape = new THREE.Shape()
  switch (type) {
    case 'p':
      shape.moveTo(-.17, 0).quadraticCurveTo(-.08, .1, -.075, .19)
        .absarc(0, .315, .145, -2.12, -1.02, true)
        .quadraticCurveTo(.08, .1, .17, 0)
      break
    case 'r':
      shape.moveTo(-.245, 0).lineTo(-.205, .32).lineTo(-.29, .39)
        .lineTo(-.29, .6).lineTo(-.18, .6).lineTo(-.18, .48)
        .lineTo(-.055, .48).lineTo(-.055, .6).lineTo(.055, .6)
        .lineTo(.055, .48).lineTo(.18, .48).lineTo(.18, .6)
        .lineTo(.29, .6).lineTo(.29, .39).lineTo(.205, .32).lineTo(.245, 0)
      line(0, .335, .415, .038)
      break
    case 'b':
      shape.moveTo(-.22, 0).lineTo(-.105, .205)
        .bezierCurveTo(-.34, .35, -.15, .55, 0, .72)
        .bezierCurveTo(.15, .55, .34, .35, .105, .205).lineTo(.22, 0)
      line(0, .19, .29, .045)
      line(.042, .47, .28, .064, .86)
      break
    case 'n':
      shape.moveTo(-.245, 0).quadraticCurveTo(-.22, .13, -.025, .32)
        .lineTo(-.14, .31).lineTo(-.28, .255).lineTo(-.36, .34)
        .lineTo(-.23, .53).lineTo(-.09, .62).lineTo(-.055, .73)
        .lineTo(.025, .655).bezierCurveTo(.3, .61, .325, .25, .26, 0)
      line(-.105, .5, .057, .057, .75)
      line(.16, .37, .038, .24, .32)
      break
    case 'q':
      shape.moveTo(-.23, 0).lineTo(-.215, .17).lineTo(-.35, .57)
        .lineTo(-.15, .4).lineTo(0, .72).lineTo(.15, .4)
        .lineTo(.35, .57).lineTo(.215, .17).lineTo(.23, 0)
      line(0, .16, .43, .045)
      for (const x of [-.35, 0, .35]) {
        const tip = new THREE.Shape()
        tip.absarc(x, x === 0 ? .72 : .57, .04, 0, Math.PI * 2, false)
        cut(tip)
      }
      break
    case 'k':
      shape.moveTo(-.24, 0).lineTo(-.195, .16)
        .bezierCurveTo(-.4, .36, -.24, .47, -.058, .45)
        .lineTo(-.058, .55).lineTo(-.185, .55).lineTo(-.185, .65)
        .lineTo(-.058, .65).lineTo(-.058, .78).lineTo(.058, .78)
        .lineTo(.058, .65).lineTo(.185, .65).lineTo(.185, .55)
        .lineTo(.058, .55).lineTo(.058, .45)
        .bezierCurveTo(.24, .47, .4, .36, .195, .16).lineTo(.24, 0)
      line(0, .15, .405, .044)
      break
  }
  shape.closePath()
  cut(shape)
  return piece
}

/** "WHITE" / "BLACK" lettering for the edge strips, with small kings between the words */
function labelTexture(side: Side): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 2048; c.height = 156
  const g = c.getContext('2d')!
  g.fillStyle = side === 'w' ? '#492614' : '#ffe5ae'
  g.font = '900 109px Nunito, "Arial Rounded MT Bold", system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const word = side === 'w' ? 'W H I T E' : 'B L A C K'
  const king = side === 'w' ? '\u2654' : '\u265A'
  ;[480, 1024, 1568].forEach((x, i) => g.fillText(i === 1 ? word : king, x, 81))
  ;[200, 1848].forEach(x => g.fillText('\u00B7', x, 81))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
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
  private mats: Record<Side, THREE.MeshStandardMaterial>
  private tweens: Tween[] = []
  private particles: Particle[] = []
  private particleGeo = new THREE.BoxGeometry(0.13, 0.18, 0.025)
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
  private readonly idleArc = .28
  private idle: boolean
  private disposed = false
  private stamps = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>()
  private stampMaps = new Map<string, THREE.CanvasTexture>()
  private slant = 1.1
  private viewMode: 'play' | 'pick' | 'pieces' = 'play'
  private pressing = false
  private pickRing: THREE.Mesh

  constructor(private host: HTMLElement, private opts: { pieces3D?: boolean; onPick?: (sq: string) => void; idle?: boolean } = {}) {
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

    const wood = maple()
    const piece = (color: string) => new THREE.MeshStandardMaterial({
      color, map: wood, roughness: .56, flatShading: !opts.pieces3D,
    })
    this.mats = { w: piece(PALETTE.whitePiece), b: piece(opts.pieces3D ? '#56362c' : PALETTE.blackPiece) }

    // Warm light across the cut edges of the pieces.
    this.scene.add(new THREE.HemisphereLight(PALETTE.sky, PALETTE.ground, 1.1))
    const key = new THREE.DirectionalLight('#fff1dd', 2.4)
    key.position.set(-4, 10, 6)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6
    key.shadow.bias = -0.0004
    key.shadow.radius = 4
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(PALETTE.rim, 1.3)
    rim.position.set(5, 4, -8)
    this.scene.add(rim)
    const fill = new THREE.DirectionalLight('#fce5cc', 0.6)
    fill.position.set(6, 3, 6)
    this.scene.add(fill)

    const slab = (width: number, height: number, depth: number, y: number, color: string, radius: number) => {
      const part = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 4, radius),
        new THREE.MeshStandardMaterial({ color, map: wood, roughness: .62 }))
      part.position.y = y
      part.receiveShadow = true
      this.world.add(part)
      return part
    }
    // A turned base, contrasting veneer and a shallow recess for the playing surface.
    slab(9.12, .26, 9.46, -.69, '#59311d', .11)
    slab(9.19, .09, 9.54, -.55, '#ffc274', .04)
    slab(9.24, .52, 9.6, -.29, PALETTE.frame, .17)
    slab(8.17, .14, 8.17, -.081, '#76492f', .05)
    // The label is attached to a bevel, readable from both camera elevations.
    for (const side of ['w', 'b'] as const) {
      const direction = side === 'w' ? 1 : -1
      const rail = slab(8.84, .32, .75, -.072, side === 'w' ? PALETTE.whiteEdge : PALETTE.blackEdge, .085)
      rail.rotation.x = direction * .14
      rail.position.z = direction * 4.42
      const label = new THREE.Mesh(new THREE.PlaneGeometry(8, .61),
        new THREE.MeshBasicMaterial({ map: labelTexture(side), transparent: true, toneMapped: false }))
      label.rotation.x = rail.rotation.x - Math.PI / 2
      if (side === 'b') label.rotation.z = Math.PI
      label.position.copy(rail.position)
      label.position.add(new THREE.Vector3(0,.164,0).applyQuaternion(rail.quaternion))
      this.world.add(label)
      for (const x of [-4.3,4.3]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.028,24),
          new THREE.MeshStandardMaterial({color: '#d29340',metalness:.4}))
        pin.position.set(x,-.027,direction*3.82)
        this.world.add(pin)
      }
    }
    const tileGeo = new RoundedBoxGeometry(.998, TILE_HEIGHT, .998, 2, .014)
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const sq = FILES[f] + (r + 1)
        const color = new THREE.Color((f + r) % 2 === 0 ? PALETTE.dark : PALETTE.light)
        const tile = new THREE.Mesh(tileGeo, new THREE.MeshStandardMaterial({ color: color.clone(), map: wood, roughness: 0.8, emissive: '#000000' }))
        tile.position.set(f - 3.5, TILE_Y, 3.5 - r)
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
    this.pickRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 12, 48), new THREE.MeshStandardMaterial({ color: PALETTE.hover, emissive: PALETTE.hover, emissiveIntensity: 1.2 }))
    this.pickRing.rotation.x = -Math.PI / 2
    this.pickRing.visible = false
    this.world.add(this.pickRing)
    this.scene.add(this.world)

    const el = this.renderer.domElement
    el.addEventListener('pointermove', this.onMove)
    el.addEventListener('pointerleave', this.onLeave)
    el.addEventListener('pointerdown', this.onDown)
    el.addEventListener('pointerup', this.onUp)
    el.addEventListener('pointercancel', this.onCancel)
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
    if (this.viewMode === 'pick') this.slant = this.pickSlant()
    this.fit()
  }

  /** Place the camera along the current slant, then pull it back until the whole board fits */
  private fit() {
    const dir = new THREE.Vector3(0, this.slant, 1).normalize()
    const target = new THREE.Vector3(0, -0.3, 0.25 / this.slant)
    const corners = [-4.62, 4.62].flatMap(x => [-4.85, 4.85].flatMap(z => [-.83, .4].map(y => new THREE.Vector3(x, y, z))))
    // Bound the entire preview sweep once so the camera never zooms as it turns.
    if (this.idle) {
      const c = Math.cos(this.idleArc), s = Math.sin(this.idleArc)
      const x = 4.62 * c + 4.85 * s, z = 4.85 * c + 4.62 * s
      for (const point of corners) point.set(Math.sign(point.x) * x, point.y > 0 ? 1.35 : point.y, Math.sign(point.z) * z)
    }
    let d = 14
    for (let i = 0; i < 4; i++) {
      this.camera.position.copy(target).addScaledVector(dir, d)
      this.camera.lookAt(target)
      this.camera.updateProjectionMatrix()
      this.camera.updateMatrixWorld()
      let m = 0
      for (const c of corners) { const p = c.clone().project(this.camera); m = Math.max(m, Math.abs(p.x), Math.abs(p.y)) }
      d *= m / (!this.idle && this.host.clientWidth <= 860 ? 0.985 : 0.95)
    }
    this.camera.position.copy(target).addScaledVector(dir, d)
    this.camera.lookAt(target)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  private pickSlant() { return this.camera.aspect <= 1.08 ? 3.6 : 1.9 }

  /**
   * 'pick' looks down steeply (straight down on phones) so far squares are bigger targets on an empty board;
   * 'pieces' is a little steeper than 'play' but keeps the pieces' profiles readable
   */
  setView(mode: 'play' | 'pick' | 'pieces') {
    this.viewMode = mode
    // tall narrow screens look almost straight down when tapping: every square as big as the width allows
    const from = this.slant, to = mode === 'pick' ? this.pickSlant() : mode === 'pieces' ? 1.85 : 1.1
    if (Math.abs(from - to) < 1e-3) return
    this.tween(450, p => { this.slant = from + (to - from) * ease(p); this.fit() })
  }

  setPov(side: Side, animate = true) {
    if (side === this.pov && !animate) return
    const from = this.world.rotation.y
    const to = side === 'w' ? 0 : Math.PI
    this.pov = side
    if (!animate || Math.abs(from - to) < 1e-3) { this.world.rotation.y = to; return false }
    // spin the short way, with a little hop so the turn reads as deliberate
    this.tween(700, p => {
      const e = ease(p)
      this.world.rotation.y = from + (to - from) * e
      this.world.position.y = Math.sin(p * Math.PI) * 0.35
    })
    return true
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

  /** Keep animated roots in place, including a lifted or moving piece. */
  setPieces3D(enabled: boolean) {
    if (!!this.opts.pieces3D === enabled) return
    this.opts.pieces3D = enabled
    this.mats.b.color.set(enabled ? '#56362c' : PALETTE.blackPiece)
    for (const mat of Object.values(this.mats)) {
      mat.flatShading = !enabled
      mat.needsUpdate = true
    }
    for (const root of this.pieces.values()) {
      root.clear()
      root.add(this.make(root.userData.type, root.userData.color))
      root.rotation.y = enabled ? 0 : -this.world.rotation.y
    }
  }

  private make(type: PieceType, color: Side): THREE.Object3D {
    const key = (this.opts.pieces3D ? '3d' : '2d') + type + color
    let t = this.templates.get(key)
    if (!t) {
      const build = this.opts.pieces3D ? sculptedPiece : pieceGroup
      t = build(type, this.mats[color], color)
      this.templates.set(key, t)
    }
    return t.clone()
  }

  private place(sq: string, type: PieceType, color: Side) {
    const o = new THREE.Group()
    o.add(this.make(type, color))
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
      this.tween(200, p => { t.position.y = y0 + (TILE_Y - y0) * p })
    }
    this.ring.visible = !!sq && !this.pieces.has(sq)
    if (sq) {
      const t = this.tiles.get(sq)!
      this.ring.position.set(t.position.x, 0.1, t.position.z)
      const y0 = t.position.y
      const lift = this.pieces.has(sq) ? 0 : TILE_HEIGHT
      this.tween(260, p => { t.position.y = y0 + (TILE_Y + lift - y0) * easeOut(p); this.ring.scale.setScalar(0.4 + 0.6 * easeOut(p)) })
    }
    this.paint()
  }

  mark(sq: string, kind: Mark) {
    this.marks.set(sq, kind)
    this.paint()
  }

  private stamp(sq: string, kind: Verdict) {
    const tile = this.tiles.get(sq)!
    const occupied = this.pieces.has(sq)
    const key = kind + (occupied ? '-corner' : '')
    let map = this.stampMaps.get(key)
    if (!map) {
      map = stampTexture(kind, occupied)
      this.stampMaps.set(key, map)
    }
    let mesh = this.stamps.get(sq)
    if (!mesh) {
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
      mesh.position.y = TILE_HEIGHT / 2 + .009
      mesh.rotation.x = -Math.PI / 2
      tile.add(mesh)
      this.stamps.set(sq, mesh)
    }
    if (mesh.visible && mesh.material.map === map && mesh.userData.started !== undefined) return
    mesh.material.map = map
    mesh.visible = true
    mesh.userData.started = performance.now()
    mesh.rotation.z = this.pov === 'w' ? 0 : Math.PI
    mesh.scale.setScalar(1)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const stamp = mesh, start = mesh.userData.started
    this.tween(310, p => {
      if (!stamp.visible || stamp.userData.started !== start) return
      const pulse = Math.sin(p * Math.PI) * (1 - p)
      stamp.scale.setScalar(.68 + .32 * easeOut(p) + .28 * pulse)
      const angle = kind === 'bad' ? .14 * Math.sin(4 * Math.PI * p) * (1 - p) : 0
      stamp.rotation.z = (this.pov === 'w' ? 0 : Math.PI) + angle
    })
  }
  unmark(sq: string) { this.marks.delete(sq); this.paint() }

  /** The piece standing on a square, if any */
  pieceAt(sq: string): { type: PieceType; color: Side } | null {
    const o = this.pieces.get(sq)
    return o ? { type: o.userData.type, color: o.userData.color } : null
  }

  /** Make every piece vanish with a little sink and shrink (Flash) */
  vanish(dur = 380): Promise<void> {
    const all = [...this.pieces.values()]
    this.pieces.clear()
    return new Promise(resolve => {
      this.tween(dur, p => all.forEach(o => { o.scale.setScalar(Math.max(0.001, 1 - p)); o.position.y = -0.4 * p }), () => {
        all.forEach(o => this.world.remove(o))
        resolve()
      })
    })
  }

  /** Lift a piece a little, to show it's picked up (play-move) */
  lift(sq: string | null) {
    for (const [s, o] of this.pieces) {
      const target = s === sq ? 0.35 : 0
      if (Math.abs(o.position.y - target) > 1e-3) { const y0 = o.position.y; this.tween(160, p => { o.position.y = y0 + (target - y0) * p }) }
    }
  }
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
      if (m === 'select') { mat.color.lerp(new THREE.Color(PALETTE.hover), 0.7); mat.emissive.set(PALETTE.hover); mat.emissiveIntensity = 0.35 }
      if (m === 'trail') { mat.color.lerp(new THREE.Color(PALETTE.hover), 0.4); mat.emissive.set(PALETTE.hover); mat.emissiveIntensity = 0.12 }
      if (m === 'ok' || m === 'bad' || m === 'hint') {
        mat.color.lerp(new THREE.Color(PALETTE[m]), .82)
        mat.emissive.set(PALETTE[m])
        mat.emissiveIntensity = .2
        this.stamp(sq, m)
      } else {
        const stamp = this.stamps.get(sq)
        if (stamp) stamp.visible = false
      }
      if (sq === this.glowSquare && !m) { mat.color.set(PALETTE.glow); mat.emissive.set(PALETTE.glow) }
      if (sq === this.hoverSquare && this.pickable && !m) { mat.color.lerp(new THREE.Color(PALETTE.hover), 0.55); mat.emissive.set(PALETTE.hover); mat.emissiveIntensity = 0.25 }
    }
  }

  setPickable(on: boolean) {
    this.pickable = on
    this.renderer.domElement.style.cursor = on ? 'pointer' : 'default'
    this.renderer.domElement.style.touchAction = on ? 'none' : 'manipulation'
    if (!on) { this.setHover(null); this.pressing = false }
    this.paint()
  }

  private setHover(sq: string | null) {
    if (sq === this.hoverSquare) return
    this.hoverSquare = sq
    this.pickRing.visible = !!sq && this.pickable
    if (sq) this.pickRing.position.set(sqX(sq), 0.12, sqZ(sq))
    this.paint()
  }

  private squareAt(e: PointerEvent): string | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    // a piece counts for the square it stands on (checked first: a tall piece hides the tiles behind it)
    const ph = this.raycaster.intersectObjects([...this.pieces.values()], true)[0]
    if (ph) { for (const [sq, o] of this.pieces) { let n: THREE.Object3D | null = ph.object; while (n) { if (n === o) return sq; n = n.parent } } }
    const hit = this.raycaster.intersectObjects([...this.tiles.values()], false)[0]
    if (hit) return hit.object.userData.square as string
    // the thin gaps between tiles: take the square under the point where the ray meets the board's surface
    const p = new THREE.Vector3()
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null
    this.world.worldToLocal(p)
    const f = Math.round(p.x + 3.5), k = Math.round(3.5 - p.z)
    return f >= 0 && f < 8 && k >= 0 && k < 8 && Math.abs(p.x) < 4.1 && Math.abs(p.z) < 4.1 ? FILES[f] + (k + 1) : null
  }

  // Picking: press shows the square under the pointer, sliding moves it, letting go chooses it.
  // On a phone that means you can put a finger down, see the ring, slide to the right square, and lift.
  private onMove = (e: PointerEvent) => {
    if (!this.pickable) return
    if (e.pointerType === 'touch' && !this.pressing) return
    this.setHover(this.squareAt(e))
  }
  private onLeave = () => { if (!this.pressing) this.setHover(null) }
  private onDown = (e: PointerEvent) => {
    if (!this.pickable) return
    this.pressing = true
    try { this.renderer.domElement.setPointerCapture(e.pointerId) } catch { /* not capturable */ }
    this.setHover(this.squareAt(e))
  }
  private onUp = (e: PointerEvent) => {
    if (!this.pickable || !this.pressing) return
    this.pressing = false
    const sq = this.squareAt(e) ?? this.hoverSquare
    if (e.pointerType === 'touch') this.setHover(null)
    if (sq) this.opts.onPick?.(sq)
  }
  private onCancel = () => { this.pressing = false; this.setHover(null) }

  /* ---------------- motion */

  private tween(dur: number, step: (p: number) => void, done?: () => void) {
    this.tweens.push({ start: performance.now(), dur, step, done })
  }

  /** Animate a move; resolves when the pieces have landed */
  playMove(m: MoveToPlay, dur = 1050): Promise<void> {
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
          const v0 = victim.position.clone(), size = victim.scale.clone()
          this.tween(320, q => { victim.scale.copy(size).multiplyScalar(1 - q); victim.position.y = v0.y - q * 0.3; victim.rotation.z = q * 1.5 }, () => this.world.remove(victim))
        }
      }, () => {
        if (m.promotion) {
          this.world.remove(piece)
          const np = this.place(m.to, m.promotion as PieceType, piece.userData.color)
          const fullScale = np.scale.clone()
          this.burst(m.to, PALETTE.move, 26)
          this.tween(260, p => np.scale.copy(fullScale).multiplyScalar(0.3 + 0.7 * easeOut(p)))
        }
        const finish = () => (rookDone ? resolve() : setTimeout(finish, 30))
        finish()
      })
    })
  }

  /** Confetti from a square */
  burst(sq: string, color: string = PALETTE.ok, n = 30) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const mat = this.confetti(color)
    const extra = [PALETTE.glow, PALETTE.move, PALETTE.hover, '#ffbd34', '#fff0be'].map(c => this.confetti(c))
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, i % 3 === 0 ? extra[(i / 3) % extra.length] : mat)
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
    if (this.pickRing.visible) this.pickRing.scale.setScalar(1 + 0.06 * Math.sin(t * 8))
    if (this.idle) this.world.rotation.y = (this.pov === 'w' ? 0 : Math.PI) + Math.sin(t * 0.35) * this.idleArc
    if (!this.opts.pieces3D) {
      for (const piece of this.pieces.values()) piece.rotation.y = -this.world.rotation.y
    }
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    const el = this.renderer.domElement
    el.removeEventListener('pointermove', this.onMove)
    el.removeEventListener('pointerleave', this.onLeave)
    el.removeEventListener('pointerdown', this.onDown)
    el.removeEventListener('pointerup', this.onUp)
    el.removeEventListener('pointercancel', this.onCancel)
    const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>()
    const collect = (o: THREE.Object3D) => o.traverse(n => {
      if (n instanceof THREE.Mesh) { geos.add(n.geometry); (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => mats.add(m)) }
    })
    collect(this.scene)
    this.templates.forEach(collect)
    geos.forEach(g => g.dispose())
    const textures = new Set<THREE.Texture>()
    mats.forEach(m => {
      if ('map' in m && m.map instanceof THREE.Texture) textures.add(m.map)
      m.dispose()
    })
    this.stampMaps.forEach(t => textures.add(t))
    textures.forEach(t => t.dispose())
    this.particleGeo.dispose()
    this.confettiMats.forEach(m => m.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
