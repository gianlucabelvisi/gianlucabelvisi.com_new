/**
 * Avanti: the avatar in three.js. Imperative on purpose: React owns the screens, an AvatarStage owns one canvas.
 * A chibi character (bean body, big round head) on a maiolica tile, cel-shaded (MeshToonMaterial), built only
 * from primitives so there is nothing to download. Accessories are small builders keyed by the ids in ./avatar.ts.
 * Poses: idle (breathing, looking around), cheer (jumps, arms up), sad (head down), think (hand on chin).
 */
import * as THREE from 'three'
import type { AvatarSpec } from './avatar'

export type Pose = 'idle' | 'cheer' | 'sad' | 'think'

/* ------------------------------------------------------------------ materials */

let gradient: THREE.DataTexture | null = null
function toonGradient() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat)
    gradient.minFilter = THREE.NearestFilter
    gradient.magFilter = THREE.NearestFilter
    gradient.needsUpdate = true
  }
  return gradient
}
const toon = (color: string | number, extra: THREE.MeshToonMaterialParameters = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra })

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  return m
}

/* ------------------------------------------------------------------ painted textures */

function canvasTex(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 256, repeat = 1) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  draw(g, size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, 1)
  return t
}

function outfitTexture(kind: string): THREE.Texture | null {
  switch (kind) {
    case 'arlecchino': return canvasTex((g, s) => {
      const cols = ['#d8372f', '#2f9a52', '#2f63c4', '#f1c232']
      const d = s / 4
      for (let i = -1; i < 5; i++) for (let j = -1; j < 5; j++) {
        g.fillStyle = cols[(i + j * 2 + 8) % 4]
        g.beginPath(); g.moveTo(i * d + d / 2, j * d); g.lineTo(i * d + d, j * d + d / 2); g.lineTo(i * d + d / 2, j * d + d); g.lineTo(i * d, j * d + d / 2); g.closePath(); g.fill()
        g.strokeStyle = '#141414'; g.lineWidth = 3; g.stroke()
      }
    }, 256, 3)
    case 'pulcinella': return canvasTex((g, s) => {
      g.fillStyle = '#f6f2ea'; g.fillRect(0, 0, s, s)
      g.fillStyle = '#1b1b1b'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(s / 2, s * 0.3 + i * s * 0.18, 9, 0, 7); g.fill() }
      g.fillStyle = '#e4ddd0'; for (let x = 0; x < s; x += 32) g.fillRect(x, 0, 6, s)
    }, 256, 2)
    case 'gondoliere': case 'mariniere': return canvasTex((g, s) => {
      g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, s, s)
      g.fillStyle = kind === 'gondoliere' ? '#1d2a55' : '#22336b'
      const n = kind === 'gondoliere' ? 6 : 9
      for (let i = 0; i < n; i++) g.fillRect(0, (i * s) / n, s, s / n / 2)
    })
    case 'tartan': return canvasTex((g, s) => {
      g.fillStyle = '#b32227'; g.fillRect(0, 0, s, s)
      g.globalAlpha = 0.55; g.fillStyle = '#123f2a'
      for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 10, 0, 28, s); g.fillRect(0, i * 64 + 10, s, 28) }
      g.globalAlpha = 0.8; g.fillStyle = '#f2d36b'
      for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 50, 0, 4, s); g.fillRect(0, i * 64 + 50, s, 4) }
      g.globalAlpha = 1
    }, 256, 3)
    case 'khokhloma': return canvasTex((g, s) => {
      g.fillStyle = '#b81d24'; g.fillRect(0, 0, s, s)
      for (let i = 0; i < 6; i++) {
        const x = (i % 3) * 90 + 40, y = Math.floor(i / 3) * 130 + 60
        g.fillStyle = '#f2b51e'; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill()
        g.fillStyle = '#141414'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill()
        g.strokeStyle = '#f2b51e'; g.lineWidth = 6
        g.beginPath(); g.arc(x + 30, y + 30, 26, 3.5, 5.8); g.stroke()
        g.beginPath(); g.arc(x - 30, y - 28, 22, 0.4, 2.7); g.stroke()
      }
    }, 256, 2)
    case 'lunares': return canvasTex((g, s) => {
      g.fillStyle = '#d6232f'; g.fillRect(0, 0, s, s)
      g.fillStyle = '#fbf3e4'
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(i * 52 + (j % 2) * 26 + 13, j * 52 + 20, 10, 0, 7); g.fill() }
    }, 256, 2)
    default: return null
  }
}

function tileTexture() {
  return canvasTex((g, s) => {
    g.fillStyle = '#f7efdd'; g.fillRect(0, 0, s, s)
    g.strokeStyle = '#2f63c4'; g.lineWidth = 10; g.beginPath(); g.arc(s / 2, s / 2, s * 0.44, 0, 7); g.stroke()
    g.fillStyle = '#2f63c4'
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      g.save(); g.translate(s / 2 + Math.cos(a) * s * 0.3, s / 2 + Math.sin(a) * s * 0.3); g.rotate(a)
      g.beginPath(); g.ellipse(0, 0, 18, 8, 0, 0, 7); g.fill(); g.restore()
    }
    g.fillStyle = '#f1c232'; g.beginPath(); g.ellipse(s / 2, s / 2, 34, 26, 0.4, 0, 7); g.fill()
    g.fillStyle = '#3f9a52'; g.beginPath(); g.ellipse(s / 2 + 30, s / 2 - 24, 16, 7, -0.6, 0, 7); g.fill()
  }, 256)
}

