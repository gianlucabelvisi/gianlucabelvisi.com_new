import type { AvatarSpec } from '../../lib/rankfile/profile'
import Crest from './Crest'

/**
 * The player's avatar: a little chess character. A round body on a plinth, a face, and on top whatever
 * marks its piece: a pawn's bobble, a knight's ears and mane, a bishop's mitre, a rook's battlements,
 * a queen's or king's crown. Sticker style: flat colours, thick dark outline. The prestige medal is pinned on.
 */

const INK = '#17123a'
const GOLD = '#ffc93c'
const GOLD_SHADE = '#c48a00'

export const AV_PIECES = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King']
export const AV_BODIES: { name: string; fill: string; shade: string; face: string }[] = [
  { name: 'Ivory', fill: '#fff1dc', shade: '#d9c3a0', face: INK },
  { name: 'Ebony', fill: '#3b2a6e', shade: '#251b4d', face: '#fff1dc' },
  { name: 'Flamingo', fill: '#ff6fa3', shade: '#c4245f', face: INK },
  { name: 'Sky', fill: '#5cc8f8', shade: '#1683b8', face: INK },
  { name: 'Lime', fill: '#a6e06a', shade: '#5c9a22', face: INK },
  { name: 'Sun', fill: '#ffcf4a', shade: '#c48a00', face: INK },
  { name: 'Tangerine', fill: '#ff8f3a', shade: '#c25a0e', face: INK },
  { name: 'Mint', fill: '#5fe8a0', shade: '#1fa65d', face: INK },
  { name: 'Lilac', fill: '#c59bff', shade: '#7d45d6', face: INK },
]
export const AV_EYES = ['Dots', 'Big', 'Happy', 'Wink', 'Sleepy', 'Fierce']
export const AV_MOUTHS = ['Smile', 'Grin', 'Oh', 'Smirk', 'Flat', 'Tongue']
export const AV_EXTRAS = ['Nothing', 'Glasses', 'Shades', 'Monocle', 'Moustache', 'Bow tie', 'Freckles', 'Scarf']
export const AV_BGS = ['#2f266e', '#ff4d8d', '#33b7f5', '#8fd14f', '#ffb020', '#b57bff', '#fff1dc', '#17123a']

const pickN = (n: number) => Math.floor(Math.random() * n)
export function randomAvatar(): AvatarSpec {
  return { p: pickN(AV_PIECES.length), c: pickN(AV_BODIES.length), e: pickN(AV_EYES.length), m: pickN(AV_MOUTHS.length), x: pickN(AV_EXTRAS.length), b: pickN(AV_BGS.length) }
}
/** What a new player sees before choosing: an ivory pawn, smiling */
export const DEFAULT_AVATAR: AvatarSpec = { p: 0, c: 0, e: 0, m: 0, x: 0, b: 0 }

const at = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]

/** Headgear, drawn behind the head so it reads as part of the silhouette */
function Top({ piece, body, shade }: { piece: number; body: string; shade: string }) {
  const o = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  switch (piece) {
    case 1: // knight: ears and a mane
      return (
        <g {...o}>
          <path d="M43 40 L38 16 L55 31 Z" fill={body} />
          <path d="M77 40 L82 16 L65 31 Z" fill={body} />
          <path d="M48 32 L52 17 L58 29 L63 14 L68 29 L75 20 L76 36 Z" fill={shade} />
        </g>
      )
    case 2: // bishop: a mitre with its slit
      return (
        <g {...o}>
          <path d="M60 3 C76 13 79 27 74 38 L46 38 C41 27 44 13 60 3 Z" fill={body} />
          <path d="M53 16 L66 30" fill="none" />
          <circle cx="60" cy="4" r="4.5" fill={body} />
        </g>
      )
    case 3: // rook: battlements
      return (
        <g {...o}>
          <rect x="37" y="23" width="46" height="16" rx="2.5" fill={body} />
          <rect x="37" y="12" width="11" height="13" rx="2" fill={body} />
          <rect x="54.5" y="12" width="11" height="13" rx="2" fill={body} />
          <rect x="72" y="12" width="11" height="13" rx="2" fill={body} />
        </g>
      )
    case 4: // queen: a crown of points
      return (
        <g {...o}>
          <path d="M37 40 L33 17 L46 29 L52 11 L60 26 L68 11 L74 29 L87 17 L83 40 Z" fill={GOLD} />
          {[[33, 15], [52, 9], [68, 9], [87, 15]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={GOLD} />)}
          <path d="M40 36 H80" stroke={GOLD_SHADE} strokeWidth="3" />
        </g>
      )
    case 5: // king: a crown and a cross
      return (
        <g {...o}>
          <path d="M38 40 L37 22 L48 29 L60 18 L72 29 L83 22 L82 40 Z" fill={GOLD} />
          <rect x="56" y="1" width="8" height="19" rx="2" fill={GOLD} />
          <rect x="50" y="6" width="20" height="7" rx="2" fill={GOLD} />
        </g>
      )
    default: // pawn: a bobble
      return <circle cx="60" cy="28" r="10" fill={body} {...o} />
  }
}

