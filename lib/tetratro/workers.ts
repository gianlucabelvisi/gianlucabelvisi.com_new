/**
 * The tiny pixel workers: a 16×16 sprite painted with rectangles. Every HUD panel has one doing its job,
 * and every comrade card gets a portrait in the same style.
 */
import type { WorkerRole } from './content'
import { HAIR_COLORS, SKINS, type AvatarSpec } from './avatar'

export type Pose = 'idle' | 'up' | 'work' | 'panic' | 'sleep' | 'sad'
export interface WorkerLook { role: WorkerRole; pose: Pose; t: number; shirt?: string; hat?: string; blind?: boolean; emote?: '?' | null; outfit?: string; avatar?: AvatarSpec | null }

const PAL: Record<string, string> = {
  k: '#1a1a22', s: '#e8b48a', S: '#c98f68', r: '#e2382f', b: '#3d6fd9', B: '#2b4f9e', c: '#2c2f4a', w: '#efe5cf',
  g: '#f0b429', f: '#ffd27a', n: '#8a5a3c', m: '#9aa0b8', o: '#f08a3c', q: '#b4553a',
}

/**
 * Costumes, so a sprite matches the card: the Babushka wears a headscarf and an apron, the Banker a suit and a
 * bowler, the Cosmonaut a helmet. Anything not set falls back to the worker's overalls.
 */
export interface Outfit {
  shirt?: string; pants?: string; bib?: boolean; hat?: string; hair?: string
  extras?: ('glasses' | 'monocle' | 'beard' | 'headphones' | 'tie' | 'sash' | 'armband' | 'apron' | 'skirt' | 'tutu' | 'tray' | 'cane' | 'coat' | 'plaid' | 'vest' | 'headband' | 'pioneer' | 'stripes' | 'patch')[]
}
export const OUTFITS: Record<string, Outfit> = {
  worker: {},
  miner: { hat: 'lamp', shirt: '#565a74' },
  hardhat: { hat: 'helmet', extras: ['vest'] },
  suit: { shirt: '#2c2f4a', pants: '#2c2f4a', bib: false, hat: 'none', hair: 'N', extras: ['tie'] },
  banker: { shirt: '#2c2f4a', pants: '#2c2f4a', bib: false, hat: 'bowler', extras: ['tie'] },
  pawn: { shirt: '#4a3a2c', pants: '#2c2f4a', bib: false, hat: 'bowler', extras: ['monocle', 'tie'] },
  chair: { shirt: '#2c2f4a', pants: '#2c2f4a', bib: false, hat: 'none', hair: 'm', extras: ['sash', 'glasses'] },
  babushka: { shirt: '#6a5f8a', bib: false, hat: 'scarf', extras: ['skirt', 'apron'] },
  ballerina: { shirt: '#f2a7c3', bib: false, hat: 'bun', hair: 'N', extras: ['tutu'] },
  cosmonaut: { shirt: '#d3d8e2', pants: '#d3d8e2', bib: false, hat: 'space', extras: ['patch'] },
  soldier: { shirt: '#3f6b3a', pants: '#3f6b3a', bib: false, hat: 'soldier' },
  redguard: { shirt: '#3f6b3a', pants: '#3f6b3a', bib: false, hat: 'soldier', extras: ['armband'] },
  labcoat: { shirt: '#d3d8e2', bib: false, hat: 'none', hair: 'N', extras: ['coat', 'glasses'] },
  farmer: { shirt: '#5bbf6a', hat: 'straw' },
  pensioner: { shirt: '#8a5a3c', pants: '#565a74', bib: false, hat: 'none', hair: 'm', extras: ['beard', 'cane'] },
  conductor: { shirt: '#2b3f7a', pants: '#2b3f7a', bib: false, hat: 'peak' },
  radio: { shirt: '#6a5f8a', bib: false, hat: 'none', hair: 'n', extras: ['headphones'] },
  clerk: { shirt: '#d3d8e2', pants: '#2c2f4a', bib: false, hat: 'none', hair: 'N', extras: ['glasses', 'tie'] },
  writer: { shirt: '#4a3a2c', pants: '#2c2f4a', bib: false, hat: 'bowler', extras: ['glasses'] },
  athlete: { shirt: '#e2382f', pants: '#d3d8e2', bib: false, hat: 'none', hair: 'n', extras: ['headband'] },
  acrobat: { shirt: '#e2382f', pants: '#e2382f', bib: false, hat: 'none', hair: 'N', extras: ['stripes'] },
  lumberjack: { shirt: '#c0392b', bib: false, hat: 'beanie', extras: ['plaid'] },
  pedlar: { shirt: '#b4553a', bib: false, hat: 'ush', extras: ['tray'] },
  pioneer: { shirt: '#d3d8e2', pants: '#2b3f7a', bib: false, hat: 'none', hair: 'n', extras: ['pioneer'] },
  shock: { extras: ['headband'] },
  smith: { hat: 'c', extras: ['apron'] },
  snow: { hat: 'ush', extras: ['vest'] },
  trucker: { hat: 'c', bib: false, shirt: '#3d6fd9', extras: ['vest'] },
  welder: { hat: 'helmet', shirt: '#565a74', extras: ['apron'] },
  mason: { hat: 'c', shirt: '#8a8f9e', extras: ['apron'] },
  painter: { shirt: '#d3d8e2', bib: false, hat: 'beanie', extras: ['apron'] },
  veteran: { shirt: '#3f6b3a', pants: '#3f6b3a', bib: false, hat: 'soldier', extras: ['beard', 'sash'] },
  strongman: { shirt: '#e2382f', pants: '#2c2f4a', bib: false, hat: 'none', hair: 'm', extras: ['stripes', 'beard'] },
}