/* ------------------------------------------------------------------ face & head helpers */

const HEAD_R = 0.95
/** A point on the head's surface: ax turns sideways (radians, + = character's left), ay up */
function onHead(ax: number, ay: number, lift = 0) {
  const r = HEAD_R + lift
  return new THREE.Vector3(Math.sin(ax) * Math.cos(ay) * r, Math.sin(ay) * r, Math.cos(ax) * Math.cos(ay) * r)
}
function face(obj: THREE.Object3D, ax: number, ay: number, lift = 0) {
  obj.position.copy(onHead(ax, ay, lift))
  obj.lookAt(onHead(ax, ay, lift + 1))
  return obj
}

const INK = '#1d1a24'

function eyes(kind: string): THREE.Object3D {
  const g = new THREE.Group()
  const ink = toon(INK)
  const dot = () => { const m = mesh(new THREE.SphereGeometry(0.1, 16, 12), ink); m.scale.set(1, 1.15, 0.45); return m }
  const arc = () => { const m = mesh(new THREE.TorusGeometry(0.1, 0.032, 8, 16, Math.PI), ink); return m }
  const big = () => {
    const e = new THREE.Group()
    const w = mesh(new THREE.SphereGeometry(0.17, 20, 16), toon('#ffffff')); w.scale.set(1, 1.1, 0.45); e.add(w)
    const p = mesh(new THREE.SphereGeometry(0.11, 16, 12), ink, 0, -0.01, 0.06); p.scale.set(1, 1.1, 0.5); e.add(p)
    e.add(mesh(new THREE.SphereGeometry(0.035, 8, 8), toon('#ffffff'), 0.04, 0.05, 0.11))
    return e
  }
  const make = (side: number): THREE.Object3D => {
    if (kind === 'happy' || (kind === 'wink' && side < 0)) return arc()
    if (kind === 'big') return big()
    return dot()
  }
  for (const side of [1, -1]) g.add(face(make(side), side * 0.34, 0.08, 0.02))
  return g
}

function mouth(kind: string): THREE.Object3D {
  const ink = toon('#5a1f2a')
  let m: THREE.Object3D
  if (kind === 'open') { m = mesh(new THREE.SphereGeometry(0.11, 16, 12), ink); m.scale.set(0.9, 1.1, 0.4) }
  else if (kind === 'grin') { m = mesh(new THREE.CircleGeometry(0.2, 20, Math.PI, Math.PI), ink) }
  else if (kind === 'calm') { m = mesh(new THREE.CapsuleGeometry(0.03, 0.18, 4, 8), toon(INK)); m.rotation.z = Math.PI / 2 }
  else { m = mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20, Math.PI), toon(INK)); m.rotation.z = Math.PI }
  const holder = new THREE.Group(); holder.add(m)
  return face(holder, 0, -0.27, 0.015)
}

function hair(kind: string, color: string): THREE.Object3D {
  const g = new THREE.Group()
  const mat = toon(color, { side: THREE.DoubleSide })
  const cap = (tl = 1.15) => { const m = mesh(new THREE.SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, 0, tl), mat); m.rotation.x = -0.32; return m }
  const back = (tl: number) => mesh(new THREE.SphereGeometry(1.0, 32, 20, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0.2, tl), mat)
  switch (kind) {
    case 'short': g.add(cap()); break
    case 'bob': g.add(cap(1.2), back(1.85)); break
    case 'long': {
      g.add(cap(1.2), back(2.1))
      const tail = mesh(new THREE.CapsuleGeometry(0.62, 0.9, 6, 16), mat, 0, -0.95, -0.42); tail.scale.set(1.2, 1, 0.55); g.add(tail)
      break
    }
    case 'bun': g.add(cap(1.2), mesh(new THREE.SphereGeometry(0.36, 20, 16), mat, 0, 0.95, -0.42)); break
    case 'curly': {
      const n = 60
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 1.6, r = Math.sqrt(1 - y * y), a = i * 2.39996
        const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
        if (p.z > 0.35 && p.y < 0.55) continue
        g.add(mesh(new THREE.SphereGeometry(0.26, 10, 8), mat, p.x * 0.98, p.y * 0.98, p.z * 0.98))
      }
      break
    }
  }
  return g
}

/* ------------------------------------------------------------------ accessories */

const GOLD = '#e3b341'

function extrude(points: [number, number][], depth: number) {
  const s = new THREE.Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 })
  geo.translate(0, 0, -depth / 2)
  return geo
}