function Eyes({ kind, ink }: { kind: number; ink: string }) {
  const line = { stroke: ink, strokeWidth: 3.5, fill: 'none', strokeLinecap: 'round' as const }
  const dot = (x: number) => <g key={x}><circle cx={x} cy="55" r="4.6" fill={ink} /><circle cx={x + 1.6} cy="53.4" r="1.5" fill="#fff" /></g>
  const arc = (x: number) => <path key={x} d={`M${x - 5} 57 Q${x} 50 ${x + 5} 57`} {...line} />
  switch (kind) {
    case 1: return <>{[49, 71].map(x => <g key={x}><circle cx={x} cy="55" r="7" fill="#fff" stroke={INK} strokeWidth="2.5" /><circle cx={x + 1} cy="56" r="3.8" fill={INK} /><circle cx={x + 2.4} cy="54.5" r="1.3" fill="#fff" /></g>)}</>
    case 2: return <>{[50, 70].map(arc)}</>
    case 3: return <>{dot(50)}{arc(70)}</>
    case 4: return <>{[50, 70].map(x => <g key={x}><path d={`M${x - 6} 55 H${x + 6}`} {...line} /><path d={`M${x - 4} 55 Q${x} 60 ${x + 4} 55`} fill={ink} /></g>)}</>
    case 5: return <>{dot(50)}{dot(70)}<path d="M43 46 L55 49 M77 46 L65 49" {...line} /></>
    default: return <>{dot(50)}{dot(70)}</>
  }
}

function Mouth({ kind, ink }: { kind: number; ink: string }) {
  const line = { stroke: ink, strokeWidth: 3.5, fill: 'none', strokeLinecap: 'round' as const }
  switch (kind) {
    case 1: return <><path d="M50 64 H70 Q70 76 60 76 Q50 76 50 64 Z" fill={INK} stroke={ink} strokeWidth="2.5" strokeLinejoin="round" /><rect x="53" y="64" width="14" height="4" rx="1" fill="#fff" /></>
    case 2: return <ellipse cx="60" cy="68" rx="4.2" ry="5" fill={ink} />
    case 3: return <path d="M53 68 Q62 71 68 63" {...line} />
    case 4: return <path d="M54 68 H66" {...line} />
    case 5: return <><path d="M51 64 Q60 73 69 64" {...line} /><path d="M56 68 Q56 75 60 75 Q64 75 64 68" fill="#ff6f91" stroke={INK} strokeWidth="2" /></>
    default: return <path d="M51 64 Q60 73 69 64" {...line} />
  }
}

