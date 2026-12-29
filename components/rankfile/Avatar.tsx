import type { ReactNode } from 'react'
import type { AvatarSpec } from '../../lib/rankfile/profile'
import Crest from './Crest'

/**
 * The player's avatar: a little chess character. A round body on a plinth, a face, and on top whatever
 * marks its piece: a pawn's bobble, a knight's ears and mane, a bishop's mitre, a rook's battlements,
 * a queen's or king's crown. Sticker style: flat colours, thick dark outline. The prestige medal is pinned on.
 *
 * Every option list below is append-only: a saved avatar is a list of indices into them, so reordering
 * or removing an entry would change people's avatars.
 */

const INK = '#382014'

export const AV_PIECES = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King']
export const AV_BODIES: { name: string; fill: string; shade: string; face: string }[] = [
  { name: 'Ivory', fill: '#fff1dc', shade: '#d9c3a0', face: INK },
  { name: 'Ebony', fill: '#48312a', shade: '#291812', face: '#fff1dc' },
  { name: 'Flamingo', fill: '#ff6fa3', shade: '#c4245f', face: INK },
  { name: 'Sky', fill: '#65b1ce', shade: '#1683b8', face: INK },
  { name: 'Lime', fill: '#b0ca68', shade: '#5c9a22', face: INK },
  { name: 'Sun', fill: '#ffcf4a', shade: '#c48a00', face: INK },
  { name: 'Tangerine', fill: '#ea843a', shade: '#c25a0e', face: INK },
  { name: 'Mint', fill: '#64c7aa', shade: '#1fa65d', face: INK },
  { name: 'Lilac', fill: '#c59bff', shade: '#7d45d6', face: INK },
  { name: 'Coral', fill: '#ff7f6e', shade: '#c4473a', face: INK },
  { name: 'Teal', fill: '#2dd4bf', shade: '#0f8f80', face: INK },
  { name: 'Navy', fill: '#2f4aa8', shade: '#1c2d6e', face: '#fff1dc' },
  { name: 'Silver', fill: '#cfd4e2', shade: '#8d95ab', face: INK },
  { name: 'Cocoa', fill: '#8a5a3c', shade: '#5c3a24', face: '#fff1dc' },
  { name: 'Crimson', fill: '#e23a4e', shade: '#9c1f30', face: '#fff1dc' },
  { name: 'Blush', fill: '#ffc2d4', shade: '#e0809d', face: INK },
  { name: 'Olive', fill: '#a7b34e', shade: '#6b7428', face: INK },
  { name: 'Midnight', fill: '#1c1640', shade: '#0b0820', face: '#fff1dc' },
  { name: 'Snow', fill: '#ffffff', shade: '#c9c3e0', face: INK },
]
export const AV_EYES = ['Dots', 'Big', 'Happy', 'Wink', 'Sleepy', 'Fierce', 'Hearts', 'Stars', 'Dizzy', 'Lashes', 'Side-eye', 'Surprised', 'Content', 'KO']
export const AV_BROWS = ['None', 'Soft', 'Raised', 'Angry', 'Worried', 'Unibrow', 'Bushy']
export const AV_MOUTHS = ['Smile', 'Grin', 'Oh', 'Smirk', 'Flat', 'Tongue', 'Laugh', 'Frown', 'Kiss', 'Fangs', 'Wobbly', 'Cat', 'Buck teeth', 'Grimace']
export const AV_FACE = ['Nothing', 'Moustache', 'Handlebar', 'Beard', 'Goatee', 'Freckles', 'Big blush', 'Scar', 'Plaster', 'War paint', 'Beauty spot']
export const AV_EYEWEAR = ['None', 'Glasses', 'Shades', 'Monocle', 'Eye patch', 'Star shades', 'Heart shades', 'Goggles', '3D glasses', 'Aviators', 'Rose lenses', 'Emerald lenses', 'Moon lenses', 'Amber lenses', 'Violet lenses', 'Baron’s golden monocle', 'Gambit’s opera mask']
export const AV_NECK = ['None', 'Bow tie', 'Scarf', 'Necktie', 'Bandana', 'Medal', 'Pearls', 'Gold chain', 'Cape', 'Sun scarf', 'Cherry scarf', 'Mint scarf', 'Plum scarf', 'Snow scarf', 'Night scarf', 'Marshal’s epaulettes', 'Longspur rosette', 'Midnight cloak', 'Blackthorn’s ermine']
export const AV_PATTERNS = ['Plain', 'Stripes', 'Dots', 'Chequer', 'Star', 'Heart', 'Bolt', 'Castlewood brickwork']
export const AV_TRIMS: { name: string; fill: string; shade: string }[] = [
  { name: 'Gold', fill: '#ffc93c', shade: '#c48a00' },
  { name: 'Silver', fill: '#dfe4ef', shade: '#8d98b4' },
  { name: 'Rose gold', fill: '#f4a68c', shade: '#b8644a' },
  { name: 'Ruby', fill: '#ff4d6d', shade: '#a8213d' },
  { name: 'Emerald', fill: '#3fe08a', shade: '#1a9a55' },
  { name: 'Sapphire', fill: '#4f8cff', shade: '#2350b8' },
  { name: 'Onyx', fill: '#3a3550', shade: '#15121f' },
]
export const AV_BGS = ['#2f266e', '#ff4d8d', '#33b7f5', '#8fd14f', '#ffb020', '#b57bff', '#fff1dc', '#17123a', '#ff7a1a', '#3fe08a', '#e8e3ff', '#ff4545', '#1e3a8a', '#6b7280']
export const AV_BG_PATTERNS = ['Chequer', 'Plain', 'Stripes', 'Dots', 'Sunburst', 'Stars']