/** Things worn on the head; built around the head centre */
function hat(id: string): THREE.Object3D | null {
  const g = new THREE.Group()
  switch (id) {
    case 'it-paglietta': {
      const straw = toon('#e9cf86')
      g.add(mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.06, 40), straw, 0, 0.7, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.44, 32), straw, 0, 0.93, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.87, 0.87, 0.14, 32), toon('#2f63c4'), 0, 0.8, 0))
      g.rotation.set(-0.08, 0, 0.08)
      return g
    }
    case 'it-arlecchino': {
      const pts: [number, number][] = []
      for (let i = 0; i <= 20; i++) { const a = Math.PI * (i / 20); pts.push([Math.cos(a) * 1.25, Math.sin(a) * 0.75]) }
      g.add(mesh(extrude(pts, 0.55), toon('#1b1b1b'), 0, 0.55, -0.1))
      const tail = mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), toon('#d9cfc0'), 0.35, 0.95, -0.5); tail.rotation.z = -0.9; g.add(tail)
      return g
    }
    case 'it-pulcinella': {
      const white = toon('#f6f2ea')
      const cone = mesh(new THREE.CylinderGeometry(0.16, 0.82, 1.9, 28), white, 0, 1.45, -0.05); cone.rotation.x = -0.15; g.add(cone)
      g.add(mesh(new THREE.TorusGeometry(0.84, 0.09, 10, 32), white, 0, 0.52, 0)).children.at(-1)!.rotation.x = Math.PI / 2
      g.add(mesh(new THREE.SphereGeometry(0.17, 12, 10), white, 0, 2.38, -0.2))
      return g
    }
    case 'it-chef': {
      const white = toon('#ffffff')
      g.add(mesh(new THREE.CylinderGeometry(0.78, 0.82, 0.55, 32), white, 0, 0.92, 0))
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(0.42, 16, 12), white, Math.cos(a) * 0.4, 1.35, Math.sin(a) * 0.4)) }
      g.add(mesh(new THREE.SphereGeometry(0.45, 16, 12), white, 0, 1.5, 0))
      return g
    }
    case 'en-bowler': {
      const black = toon('#232327')
      g.add(mesh(new THREE.SphereGeometry(0.84, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), black, 0, 0.62, 0))
      g.add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.05, 40), black, 0, 0.63, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 32), toon('#4a4a52'), 0, 0.7, 0))
      g.rotation.z = -0.06
      return g
    }
    case 'en-bearskin': {
      const fur = mesh(new THREE.CapsuleGeometry(0.88, 1.2, 8, 24), toon('#18181c'), 0, 1.25, -0.05); fur.scale.set(1, 1, 0.95); g.add(fur)
      g.add(mesh(new THREE.SphereGeometry(0.16, 12, 10), toon('#c8242f'), -0.82, 1.1, 0.1))
      const strap = mesh(new THREE.TorusGeometry(0.98, 0.03, 8, 32, Math.PI), toon(GOLD), 0, 0.15, 0.02); strap.rotation.z = Math.PI; g.add(strap)
      return g
    }
    case 'ru-ushanka': {
      const fur = toon('#7a5b45'), light = toon('#a98568')
      g.add(mesh(new THREE.CylinderGeometry(1.0, 1.05, 0.62, 28), fur, 0, 0.68, -0.02))
      g.add(mesh(new THREE.SphereGeometry(1.0, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), fur, 0, 0.98, -0.02)).children.at(-1)!.scale.set(1, 0.3, 1)
      for (const s of [1, -1]) { const f = mesh(new THREE.BoxGeometry(0.28, 0.78, 0.62), fur, s * 1.0, 0.12, -0.05); f.rotation.z = s * 0.12; g.add(f) }
      const fold = mesh(new THREE.BoxGeometry(1.85, 0.34, 0.24), light, 0, 0.58, 0.88); fold.rotation.x = -0.25; g.add(fold)
      return g
    }
    case 'ru-kokoshnik': {
      const red = toon('#c4233a')
      const k = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 40, 1, false, -Math.PI / 2, Math.PI), red, 0, 0.42, 0.1); k.rotation.x = Math.PI / 2; k.rotation.y = Math.PI / 2; g.add(k)
      const rim = mesh(new THREE.TorusGeometry(1.3, 0.05, 8, 40, Math.PI), toon(GOLD), 0, 0.42, 0.17); g.add(rim)
      for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), toon('#fffaf0'), Math.cos(a) * 1.05, 0.42 + Math.sin(a) * 1.05, 0.2)) }
      return g
    }
    case 'es-cordobes': {
      const black = toon('#1f1f23')
      g.add(mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.05, 40), black, 0, 0.7, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.8, 0.84, 0.4, 32), black, 0, 0.92, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 32), toon('#c8242f'), 0, 0.78, 0))
      g.rotation.set(-0.06, 0, -0.1)
      return g
    }
    case 'es-flor': {
      const f = new THREE.Group(), red = toon('#d81f3a')
      f.add(mesh(new THREE.SphereGeometry(0.17, 12, 10), toon('#a3122a')))
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; f.add(mesh(new THREE.SphereGeometry(0.16, 12, 10), red, Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.04)) }
      for (const s of [1, -1]) { const l = mesh(new THREE.SphereGeometry(0.16, 10, 8), toon('#3f9a52'), s * 0.32, -0.2, -0.08); l.scale.set(1, 0.4, 0.4); l.rotation.z = s * 0.6; f.add(l) }
      g.add(face(f, 1.15, 0.55, 0.12))
      return g
    }
    case 'fr-beret': {
      const b = mesh(new THREE.SphereGeometry(1.02, 32, 16), toon('#1f2747'), 0, 0.72, -0.05); b.scale.set(1.05, 0.34, 1.05); b.rotation.z = 0.28; g.add(b)
      g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), toon('#1f2747'), 0.1, 1.08, -0.05))
      return g
    }
  }
  return null
}