export function paintWorker(ctx: CanvasRenderingContext2D, o: WorkerLook) {
  const av = o.avatar
  // an avatar brings its own skin tone: the two skin shades are swapped for it
  const skin = av ? SKINS[av.skin] ?? SKINS[1] : null
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    const col = skin && c === 's' ? skin : skin && c === 'S' ? shadeHex(skin, -28) : PAL[c] ?? c
    ctx.fillStyle = col; ctx.fillRect(x, y, w, h)
  }
  ctx.clearRect(0, 0, 16, 16)
  const fit: Outfit = av
    ? { shirt: av.shirt, pants: av.pants, bib: av.bib, hat: av.hat, extras: av.extras as Outfit['extras'] }
    : o.outfit ? OUTFITS[o.outfit] ?? {} : {}
  const ex = new Set(fit.extras ?? [])
  const p = o.pose, t = o.t | 0, role = av ? av.item : o.role
  const sh = fit.shirt ?? o.shirt ?? 'r', hat = fit.hat ?? o.hat ?? 'c', pants = fit.pants ?? 'B', bib = fit.bib ?? true
  let by = 0
  if (p === 'up') by = t % 2 ? -1 : 0
  else if (p === 'work') by = t % 2
  else if (p === 'sad') by = 1
  else if (p === 'panic') by = t % 2 ? 0 : -1
  else if (p === 'idle' || p === 'sleep') by = Math.floor(t / 3) % 2
  const blink = p === 'idle' && t % 11 === 5
  const Y = (v: number) => v + by
  // legs (or a long skirt, or a tutu)
  if (ex.has('skirt')) { R(4, Y(11), 8, 15 - Y(11), sh); R(5, 15, 2, 1, 'k'); R(9, 15, 2, 1, 'k') }
  else if (ex.has('tutu')) { R(6, 12 + by, 1, 3 - by, 's'); R(9, 12 + by, 1, 3 - by, 's'); R(5, 15, 2, 1, '#f2a7c3'); R(9, 15, 2, 1, '#f2a7c3') }
  else { R(5, 12 + by, 2, 3 - by, pants); R(9, 12 + by, 2, 3 - by, pants); R(5, 15, 2, 1, 'k'); R(9, 15, 2, 1, 'k') }
  // torso
  R(4, Y(7), 8, 5, sh)
  if (bib) R(6, Y(9), 4, 3, 'b')
  if (ex.has('coat')) { R(4, Y(11), 8, 2, sh); R(7, Y(7), 2, 5, '#a9b0bf') }
  if (ex.has('plaid')) { R(4, Y(8), 8, 1, 'k'); R(4, Y(10), 8, 1, 'k'); R(6, Y(7), 1, 5, 'k'); R(9, Y(7), 1, 5, 'k') }
  if (ex.has('stripes')) { R(4, Y(8), 8, 1, 'w'); R(4, Y(10), 8, 1, 'w') }
  if (ex.has('vest')) { R(5, Y(7), 6, 4, 'o'); R(5, Y(9), 6, 1, 'f') }
  if (ex.has('apron')) R(5, Y(8), 6, ex.has('skirt') ? 6 : 4, '#d3d8e2')
  if (ex.has('tutu')) R(3, Y(11), 10, 2, '#f2a7c3')
  if (ex.has('tie')) { R(6, Y(7), 4, 1, 'w'); R(7, Y(8), 2, 3, 'r') }
  if (ex.has('sash')) { R(5, Y(7), 2, 1, 'r'); R(6, Y(8), 2, 1, 'r'); R(7, Y(9), 2, 1, 'r'); R(8, Y(10), 2, 1, 'r') }
  if (ex.has('pioneer')) { R(6, Y(7), 4, 1, 'r'); R(7, Y(8), 2, 1, 'r') }
  if (ex.has('patch')) R(5, Y(8), 2, 2, 'r')
  if (ex.has('tray')) { R(3, Y(10), 10, 2, 'n'); R(4, Y(9), 2, 1, 'r'); R(7, Y(9), 2, 1, 'g'); R(10, Y(9), 1, 1, '#5bbf6a') }
  // neck and head
  R(6, Y(6), 4, 1, 'S'); R(5, Y(2), 6, 4, 's')
  if (fit.hair) R(5, Y(2), 6, 1, fit.hair)
  // an avatar's hair, drawn before the hat so the hat sits on top
  if (av) {
    const hc = HAIR_COLORS[av.hairColor] ?? HAIR_COLORS[0]
    if (av.hair === 'short') R(5, Y(1), 6, 2, hc)
    else if (av.hair === 'long') { R(5, Y(1), 6, 2, hc); R(4, Y(2), 1, 5, hc); R(11, Y(2), 1, 5, hc) }
    else if (av.hair === 'bun') { R(5, Y(1), 6, 2, hc); R(7, Y(0), 2, 1, hc) }
    else if (av.hair === 'curly') { R(4, Y(1), 8, 2, hc); R(4, Y(3), 1, 1, hc); R(11, Y(3), 1, 1, hc); R(5, Y(0), 1, 1, hc); R(8, Y(0), 1, 1, hc) }
    else if (av.hair === 'mohawk') { R(7, Y(0), 2, 3, hc) }
  }
  // hats
  if (hat === 'ush') { R(4, Y(0), 8, 2, 'n'); R(4, Y(2), 1, 3, 'n'); R(11, Y(2), 1, 3, 'n') }
  else if (hat === 'peak') { R(5, Y(0), 6, 2, 'c'); R(4, Y(2), 8, 1, 'k'); R(7, Y(0), 2, 1, 'r') }
  else if (hat === 'kerchief') { R(5, Y(1), 6, 2, 'r'); R(4, Y(2), 1, 2, 'r'); R(11, Y(2), 1, 2, 'r') }
  else if (hat === 'helmet' || hat === 'lamp') { R(5, Y(0), 6, 1, 'g'); R(4, Y(1), 8, 2, 'g'); if (hat === 'lamp') R(7, Y(1), 2, 1, 'w') }
  else if (hat === 'bowler') { R(5, Y(0), 6, 2, 'k'); R(4, Y(2), 8, 1, 'k') }
  else if (hat === 'straw') { R(5, Y(0), 6, 2, 'f'); R(3, Y(2), 10, 1, 'g') }
  else if (hat === 'scarf') { R(5, Y(2), 6, 1, 'm'); R(4, Y(1), 8, 1, 'r'); R(4, Y(0), 8, 1, 'r'); R(4, Y(3), 1, 3, 'r'); R(11, Y(3), 1, 3, 'r'); R(6, Y(1), 1, 1, 'w'); R(9, Y(2), 1, 1, 'w'); R(7, Y(6), 2, 1, 'r') }
  else if (hat === 'bun') { R(5, Y(1), 6, 2, fit.hair ?? 'N'); R(7, Y(0), 2, 1, fit.hair ?? 'N') }
  else if (hat === 'soldier') { R(5, Y(0), 6, 2, '#3f6b3a'); R(4, Y(2), 8, 1, 'k'); R(7, Y(0), 2, 1, 'r') }
  else if (hat === 'beanie') { R(5, Y(0), 6, 2, 'r'); R(5, Y(2), 6, 1, '#9e2219') }
  else if (hat === 'none' || hat === 'space') { /* hair or helmet below */ }
  else { R(5, Y(1), 6, 1, hat); R(4, Y(2), 8, 1, hat) }
  // face
  const binoc = role === 'binoc' && !o.blind
  if (o.blind) R(4, Y(3), 8, 1, 'k')
  else if (binoc) { R(5, Y(3), 2, 2, 'k'); R(9, Y(3), 2, 2, 'k'); R(7, Y(3), 2, 1, 'm') }
  else if (p === 'sleep' || p === 'sad' || blink) { R(6, Y(4), 1, 1, 'k'); R(9, Y(4), 1, 1, 'k') }
  else { R(6, Y(3), 1, 1, 'k'); R(9, Y(3), 1, 1, 'k') }
  if (ex.has('glasses') && !binoc && !o.blind) { R(5, Y(3), 2, 1, 'k'); R(9, Y(3), 2, 1, 'k'); R(7, Y(3), 2, 1, 'k') }
  if (ex.has('monocle')) { R(9, Y(3), 1, 1, 'k'); R(10, Y(3), 1, 2, 'g') }
  if (ex.has('beard')) R(5, Y(5), 6, 2, av ? HAIR_COLORS[av.hairColor] ?? 'm' : 'm')
  if (ex.has('headband')) R(5, Y(2), 6, 1, 'r')
  if (ex.has('headphones')) { R(5, Y(1), 6, 1, 'k'); R(4, Y(2), 1, 3, 'k'); R(11, Y(2), 1, 3, 'k') }
  if (p === 'up') R(7, Y(5), 2, 1, 'k')
  if (p === 'panic') R(7, Y(4), 2, 2, 'k')
  if (hat === 'space') { R(4, Y(0), 8, 1, '#c3c9d6'); R(3, Y(1), 10, 5, '#c3c9d6'); R(5, Y(2), 6, 3, '#7fd3e6'); R(6, Y(2), 1, 1, 'w'); R(11, Y(0), 1, 1, 'r') }
  // arms
  const L = (x: number, y: number, h: number) => R(x, Y(y), 1, h, sh)
  const tooly = ['hammer', 'stamp', 'torch', 'coin', 'shovel'].includes(role)
  if (p === 'up') { L(3, 3, 4); R(3, Y(2), 1, 1, 's'); L(12, 3, 4); R(12, Y(2), 1, 1, 's') }
  else if (p === 'panic') { L(3, 3, 4); R(4, Y(1), 1, 1, 's'); L(12, 3, 4); R(11, Y(1), 1, 1, 's') }
  else if (binoc) { L(3, 7, 2); R(4, Y(5), 1, 2, sh); R(5, Y(5), 1, 1, 's'); L(12, 7, 2); R(11, Y(5), 1, 2, sh); R(10, Y(5), 1, 1, 's') }
  else if (p === 'work' && tooly && t % 2 === 0) { L(3, 7, 4); R(3, Y(11), 1, 1, 's'); L(12, 3, 4); R(12, Y(2), 1, 1, 's') }
  else { L(3, 7, 4); R(3, Y(11), 1, 1, 's'); L(12, 7, 4); R(12, Y(11), 1, 1, 's') }
  if (ex.has('armband')) R(3, Y(8), 1, 1, 'r')
  if (ex.has('cane')) { R(13, Y(10), 1, 15 - Y(10), 'n'); R(12, Y(10), 1, 1, 'n') }
  // items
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
  // emotes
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

/** Darken or lighten a #rrggbb colour by d (−255…255) */
function shadeHex(hex: string, d: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, v + d)).toString(16).padStart(2, '0')
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`
}
