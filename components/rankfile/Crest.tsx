import Icon, { type IconName } from './Icons'

/**
 * The prestige avatar: a medallion whose piece gets promoted each time you finish the course,
 * pawn → knight → bishop → rook → queen → king, in bronze, silver, gold, emerald, ruby and diamond.
 * Past the king it stays a diamond king and the numeral keeps counting.
 */
export interface Tier { name: string; piece: IconName; color: string; shade: string; ink: string }

export const TIERS: Tier[] = [
  { name: 'Recruit', piece: 'pawn', color: '#5b5296', shade: '#3a3270', ink: '#cfc8ff' },
  { name: 'Bronze Pawn', piece: 'pawn', color: '#e0954f', shade: '#9c5a22', ink: '#3b1d05' },
  { name: 'Silver Knight', piece: 'knight', color: '#d5deef', shade: '#8d98b4', ink: '#27304a' },
  { name: 'Gold Bishop', piece: 'bishop', color: '#ffc93c', shade: '#c48a00', ink: '#4a3000' },
  { name: 'Emerald Rook', piece: 'rook', color: '#3fe08a', shade: '#1a9a55', ink: '#063b1f' },
  { name: 'Ruby Queen', piece: 'queen', color: '#ff4d8d', shade: '#b01f57', ink: '#fff' },
  { name: 'Diamond King', piece: 'king', color: '#7ee0ff', shade: '#2a9ac4', ink: '#05324a' },
]

export const tierFor = (prestige: number): Tier => TIERS[Math.min(prestige, TIERS.length - 1)]

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
export const roman = (n: number) => ROMAN[n] ?? String(n)

/** Laurel leaves around the rim, as many pairs as the tier is high */
function Laurel({ pairs, color }: { pairs: number; color: string }) {
  const leaves = []
  for (let k = 0; k < pairs; k++) {
    const a = 118 + k * 17 // degrees, from bottom-left upwards
    for (const side of [-1, 1]) {
      const deg = 90 + side * (a - 90)
      const r = 44
      const x = 50 + r * Math.cos((deg * Math.PI) / 180)
      const y = 50 + r * Math.sin((deg * Math.PI) / 180)
      leaves.push(<ellipse key={`${k}${side}`} cx={x} cy={y} rx="6.5" ry="3" fill={color} transform={`rotate(${deg + 90 * side} ${x} ${y})`} />)
    }
  }
  return <g>{leaves}</g>
}

export default function Crest({ prestige, size = 40, className, title }: { prestige: number; size?: number; className?: string; title?: string }) {
  const t = tierFor(prestige)
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={title ?? `Prestige ${prestige}: ${t.name}`} style={{ flex: 'none', overflow: 'visible' }}>
      <title>{title ?? (prestige ? `Prestige ${roman(prestige)} · ${t.name}` : 'No prestige yet')}</title>
      {prestige > 0 && <Laurel pairs={Math.min(6, 2 + prestige)} color={t.color} />}
      <circle cx="50" cy="53" r="33" fill={t.shade} />
      <circle cx="50" cy="50" r="33" fill={t.color} />
      <circle cx="50" cy="50" r="27" fill="none" stroke={t.shade} strokeWidth="2.5" strokeDasharray={prestige ? '0' : '4 4'} opacity={0.7} />
      <g transform="translate(29 27) scale(1.75)" color={t.ink}><Icon name={t.piece} size={24} /></g>
      {prestige > 0 && (
        <g>
          <rect x="30" y="80" width="40" height="17" rx="5" fill={t.shade} />
          <text x="50" y="92.5" textAnchor="middle" fontFamily="var(--ui)" fontWeight="900" fontSize="13" fill="#fff">{roman(prestige)}</text>
        </g>
      )}
    </svg>
  )
}