function faceThing(id: string, hairColor: string): THREE.Object3D | null {
  const g = new THREE.Group()
  const band = (from: number, to: number, mat: THREE.Material) =>
    mesh(new THREE.SphereGeometry(HEAD_R + 0.025, 32, 12, Math.PI / 2 - 0.85, 1.7, from, to - from), mat)
  switch (id) {
    case 'it-maschera': {
      const gold = toon(GOLD, { side: THREE.DoubleSide })
      g.add(band(1.22, 1.7, gold))
      const feather = mesh(new THREE.ConeGeometry(0.09, 0.9, 10), toon('#2aa39a'), -0.72, 0.55, 0.5); feather.rotation.z = 0.5; g.add(feather)
      return g
    }
    case 'it-mezzamaschera': {
      g.add(band(1.05, 1.72, toon('#151515', { side: THREE.DoubleSide })))
      const nose = mesh(new THREE.ConeGeometry(0.13, 0.42, 12), toon('#151515')); g.add(face(nose, 0, -0.06, 0.18)); nose.rotateX(Math.PI / 2)
      return g
    }
    case 'it-baffi': case 'fr-moustache': {
      const mat = toon(hairColor === '#e8d6a8' ? '#c9a46a' : hairColor)
      for (const s of [1, -1]) {
        const m = id === 'it-baffi'
          ? mesh(new THREE.TorusGeometry(0.15, 0.055, 8, 16, 2.4), mat)
          : mesh(new THREE.CapsuleGeometry(0.025, 0.2, 4, 8), mat)
        const holder = new THREE.Group(); holder.add(m)
        if (id === 'it-baffi') { m.rotation.z = s > 0 ? -2.9 : -0.6 + Math.PI; m.scale.x = s }
        else m.rotation.z = Math.PI / 2 + s * 0.25
        g.add(face(holder, s * 0.14, -0.14, 0.04))
      }
      return g
    }
    case 'all-glasses': case 'en-monocle': {
      const mat = toon(id === 'en-monocle' ? GOLD : '#202024')
      const sides = id === 'en-monocle' ? [-1] : [1, -1]
      for (const s of sides) g.add(face(mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 24), mat), s * 0.34, 0.08, 0.07))
      if (id === 'all-glasses') { const b = new THREE.Group(); b.add(mesh(new THREE.CapsuleGeometry(0.02, 0.16, 4, 6), mat).rotateZ(Math.PI / 2)); g.add(face(b, 0, 0.1, 0.1)) }
      else { const chain = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), mat); g.add(face(chain, -0.5, -0.35, 0.05)) }
      return g
    }
  }
  return null
}

/** Things around the neck; built in body space (neck at y ≈ 1.5) */
function neckThing(id: string): THREE.Object3D | null {
  const g = new THREE.Group()
  const ring = (r: number, tube: number, mat: THREE.Material, y: number, arc = Math.PI * 2, rot = 0) => {
    const m = mesh(new THREE.TorusGeometry(r, tube, 10, 32, arc), mat, 0, y, 0); m.rotation.set(Math.PI / 2, 0, rot); return m
  }
  switch (id) {
    case 'it-tricolore': {
      const cols = ['#2f9a52', '#fbf6ec', '#d8372f']
      cols.forEach((c, i) => g.add(ring(0.46, 0.13, toon(c), 1.5, (Math.PI * 2) / 3 + 0.02, (i * Math.PI * 2) / 3)))
      cols.forEach((c, i) => { const t = mesh(new THREE.BoxGeometry(0.1, 0.55, 0.06), toon(c), 0.12 + i * 0.1, 1.2, 0.55); t.rotation.z = 0.08; g.add(t) })
      return g
    }
    case 'fr-foulard': {
      g.add(ring(0.45, 0.1, toon('#d8372f'), 1.5))
      const tri = mesh(new THREE.ConeGeometry(0.28, 0.45, 3), toon('#d8372f'), 0, 1.25, 0.5); tri.rotation.set(Math.PI, 0, 0); tri.scale.z = 0.3; g.add(tri)
      return g
    }
    case 'en-bowtie': {
      const mat = toon('#c8242f')
      for (const s of [1, -1]) { const c = mesh(new THREE.ConeGeometry(0.15, 0.3, 4), mat, s * 0.15, 1.45, 0.5); c.rotation.z = s * Math.PI / 2; c.scale.z = 0.5; g.add(c) }
      g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), mat, 0, 1.45, 0.52))
      return g
    }
    case 'ru-beads': {
      const mat = toon('#d6283a')
      for (let row = 0; row < 2; row++) for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, r = 0.5 + row * 0.1
        g.add(mesh(new THREE.SphereGeometry(0.065 + row * 0.015, 10, 8), mat, Math.sin(a) * r, 1.47 - row * 0.1 - Math.max(0, Math.cos(a)) * 0.12 * row, Math.cos(a) * r))
      }
      return g
    }
    case 'es-volante': {
      g.add(ring(0.5, 0.11, toon('#d6232f'), 1.5), ring(0.56, 0.08, toon('#fbf3e4'), 1.4))
      return g
    }
  }
  return null
}

