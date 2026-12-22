import { CITY_CHAT, PIAZZA_CHAT, SOLO_CHAT } from '../../lib/avanti/locals'
import { shuffled } from '../../lib/avanti/course'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AvatarSpec } from '../../lib/avanti/avatar'
import { avatarFigure } from '../../lib/avanti/avatar3d'
import { GROUND_COLS, GROUND_ROWS, onRoad, standable } from '../../lib/avanti/ground'
import { sfx } from '../../lib/avanti/audio'
import { panelHeight } from './Scenery'
import styles from './Avanti.module.css'

/**
 * The learners standing about on the map: small still figures (lib/avanti/avatar3d.ts avatarFigure) near the chapter
 * each one is on, placed on open ground in the unit's painted panel (lib/avanti/ground.ts: lawns, paths and piazzas,
 * never roofs, walls or water) and clear of the tiles, labels and sign. Alone, a figure hums now and then; two or more
 * gather close, turn to each other and chat, one line at a time, the speaker's hand going up. Tap or hover for the name.
 *
 * <Piazza> sits inside a unit's <section> (absolutely positioned over it) and measures the section's chapter tiles,
 * which carry data-node (the chapter's position), data-tile and data-label, plus the sign (data-sign).
 */
export interface Person { id: string; name: string; avatar: AvatarSpec; me?: boolean; /** one of the map's made-up locals (lib/avanti/locals.ts) */ local?: boolean; /** keeps its spot but is invisible (you, while walking) */ ghost?: boolean }
/** Lines someone must say right now (person id → text): goodbyes and welcomes when you travel */
export type Script = Record<string, string>

/** Panel size in image pixels and the ground grid's cell */
const IMG_W = 900, IMG_H = 1600, CELL = IMG_W / GROUND_COLS
/** Figure box around its feet (CSS px), and how far from its tile a figure may wander */
const FIG_W = 58, FIG_H = 82, NEAR = 50, FAR = 200

/** A small stable number from a string, so each figure keeps its own rhythm and spot between renders */
const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h }

interface Rect { l: number; t: number; r: number; b: number }
interface Spot { x: number; y: number }
const hits = (a: Rect, b: Rect) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t
const grow = (r: Rect, d: number): Rect => ({ l: r.l - d, t: r.t - d, r: r.r + d, b: r.b + d })

function projection(scene: string, width: number, height: number) {
  const h = height * panelHeight(scene)
  const s = Math.max(width / IMG_W, h / IMG_H)
  return { s, ox: (width - IMG_W * s) / 2, oy: (h - IMG_H * s) / 2 }
}