/** Options from here on are won from the unit bosses (lib/rankfile/rewards.ts) */
export const FREE = { g: 15, n: 15, t: 7 }
export const isScarf = (n: number) => n === 2 || (n >= 9 && n < FREE.n)

const pickN = (n: number) => Math.floor(Math.random() * n)
/** "None" half the time for the add-ons, so a random avatar isn't wearing everything at once */
const maybe = (n: number) => (Math.random() < 0.5 ? 0 : pickN(n))
export function randomAvatar(): AvatarSpec {
  return {
    p: pickN(AV_PIECES.length), c: pickN(AV_BODIES.length), e: pickN(AV_EYES.length), m: pickN(AV_MOUTHS.length), x: 0,
    b: pickN(AV_BGS.length), w: maybe(AV_BROWS.length), f: maybe(AV_FACE.length), g: maybe(FREE.g),
    n: maybe(FREE.n), t: maybe(FREE.t), r: pickN(AV_TRIMS.length), k: maybe(AV_BG_PATTERNS.length),
  }
}
/** What a new player sees before choosing: an ivory pawn, smiling */
export const DEFAULT_AVATAR: AvatarSpec = { p: 0, c: 0, e: 0, m: 0, x: 0, b: 0, w: 0, f: 0, g: 0, n: 0, t: 0, r: 0, k: 0 }

const at = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]
const O = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const line = (ink: string, w = 3.5) => ({ stroke: ink, strokeWidth: w, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const })
const BODY = 'M35 101 C35 86 40 78 48 73 L72 73 C80 78 85 86 85 101 Z'