/** Things held in the right hand; grip at the origin, standing upright */
function heldThing(id: string): THREE.Object3D | null {
  const g = new THREE.Group()
  switch (id) {
    case 'it-pizza': {
      g.add(mesh(extrude([[0, -0.15], [-0.32, 0.6], [0.32, 0.6]], 0.06), toon('#f2c14e')))
      const crust = mesh(new THREE.CapsuleGeometry(0.06, 0.6, 4, 8), toon('#c98a3e'), 0, 0.62, 0); crust.rotation.z = Math.PI / 2; g.add(crust)
      for (const [x, y] of [[-0.1, 0.4], [0.12, 0.42], [0, 0.18]]) { const p = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), toon('#c62f2f'), x, y, 0.05); p.rotation.x = Math.PI / 2; g.add(p) }
      g.rotation.z = 0.2
      return g
    }
    case 'it-espresso': case 'en-teacup': {
      const cup = toon(id === 'it-espresso' ? '#fbfbfb' : '#f4b6c8')
      const r = id === 'it-espresso' ? 0.15 : 0.19
      g.add(mesh(new THREE.CylinderGeometry(r, r * 0.75, 0.2, 20), cup, 0, 0.12, 0))
      g.add(mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.01, 20), toon(id === 'it-espresso' ? '#4a2a17' : '#b06c3d'), 0, 0.22, 0))
      g.add(mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), cup, r + 0.03, 0.13, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.03, 24), cup, 0, 0.0, 0))
      return g
    }
    case 'it-gelato': {
      const cone = mesh(new THREE.ConeGeometry(0.16, 0.45, 16), toon('#d79a52'), 0, 0.05, 0); cone.rotation.x = Math.PI; g.add(cone)
      g.add(mesh(new THREE.SphereGeometry(0.18, 16, 12), toon('#f49ac1'), 0, 0.32, 0), mesh(new THREE.SphereGeometry(0.16, 16, 12), toon('#9fd88f'), 0, 0.55, 0))
      return g
    }
    case 'it-mandolino': case 'es-guitarra': {
      const wood = toon(id === 'it-mandolino' ? '#b8743a' : '#d39a55')
      if (id === 'it-mandolino') { const b = mesh(new THREE.SphereGeometry(0.3, 20, 16), wood, 0, 0, 0); b.scale.set(1, 1.25, 0.55); g.add(b) }
      else { g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 24), wood, 0, -0.05, 0).rotateX(Math.PI / 2), mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 24), wood, 0, 0.32, 0).rotateX(Math.PI / 2)) }
      g.add(mesh(new THREE.CircleGeometry(0.08, 16), toon('#2a1a10'), 0, 0.12, 0.18))
      g.add(mesh(new THREE.BoxGeometry(0.09, 0.75, 0.05), toon('#5b3a22'), 0, 0.72, 0.02))
      g.rotation.z = -0.45
      return g
    }
    case 'en-umbrella': {
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 8), toon('#2a2a30'), 0, 0.55, 0))
      g.add(mesh(new THREE.ConeGeometry(0.16, 0.8, 12), toon('#1d1d22'), 0, 0.85, 0))
      g.add(mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12, Math.PI), toon('#7a4a2a'), 0.1, -0.1, 0).rotateZ(Math.PI))
      g.rotation.z = 0.25
      return g
    }
    case 'ru-matryoshka': {
      const red = toon('#c4233a')
      const b = mesh(new THREE.SphereGeometry(0.24, 20, 16), red, 0, 0.1, 0); b.scale.set(1, 1.2, 1); g.add(b)
      g.add(mesh(new THREE.SphereGeometry(0.17, 20, 16), red, 0, 0.45, 0))
      g.add(mesh(new THREE.CircleGeometry(0.1, 16), toon('#ffe0c7'), 0, 0.45, 0.165))
      g.add(mesh(new THREE.CircleGeometry(0.1, 16), toon(GOLD), 0, 0.1, 0.245))
      return g
    }
    case 'ru-balalaika': {
      g.add(mesh(extrude([[-0.32, -0.15], [0.32, -0.15], [0, 0.35]], 0.1), toon('#c98a3e')))
      g.add(mesh(new THREE.CircleGeometry(0.06, 12), toon('#2a1a10'), 0, 0.02, 0.08))
      g.add(mesh(new THREE.BoxGeometry(0.07, 0.75, 0.05), toon('#5b3a22'), 0, 0.68, 0))
      g.rotation.z = -0.35
      return g
    }
    case 'es-abanico': {
      const fan = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.02, 28, 1, false, -Math.PI / 2, Math.PI), toon('#d6232f', { side: THREE.DoubleSide }), 0, 0.12, 0)
      fan.rotation.x = Math.PI / 2; fan.rotation.y = Math.PI / 2; g.add(fan)
      g.add(mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 28, Math.PI), toon('#1b1b1b'), 0, 0.12, 0.01))
      g.rotation.z = 0.2
      return g
    }
    case 'fr-baguette': {
      const b = mesh(new THREE.CapsuleGeometry(0.09, 1.0, 6, 12), toon('#d6a05a'), 0, 0.3, 0); b.rotation.z = 0.5; g.add(b)
      for (let i = -1; i <= 1; i++) { const c = mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), toon('#f3d49a'), -0.07 + i * -0.22 + 0.07, 0.3 + i * 0.38, 0.08); c.rotation.z = 1.2; g.add(c) }
      return g
    }
    case 'fr-croissant': {
      const c = mesh(new THREE.TorusGeometry(0.2, 0.1, 10, 20, Math.PI * 1.25), toon('#d89a4a'), 0, 0.2, 0); c.rotation.z = Math.PI * 0.12; g.add(c)
      return g
    }
  }
  return null
}

