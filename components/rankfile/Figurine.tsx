import { useEffect, useRef } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import { maple } from '../../lib/rankfile/materials'
import Avatar, { AV_BODIES, AV_TRIMS, CLOAKS, Decals, FREE, isScarf, SCARVES } from './Avatar'
import styles from './RankFile.module.css'

function sculpt(a: AvatarSpec, decals: Element, render: () => void) {
  // Publish a single complete portrait once all its SVG layers have settled.
  const layers = new T.LoadingManager()
  layers.onLoad = render
  const loader = new T.TextureLoader(layers)
  const group = new T.Group()
  // A satin stain lets the grain show through the player’s chosen colours.
  const stock = maple()
  const paint = (color: string) =>
    new T.MeshStandardMaterial({
      color: new T.Color(color).lerp(new T.Color('#ffedc9'), 0.045),
      map: stock,
      roughness: .59,
      flatShading: false,
    })
  const colour = AV_BODIES[a.c % AV_BODIES.length]
  const body = paint(colour.fill)
  const trim = paint(AV_TRIMS[a.r % AV_TRIMS.length].fill)
  function add(geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z = 0) {
    const mesh = new T.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const ball = (r: number, x: number, y: number, z = 0, m = body) => add(new T.SphereGeometry(r, 18, 12), m, x, y, z)
  function ring(radius: number, thickness: number, y: number, material = body) {
    const mesh = add(new T.TorusGeometry(radius, thickness, 8, 32), material, 0, y)
    mesh.rotation.x = Math.PI / 2
    return mesh
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat = body) =>
    add(new RoundedBoxGeometry(w, h, d, 3, 0.055), mat, x, y, z)
  // Turned pedestal, flared waist and rounded head.
  const profile = [
    [0, -1.34],
    [0.89, -1.34],
    [0.97, -1.31],
    [1, -1.25],
    [1, -1.16],
    [0.97, -1.11],
    [0.87, -1.08],
    [0.79, -1.05],
    [0.57, -0.44],
    [0.59, -0.39],
    [0.7, -0.36],
    [0.74, -0.31],
    [0.74, 0.72],
    [0.72, 0.8],
    [0.66, 0.84],
    [0, 0.84],
  ]
  add(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      48,
    ),
    body,
    0,
    0,
  )
  // Contrasting inlay around the turned foot.
  const edge = paint(colour.shade)
  for (const [layer, material] of [edge, body, trim, body, body].entries()) {
    add(new T.CylinderGeometry(1.012, 1.012, 0.037, 32), material, 0, -1.29 + layer * 0.037)
  }
  ring(0.75, 0.085, 0.74, a.p === 4 ? trim : body)
  const tau = Math.PI * 2
  switch (a.p % 6) {
    case 0:
      ball(0.46, 0, 1.02)
      break
    case 1:
      for (const x of [-0.42, 0.42]) add(new T.ConeGeometry(0.22, 0.62, 16), body, x, 1.06).rotation.z = -x * 0.55
      for (let i = 0; i < 7; i++) ball(0.23, 0, 1.03 - i * 0.21, -0.27 - Math.min(i * 0.16, 0.5), trim)
      break
    case 2:
      ball(0.46, 0, 1).scale.y = 1.14
      box(0.08, 0.47, 0.12, 0.16, 1.23, 0.36, trim).rotation.z = -0.55
      ball(0.12, 0, 1.55, 0, trim)
      break
    case 3:
      add(new T.CylinderGeometry(0.915, 0.82, 0.22, 64), body, 0, 0.82)
      for (let i = 0; i < 8; i++) {
        const angle = (i * tau) / 8
        box(0.39, 0.34, 0.29, 0.69 * Math.sin(angle), 1, 0.69 * Math.cos(angle)).rotation.y = angle
      }
      break
    case 4: {
      // A single, flared circlet with a rolled scalloped edge and inset gems.
      const peaks = 8
      const crown = new T.CylinderGeometry(0.87, 0.75, 1, 128, 8, true)
      const points = crown.attributes.position
      for (let i = 0; i < points.count; i++) {
        const phi = Math.atan2(points.getX(i), points.getZ(i))
        const rise = Math.pow((1 + Math.cos(peaks * phi)) * 0.5, 2)
        points.setY(i, 0.77 + (points.getY(i) + 0.5) * (0.24 + 0.27 * rise))
      }
      crown.computeVertexNormals()
      trim.side = T.DoubleSide
      add(crown, trim, 0, 0)
      const edge = Array.from({ length: 128 }, (_, i) => {
        const phi = (i * tau) / 128
        return new T.Vector3(
          0.87 * Math.sin(phi),
          1.01 + 0.27 * Math.pow((1 + Math.cos(peaks * phi)) * 0.5, 2),
          0.87 * Math.cos(phi),
        )
      })
      const gold = paint('#ffc85b')
      add(new T.TubeGeometry(new T.CatmullRomCurve3(edge, true), 128, 0.027, 8, true), gold, 0, 0)
      ring(0.786, 0.034, 0.846, gold)
      for (let i = 0; i < peaks; i++) {
        const angle = (i * tau) / peaks
        ball(0.074, 0.87 * Math.sin(angle), 1.3, 0.87 * Math.cos(angle), gold)
        ball(0.065, 0.84 * Math.sin(angle), 1.035, 0.84 * Math.cos(angle), body)
      }
      break
    }
    case 5:
      ball(0.38, 0, 0.91)
      box(0.14, 0.57, 0.15, 0, 1.38, 0, trim)
      box(0.48, 0.14, 0.15, 0, 1.44, 0, trim)
  }
  const ink = paint('#241525')
  const shine = paint('#fffcf4')
  const heart = new T.Shape()
  heart.moveTo(0, -0.14)
  heart.bezierCurveTo(-0.36, 0.1, -0.1, 0.22, 0, 0.1)
  heart.bezierCurveTo(0.1, 0.22, 0.36, 0.1, 0, -0.14)
  function jewel(x: number, y: number, z: number, scale: number) {
    const mesh = add(
      new T.ExtrudeGeometry(heart, { depth: 0.028, bevelSize: 0.014, bevelThickness: 0.018, bevelSegments: 5 }),
      paint('#ee2656'),
      x,
      y,
      z,
    )
    mesh.scale.setScalar(scale)
    mesh.rotation.y = x * 1.35
    ball(0.024 * scale, x - 0.055 * scale, y + 0.08 * scale, z + 0.068 * scale, shine)
  }
  const eyes: T.Object3D[] = []
  for (const x of [-0.314, 0.314]) {
    const first = group.children.length
    if (a.e === 6) jewel(x, 0.22, 0.68, 0.94)
    if (a.e === 0 || a.e === 1) {
      const eye = ball(0.16, x, 0.227, 0.681, ink)
      eye.scale.set(a.e === 0 ? .61 : .9, a.e === 0 ? .61 : 1.22, .5)
      eye.rotation.y = x * 1.34
      ball(0.042, x + 0.016, 0.293, 0.759, shine)
      ball(0.017, x - 0.025, 0.182, 0.765, shine)
    }
    eyes.push(...group.children.slice(first))
    if (a.w === 1) {
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(x - 0.103, 0.512, 0.68 + x * 0.052),
        new T.Vector3(x, 0.625, 0.716),
        new T.Vector3(x + 0.103, 0.512, 0.68 - x * 0.052),
      )
      add(new T.TubeGeometry(curve, 22, 0.031, 10), ink, 0, 0)
    }
  }
  if (a.m === 12) {
    for (const x of [-0.036, 0.036]) box(0.067, 0.082, 0.039, x, -0.119, 0.756, shine)
  }
  if (a.f === 8) {
    const plaster = box(0.23, 0.105, 0.044, -0.487, 0.004, 0.562, paint('#ffcc95'))
    plaster.rotation.set(0, -0.72, 0.23)
    const pad = box(0.1, 0.1, 0.045, -0.506, 0.004, 0.58, paint('#e89851'))
    pad.rotation.copy(plaster.rotation)
  }
  if (a.g === 1) {
    for (const x of [-0.32, 0.32]) {
      add(new T.TorusGeometry(0.249, 0.025, 16, 64), trim, x, 0.25, 0.825).rotation.y = x * 0.75
      box(0.08, 0.07, 0.63, x * 1.86, 0.265, 0.44, trim)
    }
    box(0.19, 0.049, 0.055, 0, 0.25, 0.885, trim)
  }
  // Trophies from the unit bosses are modelled rather than printed on.
  const brass = () => paint('#ffc93c')
  if (a.g === 15) {
    add(new T.TorusGeometry(0.262, 0.041, 16, 64), brass(), 0.32, 0.25, 0.825).rotation.y = 0.24
    for (let i = 0; i < 12; i++) {
      const t = i / 11
      ball(0.022, 0.56 + 0.13 * Math.sin(t * 2.6), 0.17 - t * 0.62, 0.72 - 0.05 * t, brass())
    }
  }
  if (a.n === 15) {
    for (const side of [-1, 1]) {
      const pad = ball(0.3, side * 0.72, -0.27, 0.06, brass())
      pad.scale.set(1.05, 0.34, 0.95)
      pad.rotation.z = -side * 0.22
      for (let i = 0; i < 9; i++) {
        const turn = (i / 8 - 0.5) * 2.5
        const cord = add(new T.CylinderGeometry(0.03, 0.022, 0.21, 8), paint('#e7a52b'), side * (0.72 + 0.27 * Math.cos(turn)), -0.44, 0.06 + 0.26 * Math.sin(turn))
        cord.rotation.z = side * 0.14
      }
    }
    // the sash, a band tilted round the chest
    const sash = add(new T.CylinderGeometry(0.7, 0.86, 0.2, 48, 1, true), Object.assign(paint('#b93a3a'), { side: T.DoubleSide }), 0, -0.68)
    sash.rotation.z = -0.3
    sash.scale.set(1.06, 1, 1.02)
  }
  if (a.n === 16) {
    const at = (r: number, x: number, y: number, z: number, m: T.Material) => { const o = ball(r, x, y, z, m as typeof body); o.scale.z = 0.45; return o }
    for (const x of [-0.09, 0.09]) box(0.12, 0.42, 0.03, 0.16 + x, -0.86, 0.86, paint('#2c7a66')).rotation.set(-0.32, 0, x * 2)
    for (let i = 0; i < 12; i++) at(0.085, 0.16 + 0.19 * Math.cos((i / 12) * tau), -0.6 + 0.19 * Math.sin((i / 12) * tau), 0.74, paint('#38a488'))
    at(0.17, 0.16, -0.6, 0.78, brass())
  }
  if (a.n === 17) {
    // a high, open collar with a star for a clasp
    const collar = add(new T.CylinderGeometry(1.02, 0.7, 0.52, 48, 1, true, 0.62, tau - 1.24), Object.assign(paint('#26315f'), { side: T.DoubleSide }), 0, -0.08)
    collar.scale.z = 0.96
    const spark = new T.Shape(Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 0.065 : 0.15, turn = (i / 10) * tau
      return new T.Vector2(r * Math.sin(turn), r * Math.cos(turn))
    }))
    add(new T.ExtrudeGeometry(spark, { depth: 0.04, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), brass(), 0, -0.44, 0.72)
  }
  if (a.n === 18) {
    const fur = paint('#fffaf0'), tail = paint('#33211a')
    for (let i = 0; i < 26; i++) {
      const turn = (i / 26) * tau, r = 0.76
      ball(0.17 + 0.02 * (i % 3), r * Math.sin(turn), -0.43 - 0.05 * (i % 2), r * Math.cos(turn), fur)
      if (i % 2) ball(0.035, 0.95 * Math.sin(turn), -0.5, 0.95 * Math.cos(turn), tail).scale.y = 1.7
    }
  }
  if (isScarf(a.n)) {
    const wool = paint(SCARVES[a.n - 9] ?? '#33b7f5')

    ring(0.68, 0.122, -0.407, wool).rotation.x += 0.093
    ring(0.672, 0.112, -0.526, wool).rotation.x -= 0.06
    const fold = new T.CatmullRomCurve3(
      [
        [0.36, -0.44, 0.68],
        [0.49, -0.57, 0.632],
        [0.518, -0.76, 0.576],
        [0.59, -0.974, 0.632],
      ].map(([x, y, z]) => new T.Vector3(x, y, z)),
    )
    const ribbon = new T.TubeGeometry(fold, 30, 0.133, 24)
    const pos = ribbon.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const center = fold.getPointAt(Math.floor(i / 25) / 30)
      pos.setZ(i, center.z + (pos.getZ(i) - center.z) * 0.46)
    }
    ribbon.computeVertexNormals()
    add(ribbon, wool, 0, 0)
    ball(0.159, 0.406, -0.46, 0.658, wool).scale.set(0.93, 1.03, 0.82)
    for (let i = 0; i < 6; i++) ball(0.027, 0.493 + i * 0.04, -0.986 + 0.013 * i, 0.632, wool).scale.y = 1.8
  }
  if (CLOAKS[a.n])
    add(
      new T.CylinderGeometry(0.68, 1.14, 0.91, 40, 1, true, 1.15, 4),
      Object.assign(paint(a.n === 8 ? '#dc5253' : CLOAKS[a.n]), { side: T.DoubleSide }),
      0,
      -0.8,
    )
  // Project the same vector customisations used by the profile icons onto the curved surfaces.
  function decal(index: number, top: number, bottom: number, height: number, y: number, arc: number, repeats = 1) {
    const svg = new XMLSerializer().serializeToString(decals.children[index])
    const map = loader.load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
    map.colorSpace = T.SRGBColorSpace
    if (repeats > 1) {
      map.wrapS = T.RepeatWrapping
      map.repeat.x = repeats
      map.offset.x = .5
    }
    const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    const decal = add(new T.CylinderGeometry(top, bottom, height, 64, 1, true, -arc / 2, arc), mat, 0, y)
    decal.renderOrder = index === 1 ? 2 : 1
    decal.castShadow = false
    return decal
  }
  const face = decal(0, 0.744, 0.744, 1.03, 0.205, 2.4)
  const closed = decals.children[3] && decal(3, 0.744, 0.744, 1.03, 0.205, 2.4)
  if (closed) closed.visible = false
  // Four repeats centre a motif at each quarter turn. Keep neckwear above the stain.
  if (a.t) decal(2, .578, .798, .61, -.745, tau, 4)
  if (a.n && !isScarf(a.n) && a.n < FREE.n) decal(1, .584, .805, .61, -.745, 2.25)
  return { group, blink(shut: boolean) {
    if (!closed) return
    closed.visible = shut
    face.visible = !shut
    for (const part of eyes) part.visible = !shut
    render()
  } }
}