function star(cx: number, cy: number, r: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`
  })
  return `M${pts.join('L')}Z`
}
const heart = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy} ${cx - s} ${cy - s * 0.9} ${cx} ${cy - s * 0.35} C${cx + s} ${cy - s * 0.9} ${cx + s * 1.4} ${cy} ${cx} ${cy + s * 0.9} Z`

/* ------------------------------------------------------------------ parts */

function Top({ piece, body, shade, trim }: { piece: number; body: string; shade: string; trim: { fill: string; shade: string } }) {
  switch (piece) {
    case 1:
      return (
        <g {...O}>
          <path d="M43 40 L38 16 L55 31 Z" fill={body} />
          <path d="M77 40 L82 16 L65 31 Z" fill={body} />
          <path d="M48 32 L52 17 L58 29 L63 14 L68 29 L75 20 L76 36 Z" fill={shade} />
        </g>
      )
    case 2:
      return (
        <g {...O}>
          <path d="M60 3 C76 13 79 27 74 38 L46 38 C41 27 44 13 60 3 Z" fill={body} />
          <path d="M53 16 L66 30" fill="none" />
          <circle cx="60" cy="4" r="4.5" fill={body} />
        </g>
      )
    case 3:
      return (
        <g {...O}>
          <rect x="37" y="23" width="46" height="16" rx="2.5" fill={body} />
          <rect x="37" y="12" width="11" height="13" rx="2" fill={body} />
          <rect x="54.5" y="12" width="11" height="13" rx="2" fill={body} />
          <rect x="72" y="12" width="11" height="13" rx="2" fill={body} />
        </g>
      )
    case 4:
      return (
        <g {...O}>
          <path d="M37 40 L33 17 L46 29 L52 11 L60 26 L68 11 L74 29 L87 17 L83 40 Z" fill={trim.fill} />
          {[[33, 15], [52, 9], [68, 9], [87, 15]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={trim.fill} />)}
          <path d="M40 36 H80" stroke={trim.shade} strokeWidth="3" />
        </g>
      )
    case 5:
      return (
        <g {...O}>
          <path d="M38 40 L37 22 L48 29 L60 18 L72 29 L83 22 L82 40 Z" fill={trim.fill} />
          <rect x="56" y="1" width="8" height="19" rx="2" fill={trim.fill} />
          <rect x="50" y="6" width="20" height="7" rx="2" fill={trim.fill} />
        </g>
      )
    default:
      return <circle cx="60" cy="28" r="10" fill={body} {...O} />
  }
}

function Pattern({ kind, shade }: { kind: number; shade: string }) {
  const fill = { fill: shade, opacity: .94 }
  switch (kind) {
    case 1: return <g {...fill}>{[78, 87, 96].map(y => <rect key={y} x="30" y={y} width="60" height="4" />)}</g>
    case 2: return <g {...fill}>{Array.from({ length: 15 }, (_, i) =>
      <circle key={i} cx={35 + (i % 5) * 12 + (Math.floor(i / 5) % 2) * 3} cy={79 + Math.floor(i / 5) * 10} r="3" />)}</g>
    case 3: return <g {...fill}>{Array.from({ length: 12 }, (_, i) =>
      <rect key={i} x={30 + (i % 3) * 20 + (Math.floor(i / 3) % 2) * 10} y={74 + Math.floor(i / 3) * 7.5} width="10" height="7.5" />)}</g>
    case 4: return <path d={star(60, 88, 8)} fill={shade} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    case 5: return <path d={heart(60, 88, 7)} fill="#ff4d6d" stroke={INK} strokeWidth="2" />
    case 6: return <path d="M63 78 L53 90 L60 90 L56 99 L67 86 L60 86 Z" fill="#ffc93c" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    case 7: return <g fill={shade} opacity=".94">{Array.from({ length: 20 }, (_, i) => {
      const row = Math.floor(i / 4)
      return <rect key={i} x={23 + (i % 4) * 20 + (row % 2) * 10} y={75.5 + row * 5.6} width="17.6" height="4" rx=".9" />
    })}</g>
    default: return null
  }
}

function Eyes({ kind, ink }: { kind: number; ink: string }) {
  const l = line(ink)
  const dot = (x: number) => <g key={x}><circle cx={x} cy="55" r="4.6" fill={ink} /><circle cx={x + 1.6} cy="53.4" r="1.5" fill="#fff" /></g>
  const arc = (x: number) => <path key={x} d={`M${x - 5} 57 Q${x} 50 ${x + 5} 57`} {...l} />
  const white = (x: number, px: number, r = 7, pr = 3.8) => <g key={x}><circle cx={x} cy="55" r={r} fill="#fff" stroke={INK} strokeWidth="2.5" /><circle cx={x + px} cy="56" r={pr} fill={INK} /></g>
  switch (kind) {
    case 1: return <>{[49, 71].map(x => <g key={x}>{white(x, 1)}<circle cx={x + 2.4} cy="54.5" r="1.3" fill="#fff" /></g>)}</>
    case 2: return <>{[50, 70].map(arc)}</>
    case 3: return <>{dot(50)}{arc(70)}</>
    case 4: return <>{[50, 70].map(x => <g key={x}><path d={`M${x - 6} 55 H${x + 6}`} {...l} /><path d={`M${x - 4} 55 Q${x} 60 ${x + 4} 55`} fill={ink} /></g>)}</>
    case 5: return <>{[1, -1].map(side => (
      <g key={side} transform={`translate(60 55) scale(${side} 1)`}>
        <path d="M-17 -4 L-3 0 Q-6 6 -12 4 Q-16 3 -17 -4Z" fill="#fff" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="-9" cy="1" r="2.8" fill={ink} />
      </g>
    ))}</>
    case 6: return <>{[50, 70].map(x => <path key={x} d={heart(x, 55, 5.5)} fill="#ff4d6d" stroke={INK} strokeWidth="2" />)}</>
    case 7: return <>{[50, 70].map(x => <path key={x} d={star(x, 55, 7)} fill="#ffc93c" stroke={INK} strokeWidth="2" strokeLinejoin="round" />)}</>
    case 8: return <>{[50, 70].map(x => <path key={x} d={`M${x} 55 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -5 -1 a5 5 0 1 1 9 2`} {...line(ink, 2.4)} />)}</>
    case 9: return <>{dot(50)}{dot(70)}<path d="M46 54 L42 52 M47 52 L45 49 M74 54 L78 52 M73 52 L75 49" {...line(ink, 2.2)} /></>
    case 10: return <>{white(49, 3, 6.5, 3.2)}{white(71, 3, 6.5, 3.2)}</>
    case 11: return <>{white(49, 0, 8, 2.2)}{white(71, 0, 8, 2.2)}</>
    case 12: return <>{[50, 70].map(x => <g key={x}><path d={`M${x - 5} 54 Q${x} 59 ${x + 5} 54`} {...l} /><path d={`M${x - 4} 57.5 L${x - 6} 60 M${x + 4} 57.5 L${x + 6} 60`} {...line(ink, 2)} /></g>)}</>
    case 13: return <>{[50, 70].map(x => <path key={x} d={`M${x - 4} 51 L${x + 4} 59 M${x + 4} 51 L${x - 4} 59`} {...l} />)}</>
    default: return <>{dot(50)}{dot(70)}</>
  }
}

function Brows({ kind, ink }: { kind: number; ink: string }) {
  const l = line(ink, 3)
  switch (kind) {
    case 1: return <path d="M44 46 Q50 43 55 46 M65 46 Q70 43 76 46" {...l} />
    case 2: return <path d="M44 42 Q50 37 55 41 M65 41 Q70 37 76 42" {...l} />
    case 3: return <path d="M43 43 L55 48 M77 43 L65 48" {...line(ink, 3.5)} />
    case 4: return <path d="M44 47 L55 43 M76 47 L65 43" {...l} />
    case 5: return <path d="M43 46 Q52 41 60 45 Q68 41 77 46" {...line(ink, 4)} />
    case 6: return <g fill={ink}><path d="M42 46 Q49 39 56 44 L55 48 Q49 44 43 49 Z" /><path d="M78 46 Q71 39 64 44 L65 48 Q71 44 77 49 Z" /></g>
    default: return null
  }
}

function Mouth({ kind, ink }: { kind: number; ink: string }) {
  const l = line(ink)
  switch (kind) {
    case 1: return <><path d="M50 64 H70 Q70 76 60 76 Q50 76 50 64 Z" fill={INK} stroke={ink} strokeWidth="2.5" strokeLinejoin="round" /><rect x="53" y="64" width="14" height="4" rx="1" fill="#fff" /></>
    case 2: return <ellipse cx="60" cy="68" rx="4.2" ry="5" fill={ink} />
    case 3: return <path d="M53 68 Q62 71 68 63" {...l} />
    case 4: return <path d="M54 68 H66" {...l} />
    case 5: return <><path d="M51 64 Q60 73 69 64" {...l} /><path d="M56 68 Q56 75 60 75 Q64 75 64 68" fill="#ff6f91" stroke={INK} strokeWidth="2" /></>
    case 6: return <><path d="M48 62 H72 Q72 80 60 80 Q48 80 48 62 Z" fill={INK} stroke={ink} strokeWidth="2.5" strokeLinejoin="round" /><path d="M53 74 Q60 69 67 74 Q66 79 60 79 Q54 79 53 74 Z" fill="#ff6f91" /></>
    case 7: return <path d="M52 70 Q60 63 68 70" {...l} />
    case 8: return <path d="M58 63 Q63 64 60 67 Q64 69 59 71" {...line(ink, 3)} />
    case 9: return <><path d="M50 64 Q60 73 70 64" {...l} /><path d="M54 66.5 L55.5 72 L57 67.5 M63 67.5 L64.5 72 L66 66.5" fill="#fff" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" /></>
    case 10: return <path d="M50 67 Q53 63 56 67 T62 67 T68 67" {...line(ink, 3)} />
    case 11: return <path d="M52 64 Q56 70 60 65 Q64 70 68 64" {...line(ink, 3)} />
    case 12: return <><path d="M50 64 Q60 72 70 64" {...l} /><rect x="55" y="66" width="4.5" height="6" rx="1" fill="#fff" stroke={INK} strokeWidth="1.5" /><rect x="60.5" y="66" width="4.5" height="6" rx="1" fill="#fff" stroke={INK} strokeWidth="1.5" /></>
    case 13: return <><rect x="48" y="63" width="24" height="10" rx="4" fill="#fff" stroke={INK} strokeWidth="2.5" /><path d="M48 68 H72 M54 63 V73 M60 63 V73 M66 63 V73" stroke={INK} strokeWidth="1.5" /></>
    default: return <path d="M51 64 Q60 73 69 64" {...l} />
  }
}

function Face({ kind, ink, shade }: { kind: number; ink: string; shade: string }) {
  switch (kind) {
    case 1: return <path d="M60 63 C55 59 47 59 43 64 C47 63 51 65 54 67 C56 67 58 66 60 65 C62 66 64 67 66 67 C69 65 73 63 77 64 C73 59 65 59 60 63 Z" fill={INK} />
    case 2: return <path d="M60 62 C54 58 46 60 42 57 C40 62 44 66 49 64 C53 63 57 64 60 65 C63 64 67 63 71 64 C76 66 80 62 78 57 C74 60 66 58 60 62 Z" fill={INK} />
    case 3: return <path d="M34 58 C34 80 46 90 60 90 C74 90 86 80 86 58 C82 70 74 76 60 76 C46 76 38 70 34 58 Z" fill={shade} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    case 4: return <path d="M54 74 Q60 88 66 74 Z" fill={shade} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    case 5: return <g fill={INK} opacity="0.55">{[[42, 63], [46, 66], [40, 67], [78, 63], [74, 66], [80, 67]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" />)}</g>
    case 6: return <>{[41, 79].map(x => <path key={x} d={heart(x, 64, 4.5)} fill="#ff4d6d" opacity="0.8" />)}</>
    case 7: return <g {...line(ink === INK ? '#a8213d' : '#ffb3c7', 2.2)}><path d="M73 44 L80 60" /><path d="M74 49 L78 48 M75.5 53 L79.5 52 M77 57 L81 56" /></g>
    case 8: return <g transform="rotate(-20 41 64)"><rect x="33" y="61" width="16" height="7" rx="3" fill="#ffd9a3" stroke={INK} strokeWidth="2" /><rect x="38" y="61" width="6" height="7" fill="#f2b560" /></g>
    case 9: return <g fill="#ff4d6d" stroke={INK} strokeWidth="1.5">{[42, 74].map(x => <g key={x}><rect x={x} y="59" width="5" height="10" rx="1" transform={`rotate(-10 ${x} 59)`} /><rect x={x + 6} y="59" width="5" height="10" rx="1" transform={`rotate(-10 ${x + 6} 59)`} /></g>)}</g>
    case 10: return <circle cx="71" cy="69" r="1.8" fill={INK} />
    default: return null
  }
}

export const LENSES = ['#302747','#ff719c','#36cda4','#77ccff','#ffae34','#9961dd']
export const SCARVES = ['#ffbd24','#d32c45','#25bf97','#922c80','#fff6da','#362d60']

function Eyewear({ kind, trim }: { kind: number; trim: { fill: string; shade: string } }) {
  const l = line(INK, 3)
  if (kind === 15) return <g fill="none" stroke={INK} strokeLinecap="round">
    <path d="M79.5 60 Q88 68 81 77" strokeWidth="4" /><path d="M79.5 60 Q88 68 81 77" stroke="#ffd25e" strokeWidth="2" strokeDasharray="1.6 2.4" />
    <circle cx="71" cy="55" r="10" strokeWidth="6" /><circle cx="71" cy="55" r="10" stroke="#ffc93c" strokeWidth="3.4" fill="#fff8" />
    <path d="M65.5 52 L69 48.5" stroke="#fff" strokeWidth="2" />
  </g>
  if (kind === 16) return <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
    <path fillRule="evenodd" fill="#8d2452" d="M34 46 Q47 42 60 48.5 Q73 42 86 46 Q88 63 74 65 Q64 65 60 58 Q56 65 46 65 Q32 63 34 46 Z M42 55.5 Q49 48 56 55 Q50 61 42 55.5 Z M78 55.5 Q71 48 64 55 Q70 61 78 55.5 Z" />
    <path d="M37 48.5 Q48 45.5 58 51 M83 48.5 Q72 45.5 62 51" fill="none" stroke="#ffd25e" strokeWidth="1.6" />
    <circle cx="60" cy="51" r="2.4" fill="#ffd25e" strokeWidth="1.2" />
  </g>
  if (kind >= 9) return <g stroke={trim.fill} strokeWidth="2">
    <path d="M33 51 H87" />
    {[48,72].map(x => <g key={x}>
      <rect x={x-10} y="48" width="20" height="15" rx="7" fill={LENSES[kind-9]} fillOpacity=".85" />
      <path d={`M${x-6} 54 l4 -3`} stroke="white" />
    </g>)}
  </g>
  switch (kind) {
    case 1: return <g {...l}><circle cx="49" cy="55" r="9" /><circle cx="71" cy="55" r="9" /><path d="M58 55 H62 M40 53 L33 50 M80 53 L87 50" /></g>
    case 2: return <g stroke={INK} strokeWidth="3" strokeLinejoin="round"><rect x="38" y="48" width="20" height="13" rx="5" fill={INK} /><rect x="62" y="48" width="20" height="13" rx="5" fill={INK} /><path d="M58 53 H62" /><path d="M42 51 L48 51 M66 51 L72 51" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></g>
    case 3: return <g fill="none"><circle cx="71" cy="55" r="9" stroke={trim.fill} strokeWidth="3" /><path d="M79 59 Q84 70 78 82" stroke={trim.fill} strokeWidth="1.8" /></g>
    case 4: return <g><path d="M36 44 L84 62" stroke={INK} strokeWidth="2.5" /><ellipse cx="71" cy="56" rx="8" ry="7" fill={INK} /></g>
    case 5: return <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round"><path d={star(49, 55, 10)} fill="#ffc93c" /><path d={star(71, 55, 10)} fill="#ffc93c" /><path d="M58 54 H62" /></g>
    case 6: return <g stroke={INK} strokeWidth="2.5"><path d={heart(49, 55, 8)} fill="#ff4d8d" /><path d={heart(71, 55, 8)} fill="#ff4d8d" /><path d="M57 53 H63" /></g>
    case 7: return <g stroke={INK} strokeWidth="3" strokeLinejoin="round"><path d="M33 52 H87" strokeWidth="6" /><path d="M33 52 H87" stroke="#ff4d8d" strokeWidth="3" /><rect x="39" y="45" width="42" height="18" rx="9" fill="#65b1ce" /><path d="M45 50 L52 50" stroke="#fff" strokeLinecap="round" /></g>
    case 8: return <g stroke={INK} strokeWidth="3" strokeLinejoin="round"><rect x="38" y="48" width="20" height="13" rx="2" fill="#ff4545" opacity="0.85" /><rect x="62" y="48" width="20" height="13" rx="2" fill="#33b7f5" opacity="0.85" /><path d="M58 53 H62 M38 52 L33 50 M82 52 L87 50" fill="none" /></g>
    default: return null
  }
}

/** Neckwear with a cloth behind the body: the cape, the Midnight cloak, the ermine */
export const CLOAKS: Record<number, string> = { 8: '#e23a4e', 17: '#26315f', 18: '#a32638' }

/** Neckwear; a cloak also has a back part, drawn behind the body */
function Neck({ kind, trim, back }: { kind: number; trim: { fill: string; shade: string }; back?: boolean }) {
  const s = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round' as const }
  if (back) return CLOAKS[kind] ? <path d="M42 74 L22 112 L98 112 L78 74 Z" fill={CLOAKS[kind]} {...O} /> : null
  switch (kind) {
    case 1: return <g {...s}><path d="M60 82 L46 75 L46 89 Z" fill="#ff4d8d" /><path d="M60 82 L74 75 L74 89 Z" fill="#ff4d8d" /><circle cx="60" cy="82" r="4" fill="#c4245f" /></g>
    case 9: case 10: case 11: case 12: case 13: case 14:
    case 2: return <g {...s} strokeWidth={3}><path d="M40 76 Q60 86 80 76 L82 84 Q60 94 38 84 Z" fill={SCARVES[kind-9] ?? "#33b7f5"} /><path d="M70 85 L74 100 L80 98 L77 84" fill={SCARVES[kind-9] ?? "#33b7f5"} /></g>
    case 3: return <g {...s}><path d="M56 76 L64 76 L62 81 L58 81 Z" fill="#e23a4e" /><path d="M58 81 L62 81 L65 98 L60 103 L55 98 Z" fill="#e23a4e" /><path d="M57 88 L63 85 M56.5 94 L64 91" stroke="#ffc93c" strokeWidth="1.5" /></g>
    case 4: return <g {...s}><path d="M41 75 Q60 83 79 75 L60 96 Z" fill="#ff7a1a" /><circle cx="54" cy="82" r="1.4" fill="#fff1dc" stroke="none" /><circle cx="64" cy="83" r="1.4" fill="#fff1dc" stroke="none" /><circle cx="60" cy="89" r="1.4" fill="#fff1dc" stroke="none" /></g>
    case 5: return <g {...s}><path d="M52 75 L57 90 M68 75 L63 90" stroke="#33b7f5" strokeWidth="4" /><circle cx="60" cy="93" r="7" fill={trim.fill} /><path d={star(60, 93, 4)} fill={trim.shade} stroke="none" /></g>
    case 6: return <g fill="#fff" stroke={INK} strokeWidth="1.5">{[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = Math.PI * (0.15 + (i / 8) * 0.7); return <circle key={i} cx={60 - 19 * Math.cos(a)} cy={73 + 9 * Math.sin(a)} r="2.6" /> })}</g>
    case 7: return <g><path d="M44 76 Q60 92 76 76" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M44 76 Q60 92 76 76" fill="none" stroke={trim.fill} strokeWidth="3" strokeLinecap="round" strokeDasharray="3 2" /></g>
    case 8: return <g {...s}><path d="M44 74 L52 82 L60 76 L68 82 L76 74 Z" fill="#e23a4e" /><circle cx="60" cy="78" r="3" fill={trim.fill} /></g>
    case 15: return <g {...s}>
      <path d="M46 75 L78 99 L84 94 L55 74 Z" fill="#b93a3a" strokeWidth="2" />
      {[37, 83].map(x => <g key={x}><path d={`M${x - 7} 86 v7 M${x - 3.5} 87 v8 M${x} 87 v8 M${x + 3.5} 87 v8 M${x + 7} 86 v7`} stroke="#d99a1c" strokeWidth="2.6" strokeLinecap="round" /><ellipse cx={x} cy="83" rx="10" ry="5" fill="#ffc93c" /></g>)}
    </g>
    case 16: return <g {...s} strokeWidth={2}>
      <path d="M56 91 L51 104 L56 102 L59 105 L60 92 L61 105 L64 102 L69 104 L64 91 Z" fill="#2c7a66" />
      {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <circle key={i} cx={60 + 6.4 * Math.cos(a)} cy={86 + 6.4 * Math.sin(a)} r="2.6" fill="#38a488" strokeWidth="1.2" /> })}
      <circle cx="60" cy="86" r="5.6" fill="#ffc93c" /><path d="M58 88.6 V85.2 a2 2 0 0 1 4 0 V88.6" fill="none" strokeWidth="1.5" />
    </g>
    case 17: return <g {...s}><path d="M40 70 L52 88 L60 78 L68 88 L80 70 L71 77 L49 77 Z" fill="#26315f" /><path d={star(60, 80, 4.6)} fill="#ffe08a" strokeWidth="1.4" /></g>
    case 18: return <g {...s}><path d="M38 75 Q60 90 82 75 Q87 82 81 86 Q60 98 39 86 Q33 82 38 75 Z" fill="#fffaf0" />{[[44, 82], [52, 88], [60, 85], [68, 89], [76, 82]].map(([x, y]) => <path key={x} d={`M${x} ${y - 2} l1.5 4 h-3 z`} fill={INK} stroke="none" />)}</g>
    default: return null
  }
}