/* ------------------------------------------------------------------ the character */

interface Rig { root: THREE.Group; body: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group; held: THREE.Object3D | null }

function buildCharacter(spec: AvatarSpec): Rig {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  // the tile and its shadow
  const tileTop = toon('#ffffff', { map: tileTexture() })
  const tile = mesh(new THREE.CylinderGeometry(1.45, 1.5, 0.24, 48), [toon('#efe2c8'), tileTop, tileTop] as unknown as THREE.Material, 0, 0, 0)
  root.add(tile)
  const shadow = mesh(new THREE.CircleGeometry(0.85, 32), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22 }), 0, 0.125, 0)
  shadow.rotation.x = -Math.PI / 2
  root.add(shadow)

  // body: a bean, dressed
  const tex = outfitTexture(spec.outfit)
  const cloth = toon(tex ? '#ffffff' : spec.outfitColor, tex ? { map: tex } : {})
  const pts = [[0, 0.14], [0.58, 0.16], [0.74, 0.35], [0.78, 0.7], [0.72, 1.05], [0.58, 1.35], [0.36, 1.55], [0, 1.6]].map(([x, y]) => new THREE.Vector2(x, y))
  body.add(mesh(new THREE.LatheGeometry(pts, 40), cloth))
  if (spec.outfit === 'plain') body.add(mesh(new THREE.CylinderGeometry(0.75, 0.74, 0.12, 40), toon('#26324d'), 0, 0.5, 0))
  if (spec.outfit === 'pulcinella') body.add(mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.1, 40), toon('#1b1b1b'), 0, 0.6, 0))

  // arms
  const skin = toon(spec.skin)
  const arm = (side: number) => {
    const a = new THREE.Group()
    a.position.set(side * 0.62, 1.32, 0)
    a.add(mesh(new THREE.CapsuleGeometry(0.16, 0.4, 4, 12), cloth, 0, -0.3, 0))
    a.add(mesh(new THREE.SphereGeometry(0.17, 14, 10), skin, 0, -0.62, 0))
    a.rotation.z = side * 0.4
    body.add(a)
    return a
  }
  const armL = arm(-1), armR = arm(1)

  // head
  const head = new THREE.Group()
  head.position.set(0, 2.42, 0)
  body.add(head)
  const skull = mesh(new THREE.SphereGeometry(HEAD_R, 40, 28), skin); skull.scale.set(1, 0.96, 0.96); head.add(skull)
  for (const s of [1, -1]) {
    const ear = mesh(new THREE.SphereGeometry(0.16, 12, 10), skin, s * 0.93, -0.02, -0.05); ear.scale.set(0.5, 1, 0.8); head.add(ear)
    const cheek = mesh(new THREE.CircleGeometry(0.13, 16), new THREE.MeshBasicMaterial({ color: '#ff8f8f', transparent: true, opacity: 0.45 }))
    head.add(face(cheek, s * 0.56, -0.16, 0.012))
  }
  head.add(face(mesh(new THREE.SphereGeometry(0.08, 12, 10), skin), 0, -0.07, 0.0))
  head.add(eyes(spec.eyes), mouth(spec.mouth))
  const h = hat(spec.hat)
  const hatHides = ['en-bearskin', 'ru-ushanka', 'it-pulcinella'].includes(spec.hat)
  if (!(hatHides && ['short', 'curly', 'bun'].includes(spec.hair))) head.add(hair(spec.hair, spec.hairColor))
  if (h) head.add(h)
  const f = faceThing(spec.face, spec.hairColor)
  if (f) head.add(f)
  const nk = neckThing(spec.neck)
  if (nk) body.add(nk)

  let held: THREE.Object3D | null = null
  const item = heldThing(spec.held)
  if (item) {
    held = new THREE.Group()
    held.add(item)
    held.position.set(0, -0.68, 0.05)
    armR.add(held)
  }
  return { root, body, head, armL, armR, held }
}

function disposeTree(o: THREE.Object3D) {
  o.traverse(c => {
    const m = c as THREE.Mesh
    if (m.geometry) m.geometry.dispose()
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
    for (const mat of mats) { const mm = mat as THREE.MeshToonMaterial; if (mm.map) mm.map.dispose(); mat.dispose() }
  })
}

/* ------------------------------------------------------------------ confetti */