// Small portraits share a WebGL context. Copy each finished frame to its own
// canvas so a populated course never exhausts the browser’s context limit.
let portraitRenderer: T.WebGLRenderer | undefined

export default function Figurine({ spec, interactive = false, reaction, frameless = false, facing = 0 }: { spec: AvatarSpec; facing?: number; frameless?: boolean; interactive?: boolean; reaction?: 'cheer' | 'slump' }) {
  const canBlink = frameless && ![2,4,6,7,8,12,13].includes(spec.e)
  const canvas = useRef<HTMLCanvasElement>(null)
  const marks = useRef<HTMLSpanElement>(null)
  const angle = useRef(0)
  const loaded = useRef(false)
  const draw = useRef(() => {})
  const scene = useRef<T.Scene | null>(null)
  useEffect(() => {
    const el = canvas.current!
    let renderer: T.WebGLRenderer
    try {
      renderer = interactive
        ? new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true })
        : (portraitRenderer ??= new T.WebGLRenderer({ alpha: true, antialias: true }))
    } catch {
      el.hidden = true
      return
    }
    renderer.shadowMap.enabled = interactive
    renderer.shadowMap.type = T.PCFShadowMap
    const world = new T.Scene()
    scene.current = world
    const camera = new T.OrthographicCamera(-1.78, 1.78, 1.78, -1.78, 0.1, 30)
    camera.position.set(0, 1.75, 9)
    camera.lookAt(0, 0.09, 0)
    const sun = new T.DirectionalLight(0xffedcd, 1.85)
    sun.position.set(-3, 5, 5)
    sun.castShadow = interactive
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.012
    sun.shadow.bias = -0.0002
    sun.shadow.radius = 5
    const rim = new T.DirectionalLight(0xffedd2, 1.65)
    rim.position.set(3, 3, -4)
    world.add(sun, rim, new T.HemisphereLight(0xfff9ef, 0xead8dc, 1.82))
    const target = interactive ? null : el.getContext('2d')
    const size = interactive ? 720 : 384
    if (target) el.width = el.height = size
    if (renderer.domElement.width !== size || renderer.domElement.height !== size) renderer.setSize(size, size, false)
    draw.current = () => {
      if (!loaded.current) return
      world.rotation.y = angle.current
      renderer.render(world, camera)
      if (target) {
        target.clearRect(0, 0, size, size)
        target.drawImage(renderer.domElement, 0, 0)
      }
      el.dataset.ready = 'true'
    }
    return () => {
      draw.current = () => {}
      scene.current = null
      sun.shadow.dispose()
      if (interactive) renderer.dispose()
    }
  }, [interactive])
  useEffect(() => {
    const world = scene.current
    if (!world) return
    let active = true
    loaded.current = false
    const { group: model, blink } = sculpt(spec, marks.current!, () => {
      if (!active) return
      loaded.current = true
      draw.current()
    })
    model.rotation.y = facing * .34
    world.add(model)
    // Only redraw for closing and reopening the eyes, never on a continuous loop.
    let timer: number | undefined
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const rest = () => {
      timer = window.setTimeout(() => {
        if (document.hidden || motion.matches) return rest()
        blink(true)
        timer = window.setTimeout(() => { blink(false); rest() }, 135)
      }, 3200 + Math.random() * 4800)
    }
    if (canBlink) rest()
    return () => {
      active = false
      window.clearTimeout(timer)
      world.remove(model)
      const maps = new Set<T.Texture>()
      model.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          if (o.material.map) maps.add(o.material.map)
          o.material.dispose()
        }
      })
      maps.forEach((map) => map.dispose())
    }
  }, [spec, interactive, facing, canBlink])
  useEffect(() => {
    const world = scene.current
    const el = canvas.current
    if (!world || !el || !reaction || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let frame = 0
    const pose = (now: number) => {
      const t = Math.min(1, (now - start) / 850)
      if (reaction === 'cheer') {
        // Two hops, with a smaller second landing and a turn toward the viewer.
        const phase = t * 2 % 1
        el.style.transform = `translateY(${-4 * phase * (1 - phase) * (t < .5 ? 13 : 7)}%)`
        world.rotation.z = Math.sin(t * Math.PI * 2) * .17
        angle.current = Math.sin(t * Math.PI * 2) * .55
      } else {
        const bow = 1 - (1 - t) ** 3
        world.rotation.x = .33 * bow
        angle.current = Math.sin(t * Math.PI * 5) * (1 - t) * .38
        world.position.y = -.14 * bow
      }
      draw.current()
      if (t < 1) frame = requestAnimationFrame(pose)
    }
    frame = requestAnimationFrame(pose)
    return () => {
      cancelAnimationFrame(frame)
      el.style.transform = ''
      angle.current = 0
      world.position.y = world.rotation.x = world.rotation.z = 0
      draw.current()
    }
  }, [reaction])
  const turn = (amount: number) => {
    angle.current += amount
    draw.current()
  }
  return (
    <span className={styles.figure} data-interactive={interactive || undefined}>
      <span ref={marks} hidden>
        <Decals a={spec} blink={canBlink} />
      </span>
      <canvas
        ref={canvas}
        role="img"
        aria-label={interactive ? 'Rotate player by dragging or using arrow keys' : 'Your player'}
        tabIndex={interactive ? 0 : undefined}
        onPointerDown={(e) => {
          if (interactive) e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (interactive && e.currentTarget.hasPointerCapture(e.pointerId)) turn(e.movementX * 0.02)
        }}
        onKeyDown={(e) => {
          if (interactive && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault()
            turn(e.key === 'ArrowLeft' ? -0.3 : 0.3)
          }
        }}
      />
      <Avatar spec={spec} size={90} frameless={frameless} />
    </span>
  )
}
