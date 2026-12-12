import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AvatarSpec } from '../../lib/avanti/avatar'
import { avatarFigure } from '../../lib/avanti/avatar3d'
import { GROUND_COLS, GROUND_ROWS, standable } from '../../lib/avanti/ground'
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
export interface Person { id: string; name: string; avatar: AvatarSpec; me?: boolean; /** keeps its spot but is invisible (you, while walking) */ ghost?: boolean }
/** Lines someone must say right now (person id → text): goodbyes and welcomes when you travel */
export type Script = Record<string, string>

const CHAT = [
  'Ciao!', 'Come va?', 'Tutto bene!', 'Allora…', 'Ma dai!', 'Che bello!', 'Un caffè?', 'Mamma mia!', 'Senti…', 'Boh!',
  'Dai, dai!', 'Bravo!', 'Magari!', 'Andiamo?', '🤌', 'Che fai?', 'Piano piano…', 'Davvero?', 'Certo!', 'Ecco!',
]
const ALONE = ['♪', '♪ ♫', 'Mmm…', 'Allora…', '☕']
/** Panel size in image pixels and the ground grid's cell */
const IMG_W = 900, IMG_H = 1600, CELL = IMG_W / GROUND_COLS
/** Figure box around its feet (CSS px), and how far from its tile a figure may wander */
const FIG_W = 46, FIG_H = 80, NEAR = 50, FAR = 200

/** A small stable number from a string, so each figure keeps its own rhythm and spot between renders */
const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h }

interface Rect { l: number; t: number; r: number; b: number }
interface Spot { x: number; y: number }
const hits = (a: Rect, b: Rect) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t
const grow = (r: Rect, d: number): Rect => ({ l: r.l - d, t: r.t - d, r: r.r + d, b: r.b + d })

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
  const s = Math.max(W / IMG_W, H / IMG_H), ox = (W - IMG_W * s) / 2, oy = (H - IMG_H * s) / 2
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
      style={{ left: at.x, top: at.y, zIndex: Math.round(at.y), visibility: p.ghost ? 'hidden' : undefined, ['--bob' as string]: `${2.2 + (h % 9) / 10}s`, ['--delay' as string]: `-${(h % 17) / 10}s` }}
      onClick={e => { e.stopPropagation(); onOpen() }} aria-label={p.me ? `${p.name} (tu)` : p.name}>
      {say && <span className={styles.figureSay} style={lift ? { marginBottom: lift * 24 } : undefined}>{say}</span>}
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URLs */}
      {idle && <img src={talking ? talk : idle} alt="" draggable={false} style={faceLeft ? { transform: 'scaleX(-1)' } : undefined} />}
      <span className={styles.figureName}>{p.name}{p.me ? ' · tu' : ''}</span>
    </button>
  )
}

/** One chapter's people: their conversation, and which way each one faces */
function Group({ people, spots, tileX, open, setOpen, script }: {
  people: Person[]; spots: Spot[]; tileX: number; open: string | null; setOpen: (f: (o: string | null) => string | null) => void; script?: Script
}) {
  const [line, setLine] = useState<{ who: number; text: string } | null>(null)
  const n = people.length
  const ids = people.map(p => p.id).join()
  useEffect(() => {
    if (!n) return
    let last = -1, timer: ReturnType<typeof setTimeout>
    const seed = hash(ids)
    let k = seed
    const next = () => {
      k = (k * 1103515245 + 12345) >>> 0
      if (n === 1) setLine(k % 3 === 0 ? { who: 0, text: ALONE[k % ALONE.length] } : null)
      else {
        let who = k % n
        if (who === last) who = (who + 1) % n
        last = who
        setLine({ who, text: CHAT[(k >>> 5) % CHAT.length] })
      }
      timer = setTimeout(quiet, 2200)
    }
    const quiet = () => { setLine(null); timer = setTimeout(next, n === 1 ? 4000 + (k % 5000) : 700 + (k % 900)) }
    timer = setTimeout(next, 800 + (seed % 2500))
    return () => clearTimeout(timer)
  }, [n, ids])
  // a group turns to its middle; someone alone looks towards the tile
  const mid = n > 1 ? spots.reduce((a, s) => a + s.x, 0) / n : tileX
  // a scripted moment (a goodbye, a welcome) takes over from the small talk
  const scripted = !!script && people.some(p => script[p.id])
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
        <Group key={g.n} people={g.people} spots={spots.get(g.n) ?? []} tileX={tileX.get(g.n) ?? 0} open={open} setOpen={setOpen} script={script} />
      ))}
    </div>
  )
}

/**
 * You, walking from one chapter to the next after finishing one. Lives in the map's path (position: relative) and is
 * given where you stood (`from`, path coordinates); it finds where you'll stand from your invisible figure at the new
 * chapter, walks there past the bottom of the old chapter's label, scrolls the map along, then calls onArrive.
 */
export function Traveller({ who, from, fromN, onArrive }: { who: Person; from: Spot; fromN: number; onArrive: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const [img] = useMemo(() => { try { return [avatarFigure(who.avatar, 'idle')] } catch { return [''] } }, [who.avatar])
  const [faceLeft, setFaceLeft] = useState(false)
  const done = useRef(onArrive)
  useEffect(() => { done.current = onArrive }, [onArrive])
  useLayoutEffect(() => {
    const me = el.current, path = me?.parentElement
    const ghost = path?.querySelector('[data-person="me"]')
    if (!me || !path || !ghost) { done.current(); return }
    const box = path.getBoundingClientRect(), g = ghost.getBoundingClientRect()
    const to = { x: (g.left + g.right) / 2 - box.left, y: g.bottom - box.top }
    // by way of the road just under the chapter being left, so you don't cut across the tiles
    const label = path.querySelector(`[data-node="${fromN}"] [data-label]`)?.getBoundingClientRect()
    const via = label ? { x: (label.left + label.right) / 2 - box.left, y: label.bottom - box.top + 26 } : null
    const pts = via && via.y < to.y ? [from, via, to] : [from, to]
    const lens = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y))
    const total = lens.reduce((a, b) => a + b, 0) || 1
    const ms = Math.min(6000, Math.max(1400, total / 0.14))
    let at = 0
    const frames = pts.map((q, i) => { if (i) at += lens[i - 1] / total; return { left: `${q.x}px`, top: `${q.y}px`, offset: Math.min(1, at) } })
    setFaceLeft(to.x < from.x)
    // follow along: bring where you're going into view as you set off
    ghost.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const anim = me.animate(frames, { duration: ms, easing: 'ease-in-out', fill: 'forwards' })
    anim.onfinish = () => done.current()
    return () => anim.cancel()
    // the walk is planned once, when it starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div ref={el} className={styles.traveller} style={{ left: from.x, top: from.y }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL */}
      {img && <img src={img} alt="" style={faceLeft ? { transform: 'scaleX(-1)' } : undefined} />}
    </div>
  )
}

/** Where your figure stands right now, in the coordinates of `container` (null if it isn't on the map) */
export function mySpot(container: HTMLElement): Spot | null {
  const me = container.querySelector('[data-person="me"]')
  if (!me) return null
  const box = container.getBoundingClientRect(), r = me.getBoundingClientRect()
  return { x: (r.left + r.right) / 2 - box.left, y: r.bottom - box.top }
}
