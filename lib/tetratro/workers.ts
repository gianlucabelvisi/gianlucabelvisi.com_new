/**
 * The tiny pixel workers: a 16×16 sprite painted with rectangles. Every HUD panel has one doing its job,
 * and every comrade card gets a portrait in the same style.
 */
import type { WorkerRole } from './content'

export type Pose = 'idle' | 'up' | 'work' | 'panic' | 'sleep' | 'sad'
export interface WorkerLook { role: WorkerRole; pose: Pose; t: number; shirt?: string; hat?: string; blind?: boolean; emote?: '?' | null }

const PAL: Record<string, string> = {
  k: '#1a1a22', s: '#e8b48a', S: '#c98f68', r: '#e2382f', b: '#3d6fd9', B: '#2b4f9e', c: '#2c2f4a', w: '#efe5cf',
  g: '#f0b429', f: '#ffd27a', n: '#8a5a3c', m: '#9aa0b8', o: '#f08a3c', q: '#b4553a',
}

export function paintWorker(ctx: CanvasRenderingContext2D, o: WorkerLook) {
  const R = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = PAL[c] ?? c; ctx.fillRect(x, y, w, h) }
  ctx.clearRect(0, 0, 16, 16)
  const p = o.pose, t = o.t | 0, role = o.role, sh = o.shirt ?? 'r', hat = o.hat ?? 'c'
  let by = 0
  if (p === 'up') by = t % 2 ? -1 : 0
  else if (p === 'work') by = t % 2
  else if (p === 'sad') by = 1
  else if (p === 'panic') by = t % 2 ? 0 : -1
  else if (p === 'idle' || p === 'sleep') by = Math.floor(t / 3) % 2
  const blink = p === 'idle' && t % 11 === 5
  const Y = (v: number) => v + by
  R(5, 12 + by, 2, 3 - by, 'B'); R(9, 12 + by, 2, 3 - by, 'B'); R(5, 15, 2, 1, 'k'); R(9, 15, 2, 1, 'k')
  R(4, Y(7), 8, 5, sh); R(6, Y(9), 4, 3, 'b'); R(6, Y(6), 4, 1, 'S'); R(5, Y(2), 6, 4, 's')
  if (hat === 'ush') { R(4, Y(0), 8, 2, 'n'); R(4, Y(2), 1, 3, 'n'); R(11, Y(2), 1, 3, 'n') }
  else if (hat === 'peak') { R(5, Y(0), 6, 2, 'c'); R(4, Y(2), 8, 1, 'k'); R(7, Y(0), 2, 1, 'r') }
  else if (hat === 'kerchief') { R(5, Y(1), 6, 2, 'r'); R(4, Y(2), 1, 2, 'r'); R(11, Y(2), 1, 2, 'r') }
  else { R(5, Y(1), 6, 1, hat); R(4, Y(2), 8, 1, hat) }
  const binoc = role === 'binoc' && !o.blind
  if (o.blind) R(4, Y(3), 8, 1, 'k')
  else if (binoc) { R(5, Y(3), 2, 2, 'k'); R(9, Y(3), 2, 2, 'k'); R(7, Y(3), 2, 1, 'm') }
  else if (p === 'sleep' || p === 'sad' || blink) { R(6, Y(4), 1, 1, 'k'); R(9, Y(4), 1, 1, 'k') }
  else { R(6, Y(3), 1, 1, 'k'); R(9, Y(3), 1, 1, 'k') }
  if (p === 'up') R(7, Y(5), 2, 1, 'k')
  if (p === 'panic') R(7, Y(4), 2, 2, 'k')
  const L = (x: number, y: number, h: number) => R(x, Y(y), 1, h, sh)
  const tooly = ['hammer', 'stamp', 'torch', 'coin', 'shovel'].includes(role)
  if (p === 'up') { L(3, 3, 4); R(3, Y(2), 1, 1, 's'); L(12, 3, 4); R(12, Y(2), 1, 1, 's') }
  else if (p === 'panic') { L(3, 3, 4); R(4, Y(1), 1, 1, 's'); L(12, 3, 4); R(11, Y(1), 1, 1, 's') }
  else if (binoc) { L(3, 7, 2); R(4, Y(5), 1, 2, sh); R(5, Y(5), 1, 1, 's'); L(12, 7, 2); R(11, Y(5), 1, 2, sh); R(10, Y(5), 1, 1, 's') }
  else if (p === 'work' && tooly && t % 2 === 0) { L(3, 7, 4); R(3, Y(11), 1, 1, 's'); L(12, 3, 4); R(12, Y(2), 1, 1, 's') }
  else { L(3, 7, 4); R(3, Y(11), 1, 1, 's'); L(12, 7, 4); R(12, Y(11), 1, 1, 's') }
  const up = p === 'work' && t % 2 === 0, cheer = p === 'up'
  if (role === 'brick' && !cheer) { const yy = p === 'work' ? (t % 2 ? 10 : 8) : 10; R(5, Y(yy), 6, 2, 'q'); R(7, Y(yy), 1, 1, 'w'); R(9, Y(yy + 1), 1, 1, 'w') }
  if (role === 'flag') { const yy = cheer ? 0 : 2; R(13, Y(yy), 1, 11, 'n'); R(14, Y(yy) + (t % 2), 2, 3, 'r'); R(14, Y(yy) + (t % 2), 1, 1, 'g') }
  if (role === 'stamp') { if (up) { R(12, Y(0), 1, 2, 'n'); R(11, Y(2), 3, 1, 'k') } else { R(13, Y(11), 1, 2, 'n'); R(12, Y(13), 3, 1, 'k'); if (p === 'work') R(11, 14, 4, 1, 'r') } }
  if (role === 'hammer') { if (up) { R(12, Y(-1), 1, 3, 'n'); R(11, Y(-1), 3, 1, 'm') } else { R(13, Y(9), 1, 3, 'n'); R(12, Y(9), 3, 1, 'm') } }
  if (role === 'torch') { const fx = up ? 12 : 13, fy = up ? -1 : 7; R(fx, Y(fy + 2), 1, 4, 'n'); R(fx - 1, Y(fy), 3, 2, t % 2 ? 'o' : 'f'); R(fx, Y(fy - 1), 1, 1, 'f') }
  if (role === 'coin') { if (up) R(12, Y(0), 2, 2, t % 4 < 2 ? 'g' : 'f'); else R(13, Y(10), 2, 2, 'g') }
  if (role === 'shovel') { if (up) { R(13, Y(3), 1, 2, 'n'); R(14, Y(1), 2, 2, 'm'); R(14, Y(1), 1, 1, 'k') } else { R(13, Y(9), 1, 1, 'n'); R(14, Y(10), 1, 1, 'n'); R(14, Y(11), 2, 2, 'm') } }
  if (role === 'box' && !cheer) { R(5, Y(8), 6, 4, 'n'); R(5, Y(8), 6, 1, 'q'); R(7, Y(9), 2, 1, 'k') }
  if (role === 'hero') R(5, Y(8), 2, 2, 'g')
  if (p === 'panic') { R(14, 0, 1, 2, 'r'); R(14, 3, 1, 1, 'r') }
  if (p === 'sleep') { R(12, 0, 3, 1, 'w'); R(14, 1, 1, 1, 'w'); R(13, 2, 1, 1, 'w'); R(12, 3, 3, 1, 'w') }
  if (o.emote === '?') { R(13, 0, 2, 1, 'g'); R(14, 1, 1, 1, 'g'); R(13, 2, 1, 1, 'g'); R(13, 4, 1, 1, 'g') }
}