/** Where everyone in one unit stands: per chapter, one spot per person */
function arrange(section: HTMLElement, scene: string, groups: { n: number; people: Person[] }[]): Map<number, Spot[]> {
  const box = section.getBoundingClientRect()
  const W = box.width, H = box.height
  const rel = (el: Element | null): Rect | null => {
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top }
  }
  // what figures must not cover: every tile (and the bubble over it), every label, the unit's sign
  const blocked: Rect[] = []
  const tiles = new Map<number, Rect>()
  section.querySelectorAll<HTMLElement>('[data-node]').forEach(li => {
    const tile = rel(li.querySelector('[data-tile]')), label = rel(li.querySelector('[data-label]'))
    if (tile) { tiles.set(Number(li.dataset.node), tile); blocked.push({ ...grow(tile, 10), t: tile.t - 50 }) }
    if (label) blocked.push(grow(label, 6))
  })
  const sign = rel(section.querySelector('[data-sign]'))
  if (sign) blocked.push(grow(sign, 10))

  // the panel is drawn with object-fit: cover, centred
  const { s, ox, oy } = projection(scene, W, H)
  const ground: Spot[] = []
  for (let r = 0; r < GROUND_ROWS; r++) for (let c = 0; c < GROUND_COLS; c++) {
    if (!standable(scene, c, r)) continue
    const x = ox + (c + 0.5) * CELL * s, y = oy + (r + 0.5) * CELL * s
    if (x < FIG_W / 2 + 4 || x > W - FIG_W / 2 - 4 || y < FIG_H || y > H - 6) continue
    const fig = { l: x - FIG_W / 2, t: y - FIG_H, r: x + FIG_W / 2, b: y }
    if (!blocked.some(b => hits(fig, b))) ground.push({ x, y })
  }

  const taken: Spot[] = []
  const free = (p: Spot, gap: number) => taken.every(q => Math.hypot(p.x - q.x, p.y - q.y) >= gap)
  const out = new Map<number, Spot[]>()
  for (const g of groups) {
    const tile = tiles.get(g.n)
    if (!tile) continue
    const cx = (tile.l + tile.r) / 2, cy = (tile.t + tile.b) / 2
    const seed = hash(g.people.map(p => p.id).join() + g.n)
    const near = ground.filter(p => { const d = Math.hypot(p.x - cx, p.y - cy); return d >= NEAR && d <= FAR && free(p, 40) })
    // closer to the tile is better; a little stable jitter keeps every tile from picking the same side
    const score = (p: Spot) => Math.abs(Math.hypot(p.x - cx, p.y - cy) - 85) + Math.abs(p.y - (cy + 20)) * 0.4 + (hash(`${seed}:${Math.round(p.x)}:${Math.round(p.y)}`) % 23)
    const k = g.people.length
    let spots: Spot[] = []
    if (k === 1) {
      const best = near.sort((a, b) => score(a) - score(b))[0]
      if (best) spots = [best]
    } else {
      // a group: the anchor with the most room around it, then the nearest free spots to it
      const ranked = near.sort((a, b) => score(a) - score(b)).slice(0, 40)
      for (const a of ranked) {
        const circle = [a]
        for (const p of ground.filter(q => q !== a && Math.hypot(q.x - a.x, q.y - a.y) <= 75 && free(q, 40)).sort((u, v) => Math.hypot(u.x - a.x, u.y - a.y) - Math.hypot(v.x - a.x, v.y - a.y))) {
          if (circle.length >= k) break
          if (circle.every(q => Math.hypot(p.x - q.x, p.y - q.y) >= 30)) circle.push(p)
        }
        if (circle.length > spots.length) spots = circle
        if (spots.length >= k) break
      }
    }
    // nowhere open nearby (a crowded corner): stand just beside the tile, as before
    while (spots.length < k) {
      const i = spots.length, side = (seed + i) % 2 ? 1 : -1
      spots.push({ x: Math.min(W - 26, Math.max(26, cx + side * (70 + 30 * Math.floor(i / 2)))), y: tile.b + 6 })
    }
    taken.push(...spots)
    out.set(g.n, spots)
  }
  return out
}

function Figure({ p, at, talking, faceLeft, open, onOpen, say, lift = 0 }: {
  p: Person; at: Spot; talking: boolean; faceLeft: boolean; open: boolean; onOpen: () => void; say: string | null
  /** raise the speech bubble by this many rows, so neighbours talking at once don't cover each other */
  lift?: number
}) {
  const [idle, talk] = useMemo(() => {
    try { return [avatarFigure(p.avatar, 'idle'), avatarFigure(p.avatar, 'talk')] } catch { return ['', ''] }
  }, [p.avatar])
  const h = hash(p.id)
  return (
    <button type="button" className={styles.figure} data-me={p.me || undefined} data-open={open || undefined} data-person={p.id}
      style={{ left: at.x, ['--spot' as string]: `${at.x}px`, top: at.y, zIndex: Math.round(at.y), visibility: p.ghost ? 'hidden' : undefined, ['--bob' as string]: `${2.2 + (h % 9) / 10}s`, ['--delay' as string]: `-${(h % 17) / 10}s` }}
      onClick={e => { e.stopPropagation(); onOpen() }} aria-label={p.me ? `${p.name} (tu)` : p.name}>
      {say && <span className={styles.figureSay} style={lift ? { marginBottom: lift * 24 } : undefined}>{say}</span>}
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URLs */}
      {idle && <img src={talking ? talk : idle} alt="" draggable={false} style={faceLeft ? { transform: 'scaleX(-1)' } : undefined} />}
      <span className={styles.figureName}>{p.name}{p.me ? ' · tu' : p.local ? ' · del posto' : ''}</span>
    </button>
  )
}