function Backdrop({ kind, color }: { kind: number; color: string }) {
  const light = { fill: '#fff', opacity: 0.09 }
  switch (kind) {
    case 1: return null
    case 2: return <g {...light}>{[-60, -30, 0, 30, 60, 90, 120].map(x => <path key={x} d={`M${x} 120 L${x + 60} 0 L${x + 75} 0 L${x + 15} 120 Z`} />)}</g>
    case 3: return <g {...light}>{Array.from({ length: 36 }, (_, i) => <circle key={i} cx={10 + (i % 6) * 20 + (Math.floor(i / 6) % 2) * 10} cy={10 + Math.floor(i / 6) * 20} r="3.5" />)}</g>
    case 4: return <g {...light}>{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <path key={i} d={`M60 60 L${60 + 90 * Math.cos(a)} ${60 + 90 * Math.sin(a)} L${60 + 90 * Math.cos(a + 0.26)} ${60 + 90 * Math.sin(a + 0.26)} Z`} /> })}</g>
    case 5: return <g {...light} opacity="0.16">{[[18, 22, 6], [96, 18, 5], [104, 70, 7], [14, 84, 5], [36, 46, 3], [86, 44, 3]].map(([x, y, r]) => <path key={`${x}${y}`} d={star(x, y, r)} />)}</g>
    default: return <g {...light} data-color={color}>{[0, 1, 2, 3, 4, 5].flatMap(r => [0, 1, 2, 3, 4, 5].filter(c => (r + c) % 2 === 0).map(c => <rect key={`${r}${c}`} x={c * 20} y={r * 20} width="20" height="20" />))}</g>
  }
}