const CONFETTI = ['#e8693f', '#f6d047', '#4fbf7f', '#3d7bd9', '#e26d8f', '#fbf3e4']
class Confetti {
  mesh: THREE.InstancedMesh
  p: { pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Euler; spin: THREE.Vector3; life: number }[] = []
  dummy = new THREE.Object3D()
  constructor(count = 140) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), count)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      this.mesh.setColorAt(i, c.set(CONFETTI[i % CONFETTI.length]))
      this.p.push({ pos: new THREE.Vector3(0, -99, 0), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), life: 0 })
    }
    this.mesh.frustumCulled = false
  }
  burst() {
    for (const q of this.p) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 3
      q.pos.set(0, 2.4, 0)
      q.vel.set(Math.cos(a) * s * 0.6, 5 + Math.random() * 4, Math.sin(a) * s * 0.6)
      q.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8)
      q.life = 3 + Math.random()
    }
  }
  tick(dt: number) {
    this.p.forEach((q, i) => {
      if (q.life > 0) {
        q.life -= dt
        q.vel.y -= 9 * dt
        q.vel.multiplyScalar(0.985)
        q.pos.addScaledVector(q.vel, dt)
        q.rot.x += q.spin.x * dt; q.rot.y += q.spin.y * dt; q.rot.z += q.spin.z * dt
      } else q.pos.y = -99
      this.dummy.position.copy(q.pos); this.dummy.rotation.copy(q.rot); this.dummy.updateMatrix()
      this.mesh.setMatrixAt(i, this.dummy.matrix)
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/* ------------------------------------------------------------------ the stage */

export interface StageOptions { framing?: 'full' | 'bust'; interactive?: boolean; turntable?: boolean }

export class AvatarStage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private rig: Rig | null = null
  private confetti: Confetti | null = null
  private pose: Pose = 'idle'
  private poseT = 0
  private yaw = 0
  private dragYaw = 0
  private drag: { x: number; yaw: number } | null = null
  private raf = 0
  private last = performance.now()
  private clock = 0
  private ro: ResizeObserver
  private visible = true
  private io: IntersectionObserver | null = null

  constructor(private canvas: HTMLCanvasElement, private opts: StageOptions = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
    this.frame()
    this.scene.add(new THREE.HemisphereLight('#fff6e6', '#55607a', 1.3))
    const sun = new THREE.DirectionalLight('#ffffff', 2.1)
    sun.position.set(3, 6, 5)
    this.scene.add(sun)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver(e => { this.visible = e[0]?.isIntersecting ?? true })
      this.io.observe(canvas)
    }
    if (opts.interactive) {
      canvas.style.touchAction = 'pan-y'
      canvas.addEventListener('pointerdown', this.onDown)
      window.addEventListener('pointermove', this.onMove)
      window.addEventListener('pointerup', this.onUp)
    }
    this.loop()
  }

  private frame() {
    if (this.opts.framing === 'bust') { this.camera.position.set(0, 2.5, 5.2); this.camera.lookAt(0, 2.15, 0) }
    else { this.camera.position.set(0, 2.3, 8.6); this.camera.lookAt(0, 1.65, 0) }
  }

  private resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private onDown = (e: PointerEvent) => { this.drag = { x: e.clientX, yaw: this.dragYaw } }
  private onMove = (e: PointerEvent) => { if (this.drag) this.dragYaw = this.drag.yaw + (e.clientX - this.drag.x) * 0.012 }
  private onUp = () => { this.drag = null }

  setSpec(spec: AvatarSpec) {
    if (this.rig) { this.scene.remove(this.rig.root); disposeTree(this.rig.root) }
    this.rig = buildCharacter(spec)
    this.scene.add(this.rig.root)
  }

  setPose(p: Pose) { if (p !== this.pose) { this.pose = p; this.poseT = 0 } }

  celebrate() {
    if (!this.confetti) { this.confetti = new Confetti(); this.scene.add(this.confetti.mesh) }
    this.confetti.burst()
    this.setPose('cheer')
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    if (!this.visible || document.hidden || !this.rig) return
    this.clock += dt
    this.poseT += dt
    this.animate(dt)
    this.confetti?.tick(dt)
    this.renderer.render(this.scene, this.camera)
  }

  private animate(dt: number) {
    const r = this.rig!, t = this.clock, k = Math.min(1, dt * 8)
    const lerp = (a: number, b: number) => a + (b - a) * k
    let y = Math.sin(t * 2.2) * 0.03, headX = Math.sin(t * 1.1) * 0.04, headZ = Math.sin(t * 0.8) * 0.05
    let lz = -0.4 + Math.sin(t * 2.2) * 0.04, rz = 0.4 - Math.sin(t * 2.2) * 0.04, rx = r.held ? -0.9 : 0, lx = 0
    let turn = this.opts.turntable ? Math.sin(t * 0.45) * 0.45 : Math.sin(t * 0.5) * 0.12
    if (this.pose === 'cheer') {
      y = Math.abs(Math.sin(t * 7)) * 0.4
      lz = -2.5 + Math.sin(t * 14) * 0.15; rz = 2.5 - Math.sin(t * 14) * 0.15; rx = 0
      headX = -0.15
      turn = this.poseT < 0.8 ? this.poseT * Math.PI * 2.5 : Math.sin(t) * 0.2
      if (this.poseT > 2.6 && !this.opts.turntable) this.setPose('idle')
    } else if (this.pose === 'sad') {
      y = -0.04; headX = 0.35; headZ = Math.sin(t * 9) * 0.04 * Math.max(0, 1 - this.poseT)
      lz = -0.12; rz = 0.12
      if (this.poseT > 1.8) this.setPose('idle')
    } else if (this.pose === 'think') {
      headZ = 0.15; lx = -2.2; lz = -0.6
    }
    r.body.position.y = lerp(r.body.position.y, y)
    r.head.rotation.x = lerp(r.head.rotation.x, headX)
    r.head.rotation.z = lerp(r.head.rotation.z, headZ)
    r.armL.rotation.z = lerp(r.armL.rotation.z, lz)
    r.armR.rotation.z = lerp(r.armR.rotation.z, rz)
    r.armR.rotation.x = lerp(r.armR.rotation.x, rx)
    r.armL.rotation.x = lerp(r.armL.rotation.x, lx)
    // keep the held thing upright whatever the arm does
    if (r.held) r.held.quaternion.copy(r.armR.quaternion).invert()
    this.yaw = lerp(this.yaw, turn)
    r.root.rotation.y = this.yaw + this.dragYaw
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.io?.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onDown)
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    if (this.rig) disposeTree(this.rig.root)
    if (this.confetti) { this.confetti.mesh.geometry.dispose(); (this.confetti.mesh.material as THREE.Material).dispose() }
    this.renderer.dispose()
  }
}