/** One chapter's people: their conversation, and which way each one faces */
function Group({ scene, people, spots, tileX, open, setOpen, script }: {
  scene: string; people: Person[]; spots: Spot[]; tileX: number; open: string | null; setOpen: (f: (o: string | null) => string | null) => void; script?: Script
}) {
  const [line, setLine] = useState<{ who: number; text: string } | null>(null)
  const n = people.length
  const ids = people.map(p => p.id).join()
  const scripted = !!script && people.some(p => script[p.id])
  useEffect(() => {
    if (!n || scripted) return
    const seed = String(Math.random())
    const local = shuffled(CITY_CHAT[scene] ?? [], seed)
    const chat = shuffled(PIAZZA_CHAT, seed)
    // Mix a local exchange into the first three conversations and another halfway through.
    local.forEach((pair, i) => chat.splice(i * 8 + hash(ids) % 3, 0, pair))
    const solo = shuffled(SOLO_CHAT, seed)
    let turn = 0, timer: ReturnType<typeof setTimeout>
    const next = () => {
      const reply = turn % 2
      const text = n === 1 ? solo[turn % solo.length] : chat[Math.floor(turn / 2) % chat.length][reply]
      setLine({ who: turn % n, text })
      turn++
      timer = setTimeout(() => {
        setLine(null)
        const pause = n === 1 ? 6000 : reply ? 3300 : 450
        timer = setTimeout(next, pause + Math.random() * pause)
      }, 2300)
    }
    timer = setTimeout(next, 800 + hash(ids) % 2500)
    return () => clearTimeout(timer)
  }, [n, ids, scene, scripted])
  // a group turns to its middle; someone alone looks towards the tile
  const mid = n > 1 ? spots.reduce((a, s) => a + s.x, 0) / n : tileX
  return (
    <>
      {people.map((p, i) => {
        const say = scripted ? script![p.id] ?? null : line?.who === i ? line.text : null
        return spots[i] && (
          <Figure key={p.id} p={p} at={spots[i]} open={open === p.id} onOpen={() => setOpen(o => (o === p.id ? null : p.id))}
            faceLeft={spots[i].x > mid + 2} talking={!!say && (scripted || n > 1)} say={say} lift={scripted ? i % 3 : 0} />
        )
      })}
    </>
  )
}

export function Piazza({ scene, groups, script }: { scene: string; groups: { n: number; people: Person[] }[]; script?: Script }) {
  const layer = useRef<HTMLDivElement>(null)
  const [spots, setSpots] = useState<Map<number, Spot[]>>(new Map())
  const [tileX, setTileX] = useState<Map<number, number>>(new Map())
  const [open, setOpen] = useState<string | null>(null)
  // you stand in front of your group
  const ordered = useMemo(() => groups.map(g => ({ n: g.n, people: [...g.people.filter(p => p.me), ...g.people.filter(p => !p.me)] })), [groups])
  const key = ordered.map(g => `${g.n}:${g.people.map(p => p.id).join('.')}`).join('|')

  const place = useCallback(() => {
    const section = layer.current?.parentElement
    if (!section || !ordered.length) { setSpots(new Map()); return }
    setSpots(arrange(section, scene, ordered))
    const box = section.getBoundingClientRect(), xs = new Map<number, number>()
    section.querySelectorAll<HTMLElement>('[data-node]').forEach(li => {
      const t = li.querySelector('[data-tile]')?.getBoundingClientRect()
      if (t) xs.set(Number(li.dataset.node), (t.left + t.right) / 2 - box.left)
    })
    setTileX(xs)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `ordered`
  }, [scene, key])

  // the observer reports the section's size once right away, then on every resize: that's when spots are (re)worked out
  useLayoutEffect(() => {
    const section = layer.current?.parentElement
    if (!section) return
    const ro = new ResizeObserver(() => place())
    ro.observe(section)
    return () => ro.disconnect()
  }, [place])

  // tapping elsewhere closes a name tag
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(null)
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])

  return (
    <div ref={layer} className={styles.piazza} aria-hidden={ordered.length ? undefined : true}>
      {ordered.map(g => (
        <Group scene={scene} key={g.n} people={g.people} spots={spots.get(g.n) ?? []} tileX={tileX.get(g.n) ?? 0} open={open} setOpen={setOpen} script={script} />
      ))}
    </div>
  )
}