export default function Avatar({ spec, size = 96, prestige = 0, className, title, frameless = false }: { spec: AvatarSpec | null; frameless?: boolean; size?: number; prestige?: number; className?: string; title?: string }) {
  const a = { ...DEFAULT_AVATAR, ...(spec ?? {}) }
  const body = at(AV_BODIES, a.c)
  const trim = at(AV_TRIMS, a.r)
  const bg = at(AV_BGS, a.b)
  const piece = ((a.p % AV_PIECES.length) + AV_PIECES.length) % AV_PIECES.length
  const ix = (n: number, list: unknown[]) => ((n % list.length) + list.length) % list.length
  const parts: ReactNode = (
    <>
      <Neck kind={ix(a.n, AV_NECK)} trim={trim} back />
      <rect x="26" y="99" width="68" height="14" rx="7" fill={body.shade} {...O} />
      <path d={BODY} fill={body.fill} {...O} />
      <g clipPath="url(#rf-av-body)"><Pattern kind={ix(a.t, AV_PATTERNS)} shade={body.shade} /></g>
      <path d={BODY} fill="none" {...O} />
      <Top piece={piece} body={body.fill} shade={body.shade} trim={trim} />
      <circle cx="60" cy="57" r="27" fill={body.fill} {...O} />
      <circle cx="42" cy="65" r="5" fill="#ff6f91" opacity="0.45" />
      <circle cx="78" cy="65" r="5" fill="#ff6f91" opacity="0.45" />
      <Face kind={ix(a.f, AV_FACE)} ink={body.face} shade={body.shade} />
      <Eyes kind={ix(a.e, AV_EYES)} ink={body.face} />
      <Brows kind={ix(a.w, AV_BROWS)} ink={body.face} />
      <Mouth kind={ix(a.m, AV_MOUTHS)} ink={body.face} />
      <Eyewear kind={ix(a.g, AV_EYEWEAR)} trim={trim} />
      <Neck kind={ix(a.n, AV_NECK)} trim={trim} />
    </>
  )
  return (
    <span className={className} style={{ position: 'relative', display: 'inline-block', width: size, height: size, flex: 'none' }}>
      <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={title ?? `${body.name} ${AV_PIECES[piece].toLowerCase()} avatar`}>
        <defs>
          <clipPath id="rf-av-clip"><circle cx="60" cy="60" r="58" /></clipPath>
          <clipPath id="rf-av-body"><path d={BODY} /></clipPath>
        </defs>
        {!frameless && <circle cx="60" cy="60" r="58" fill={bg} />}
        <g clipPath={frameless ? undefined : "url(#rf-av-clip)"}>
          {!frameless && <Backdrop kind={ix(a.k, AV_BG_PATTERNS)} color={bg} />}
          <g style={{filter:'drop-shadow(0 3px 1.6px #39182966)'}}>{parts}</g>
        </g>
        {!frameless && <circle cx="60" cy="60" r="56" fill="none" stroke="#fff1d2" strokeWidth="5" />}
      </svg>
      {prestige > 0 && (
        <span style={{ position: 'absolute', right: -size * 0.08, bottom: -size * 0.06 }}>
          <Crest prestige={prestige} size={Math.round(size * 0.46)} />
        </span>
      )}
    </span>
  )
}