/* ------------------------------------------------------------------ portraits */

const portraits = new Map<string, string>()
/** A still portrait (PNG data URL) for small places like the top bar; one shared renderer, cached per look */
export function avatarPortrait(spec: AvatarSpec, px = 128): string {
  const key = JSON.stringify(spec) + px
  const hit = portraits.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = px
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#fff6e6', '#55607a', 1.3))
  const sun = new THREE.DirectionalLight('#ffffff', 2.1); sun.position.set(3, 6, 5); scene.add(sun)
  const rig = buildCharacter(spec)
  rig.root.rotation.y = -0.25
  rig.armL.rotation.z = -0.4; rig.armR.rotation.z = 0.4
  if (rig.held) { rig.armR.rotation.x = -0.9; rig.armR.updateMatrix(); rig.held.quaternion.copy(rig.armR.quaternion).invert() }
  scene.add(rig.root)
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  cam.position.set(0, 2.9, 6.2); cam.lookAt(0, 2.35, 0)
  renderer.render(scene, cam)
  const url = canvas.toDataURL('image/png')
  disposeTree(rig.root)
  renderer.dispose()
  renderer.forceContextLoss()
  portraits.set(key, url)
  return url
}

/* ------------------------------------------------------------------ little figures for the map */

export type FigurePose = 'idle' | 'talk'
const figures = new Map<string, string>()
let figureRenderer: THREE.WebGLRenderer | null = null

/**
 * A whole small character as a still image (PNG data URL, transparent), for the other learners standing about on
 * the map: 'idle' with arms down, 'talk' with the right hand up in front, the Italian way of making a point.
 * They face three-quarters to the right; the map mirrors them with CSS to face left. One WebGL context is shared
 * by every figure and results are cached, so a crowd costs a few renders once.
 */
export function avatarFigure(spec: AvatarSpec, pose: FigurePose = 'idle', w = 120, h = 165): string {
  const key = `${JSON.stringify(spec)}|${pose}|${w}x${h}`
  const hit = figures.get(key)
  if (hit) return hit
  if (!figureRenderer) {
    figureRenderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true, preserveDrawingBuffer: true })
    figureRenderer.outputColorSpace = THREE.SRGBColorSpace
  }
  const renderer = figureRenderer
  renderer.setPixelRatio(1)
  renderer.setSize(w, h, false)
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#fff6e6', '#55607a', 1.35))
  const sun = new THREE.DirectionalLight('#ffffff', 2.1); sun.position.set(3, 6, 5); scene.add(sun)
  const rig = buildCharacter(spec)
  // no tile underfoot on the map: they stand on the grass (the map draws a soft shadow)
  for (const c of rig.root.children) if (c !== rig.body) c.visible = false
  rig.root.rotation.y = 0.55
  rig.armL.rotation.z = -0.35
  if (pose === 'talk') { rig.armR.rotation.x = -1.35; rig.armR.rotation.z = 0.25; rig.head.rotation.z = -0.08 }
  else { rig.armR.rotation.z = 0.35; if (rig.held) rig.armR.rotation.x = -0.9 }
  rig.armR.updateMatrix()
  if (rig.held) rig.held.quaternion.copy(rig.armR.quaternion).invert()
  scene.add(rig.root)
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50)
  cam.position.set(0, 2.1, 9.6); cam.lookAt(0, 1.8, 0)
  renderer.render(scene, cam)
  const url = renderer.domElement.toDataURL('image/png')
  disposeTree(rig.root)
  figures.set(key, url)
  return url
}