/**
 * You, walking from one chapter to the next after finishing one. Lives in the map's path (position: relative) and is
 * given where you stood (`from`, path coordinates); it finds where you'll stand from your invisible figure at the new
 * chapter (waiting a moment for it to be placed) and walks there along the painted road, around the tiles and signs (see route()); any label you pass slides
 * out of your way and back. At a brisk pace, with footsteps, while the map scrolls to keep you in the middle of the
 * screen. Then it calls onArrive.
 */
export function Traveller({ who, from, toN, onArrive, sprint }: { sprint: boolean; who: Person; from: Spot; toN: number; onArrive: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const [img] = useMemo(() => { try { return [avatarFigure(who.avatar, 'idle')] } catch { return [''] } }, [who.avatar])
  const done = useRef(onArrive)
  useEffect(() => { done.current = onArrive }, [onArrive])
  useLayoutEffect(() => {
    const me = el.current, path = me?.parentElement
    if (!me || !path) { done.current(); return }
    let raf = 0, tries = 0, cleanup = () => {}
    // your spot at the new chapter is worked out by its <Piazza> a frame or two after the trip starts: wait for it
    // (up to about a second), then fall back to just beside the new chapter's tile, so you always walk, never jump
    const begin = () => {
      const ghost = path.querySelector('[data-person="me"]')
      if (!ghost && tries++ < 60) { raf = requestAnimationFrame(begin); return }
      cleanup = walk(me, path, ghost, from, toN, done, sprint)
    }
    // Let the destination Piazza's ResizeObserver place the ghost before measuring it.
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(begin) })
    return () => { cancelAnimationFrame(raf); cleanup() }
    // the walk is planned once, when it starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={el} className={styles.traveller} style={{ left: from.x, top: from.y }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL */}
      {img && <img src={img} alt="" />}
    </div>
  )
}

/**
 * A walking route from `a` to `b` (feet positions in `path` coordinates) that keeps to the painted road
 * (lib/avanti/ground.ts onRoad, through each unit's panel as it's drawn, object-fit: cover) and never puts the figure
 * over a chapter tile, the bubble above it or a city sign. Leaving the road costs more, so it's only done to get on
 * and off it; chapter labels cost a little extra (they step aside as you pass). A grid search, then straightened
 * where a straight stretch stays on the road.
 */