// Decals reuse the exact same marks as the small player badges.
export function Decals({ a, blink = false }: { a: AvatarSpec; blink?: boolean }) {
  const { face: ink, shade } = at(AV_BODIES, a.c)
  const trim = at(AV_TRIMS, a.r)
  const face = (closed: boolean) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="28 35 64 44">
      {a.f !== 8 && <Face kind={a.f} ink={ink} shade={shade} />}
      {closed ? <Eyes kind={4} ink={ink} /> : ![0,1,6].includes(a.e) && <Eyes kind={a.e} ink={ink} />}
      {a.w !== 1 && <Brows kind={a.w} ink={ink} />}
      <g transform="translate(60 67) scale(.74 .68) translate(-60 -67)"><Mouth kind={a.m} ink={ink} /></g>
      {a.g !== 1 && a.g !== 15 && <Eyewear kind={a.g} trim={trim} />}
    </svg>
  )
  return <>
    {face(false)}
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="300" viewBox="30 74 60 30">
      {!isScarf(a.n) && a.n < FREE.n && <Neck kind={a.n} trim={trim} />}
    </svg>
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="300" viewBox="30 74 60 30">
      <Pattern kind={a.t} shade={shade} />
    </svg>
    {blink && face(true)}
  </>
}

// Isolate the feature so another accessory cannot obscure it in the picker.
const detailViews = {
  e: '35 30 50 50', w: '35 19 50 50', m: '40 48 40 40', f: '28 35 64 64',
  g: '27 22 66 66', n: '28 54 64 64', t: '30 74 60 30', k: '0 0 120 120',
}
export function Detail({ part, kind, spec }: { part: keyof typeof detailViews; kind: number; spec: AvatarSpec }) {
  const { face: ink, shade, fill } = at(AV_BODIES, spec.c)
  const trim = at(AV_TRIMS, spec.r)
  const bg = at(AV_BGS, spec.b)
  if (!kind && ['w', 'f', 'g', 'n'].includes(part)) return <span>None</span>
  return (
    <svg aria-hidden="true" data-detail={part} viewBox={detailViews[part]} style={{ background: part === 'k' ? bg : fill }}>
      {part === 'e' && <Eyes kind={kind} ink={ink} />}
      {part === 'w' && <Brows kind={kind} ink={ink} />}
      {part === 'm' && <Mouth kind={kind} ink={ink} />}
      {part === 'f' && <Face kind={kind} ink={ink} shade={shade} />}
      {part === 'g' && <Eyewear kind={kind} trim={trim} />}
      {part === 'n' && <Neck kind={kind} trim={trim} />}
      {part === 't' && <Pattern kind={kind} shade={shade} />}
      {part === 'k' && <Backdrop kind={kind} color={bg} />}
    </svg>
  )
}