/** Shirt and hat from the name, so each comrade keeps a face */
export function lookFor(name: string): { shirt: string; hat: string } {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const shirts = ['r', '#3d6fd9', '#5bbf6a', '#6a5f8a', '#f08a3c', '#2c2f4a', '#b4553a']
  const hats = ['c', 'peak', 'ush', 'kerchief', '#565a74']
  return { shirt: shirts[h % shirts.length], hat: hats[(h >> 3) % hats.length] }
}

const cache = new Map<string, string>()
/** A data URL portrait for a card; shirt and hat come from the name so each comrade keeps a face */
export function portrait(name: string, role: WorkerRole, pose: Pose = 'idle'): string {
  const key = `${name}|${role}|${pose}`
  const hit = cache.get(key)
  if (hit) return hit
  if (typeof document === 'undefined') return ''
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const shirts = ['r', '#3d6fd9', '#5bbf6a', '#6a5f8a', '#f08a3c', '#2c2f4a', '#b4553a']
  const hats = ['c', 'peak', 'ush', 'kerchief', '#565a74']
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const ctx = c.getContext('2d')
  if (!ctx) return ''
  paintWorker(ctx, { role, pose, t: 0, shirt: shirts[h % shirts.length], hat: hats[(h >> 3) % hats.length] })
  const url = c.toDataURL()
  cache.set(key, url)
  return url
}