function route(path: HTMLElement, a: Spot, b: Spot): Spot[] {
  const box = path.getBoundingClientRect(), W = box.width
  const rel = (el: Element, up = 0): Rect => { const r = el.getBoundingClientRect(); return { l: r.left - box.left, t: r.top - box.top - up, r: r.right - box.left, b: r.bottom - box.top } }
  const walls: Rect[] = [], soft: Rect[] = []
  path.querySelectorAll('[data-tile]').forEach(el => walls.push(rel(el, 46)))
  path.querySelectorAll('[data-sign]').forEach(el => walls.push(rel(el)))
  path.querySelectorAll('[data-label]').forEach(el => soft.push(rel(el)))
  // each unit's panel, to read the road under a point
  const panels = [...path.querySelectorAll<HTMLElement>('[data-scene]')].map(el => {
    const r = rel(el), scene = el.dataset.scene!
    const { s, ox, oy } = projection(scene, r.r - r.l, r.b - r.t)
    return { scene, r, s, ox: r.l + ox, oy: r.t + oy }
  })
  const road = (x: number, y: number) => {
    const p = panels.find(q => y >= q.r.t && y < q.r.b)
    if (!p) return false
    return onRoad(p.scene, Math.floor((x - p.ox) / p.s / CELL), Math.floor((y - p.oy) / p.s / CELL))
  }
  // the figure is about 56 wide and 78 tall above its feet: feet are blocked wherever that box would touch a wall
  const touches = (rs: Rect[], x: number, y: number) => rs.some(w => x > w.l - 26 && x < w.r + 26 && y > w.t + 2 && y < w.b + 76)
  const free = (x: number, y: number) => x > 24 && x < W - 24 && !touches(walls, x, y)
  const cost = (x: number, y: number) => (road(x, y) ? 1 : 7) + (touches(soft, x, y) ? 3 : 0)

  const C = 12
  const top = Math.min(a.y, b.y) - 260, bottom = Math.max(a.y, b.y) + 260
  const cols = Math.ceil(W / C), rows = Math.ceil((bottom - top) / C)
  const cell = (p: Spot) => [Math.max(0, Math.min(cols - 1, Math.round(p.x / C))), Math.max(0, Math.min(rows - 1, Math.round((p.y - top) / C)))]
  const at = (c: number, r: number): Spot => ({ x: c * C, y: top + r * C })
  const [sc, sr] = cell(a), [ec, er] = cell(b)
  const n = cols * rows
  // per cell: Infinity if blocked, else the cost of stepping onto it (worked out once)
  const step = new Float32Array(n)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * C, y = top + r * C
    step[r * cols + c] = (c === sc && r === sr) || (c === ec && r === er) ? 1 : free(x, y) ? cost(x, y) : Infinity
  }
  // Dijkstra / A* with a simple binary heap, eight directions
  const g = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1)
  const heap: [number, number][] = []
  const push = (f: number, k: number) => {
    heap.push([f, k])
    for (let i = heap.length - 1; i > 0;) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j }
  }
  const pop = () => {
    const top0 = heap[0], last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === i) break
        ;[heap[i], heap[m]] = [heap[m], heap[i]]; i = m
      }
    }
    return top0
  }
  const start = sr * cols + sc, end = er * cols + ec
  g[start] = 0
  push(0, start)
  while (heap.length) {
    const [, k] = pop()
    if (k === end) break
    const c = k % cols, r = (k - c) / cols
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      if (!dc && !dr) continue
      const nc = c + dc, nr = r + dr
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue
      const nk = nr * cols + nc, w = step[nk]
      if (w === Infinity) continue
      const ng = g[k] + w * Math.hypot(dc, dr)
      if (ng < g[nk]) { g[nk] = ng; prev[nk] = k; push(ng + Math.hypot(ec - nc, er - nr), nk) }
    }
  }
  if (start === end || prev[end] < 0) return [a, b]
  const cells: Spot[] = []
  for (let k = end; k >= 0; k = prev[k]) { cells.unshift(at(k % cols, Math.floor(k / cols))); if (k === start) break }
  cells[0] = a; cells[cells.length - 1] = b
  // straighten: from each point, jump to the furthest point in clear sight, keeping to the road (except just
  // after setting off and just before arriving, where you step off it to your spot)
  const near = (p: Spot) => Math.hypot(p.x - a.x, p.y - a.y) < 40 || Math.hypot(p.x - b.x, p.y - b.y) < 40
  const clear = (p: Spot, q: Spot) => {
    const m = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 5)
    for (let i = 1; i < m; i++) {
      const x = p.x + ((q.x - p.x) * i) / m, y = p.y + ((q.y - p.y) * i) / m
      if (!free(x, y) || touches(soft, x, y) || (!road(x, y) && !near({ x, y }))) return false
    }
    return true
  }
  const out = [cells[0]]
  let i = 0
  while (i < cells.length - 1) {
    let j = cells.length - 1
    while (j > i + 1 && !clear(cells[i], cells[j])) j--
    out.push(cells[j]); i = j
  }
  return out
}