function Extra({ kind, ink }: { kind: number; ink: string }) {
  switch (kind) {
    case 1: return <g fill="none" stroke={INK} strokeWidth="3"><circle cx="49" cy="55" r="9" /><circle cx="71" cy="55" r="9" /><path d="M58 55 H62 M40 53 L33 50 M80 53 L87 50" /></g>
    case 2: return <g stroke={INK} strokeWidth="3" strokeLinejoin="round"><rect x="38" y="48" width="20" height="13" rx="5" fill={INK} /><rect x="62" y="48" width="20" height="13" rx="5" fill={INK} /><path d="M58 53 H62" /><path d="M42 51 L48 51" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><path d="M66 51 L72 51" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></g>
    case 3: return <g fill="none"><circle cx="71" cy="55" r="9" stroke={GOLD} strokeWidth="3" /><path d="M79 59 Q84 70 78 82" stroke={GOLD} strokeWidth="1.8" /></g>
    case 4: return <path d="M60 63 C55 59 47 59 43 64 C47 63 51 65 54 67 C56 67 58 66 60 65 C62 66 64 67 66 67 C69 65 73 63 77 64 C73 59 65 59 60 63 Z" fill={INK} stroke={ink === INK ? INK : '#0b0820'} strokeWidth="1.5" />
    case 5: return <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round"><path d="M60 82 L46 75 L46 89 Z" fill="#ff4d8d" /><path d="M60 82 L74 75 L74 89 Z" fill="#ff4d8d" /><circle cx="60" cy="82" r="4" fill="#c4245f" /></g>
    case 6: return <g fill={INK} opacity="0.55">{[[42, 63], [46, 66], [40, 67], [78, 63], [74, 66], [80, 67]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" />)}</g>
    case 7: return <g stroke={INK} strokeWidth="3" strokeLinejoin="round"><path d="M40 76 Q60 86 80 76 L82 84 Q60 94 38 84 Z" fill="#33b7f5" /><path d="M70 85 L74 100 L80 98 L77 84" fill="#33b7f5" /></g>
    default: return null
  }
}

export default function Avatar({ spec, size = 96, prestige = 0, className, title }: { spec: AvatarSpec | null; size?: number; prestige?: number; className?: string; title?: string }) {
  const a = spec ?? DEFAULT_AVATAR
  const body = at(AV_BODIES, a.c)
  const bg = at(AV_BGS, a.b)
  const o = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round' as const }
  return (
    <span className={className} style={{ position: 'relative', display: 'inline-block', width: size, height: size, flex: 'none' }}>
      <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={title ?? `${at(AV_BODIES, a.c).name} ${at(AV_PIECES, a.p).toLowerCase()} avatar`}>
        <defs><clipPath id="rf-av-clip"><circle cx="60" cy="60" r="58" /></clipPath></defs>
        <circle cx="60" cy="60" r="58" fill={bg} />
        <g clipPath="url(#rf-av-clip)">
          {/* a soft chequer in the background, like a board behind the portrait */}
          <g fill="#fff" opacity="0.08">{[0, 1, 2, 3, 4, 5].flatMap(r => [0, 1, 2, 3, 4, 5].filter(c => (r + c) % 2 === 0).map(c => <rect key={`${r}${c}`} x={c * 20} y={r * 20} width="20" height="20" />))}</g>
          <rect x="26" y="99" width="68" height="14" rx="7" fill={body.shade} {...o} />
          <path d="M35 101 C35 86 40 78 48 73 L72 73 C80 78 85 86 85 101 Z" fill={body.fill} {...o} />
          <Top piece={a.p % AV_PIECES.length} body={body.fill} shade={body.shade} />
          <circle cx="60" cy="57" r="27" fill={body.fill} {...o} />
          <circle cx="42" cy="65" r="5" fill="#ff6f91" opacity="0.45" />
          <circle cx="78" cy="65" r="5" fill="#ff6f91" opacity="0.45" />
          <Eyes kind={a.e % AV_EYES.length} ink={body.face} />
          <Mouth kind={a.m % AV_MOUTHS.length} ink={body.face} />
          <Extra kind={a.x % AV_EXTRAS.length} ink={body.face} />
        </g>
        <circle cx="60" cy="60" r="57" fill="none" stroke={INK} strokeWidth="3" />
      </svg>
      {prestige > 0 && (
        <span style={{ position: 'absolute', right: -size * 0.08, bottom: -size * 0.06 }}>
          <Crest prestige={prestige} size={Math.round(size * 0.46)} />
        </span>
      )}
    </span>
  )
}