/** The walk itself: plan the route, then move `me` along it frame by frame. Returns how to stop it. */
function walk(me: HTMLDivElement, path: HTMLElement, ghost: Element | null, from: Spot, toN: number, done: { current: () => void }, sprint: boolean): () => void {
  const box = path.getBoundingClientRect()
  const g = ghost?.getBoundingClientRect() ?? path.querySelector(`[data-node="${toN}"] [data-tile]`)?.getBoundingClientRect()
  if (!g) { done.current(); return () => {} }
  const to = ghost ? { x: (g.left + g.right) / 2 - box.left, y: g.bottom - box.top } : { x: g.right - box.left + 34, y: g.bottom - box.top }
  const pts = route(path, from, to)
  const lens = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y))
  const total = lens.reduce((x, y) => x + y, 0) || 1
  const ms = sprint ? Math.min(1300, Math.max(650, total * 2.4)) : Math.min(4500, Math.max(1000, (total / 170) * 1000))
  // the map's scroller: the nearest ancestor that scrolls
  let scroller: HTMLElement | null = path.parentElement
  while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
  const img = me.querySelector('img')
  // the labels you pass step aside for you, and slide back once you've gone by
  const labels = [...path.querySelectorAll<HTMLElement>('[data-label]')].map(el => {
    const r = el.getBoundingClientRect()
    return { el, l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top }
  })
  const nudge = (x: number, y: number) => {
    for (const lb of labels) {
      // the figure: 56 wide, 78 tall above its feet, with a little room around it
      const ox = Math.min(x + 40, lb.r) - Math.max(x - 40, lb.l), oy = Math.min(y + 8, lb.b) - Math.max(y - 86, lb.t)
      const push = ox > 0 && oy > 0 ? Math.sign((lb.l + lb.r) / 2 - x || 1) * (ox + 6) : 0
      lb.el.style.translate = push ? `${Math.round(push)}px 0` : ''
    }
  }
  let raf = 0, step = 0, nextStep = 0
  const t0 = performance.now()
  const frame = (now: number) => {
    const k = Math.min(1, (now - t0) / ms)
    // ease in and out over the whole walk
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    let d = e * total, i = 0
    while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++ }
    const a = pts[i], b = pts[i + 1], f = lens[i] ? Math.min(1, d / lens[i]) : 1
    const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f
    me.style.left = `${x}px`; me.style.top = `${y}px`
    nudge(x, y)
    if (img) img.style.transform = b.x < a.x - 2 ? 'scaleX(-1)' : ''
    // the camera follows, gently
    if (scroller) {
      const sb = scroller.getBoundingClientRect(), r = me.getBoundingClientRect()
      const off = (r.top + r.bottom) / 2 - (sb.top + sb.height / 2)
      scroller.scrollTop += off * 0.12
    }
    // footsteps, left and right, while moving
    if (k < 0.97 && now >= nextStep) { sfx('step', step++); nextStep = now + 230 }
    if (k < 1) raf = requestAnimationFrame(frame)
    else { nudge(-999, -999); done.current() }
  }
  raf = requestAnimationFrame(frame)
  return () => { cancelAnimationFrame(raf); for (const lb of labels) lb.el.style.translate = '' }
}

/** Where your figure stands right now, in the coordinates of `container` (null if it isn't on the map) */
export function mySpot(container: HTMLElement): Spot | null {
  const me = container.querySelector('[data-person="me"]')
  if (!me) return null
  const box = container.getBoundingClientRect(), r = me.getBoundingClientRect()
  return { x: (r.left + r.right) / 2 - box.left, y: r.bottom - box.top }
}
