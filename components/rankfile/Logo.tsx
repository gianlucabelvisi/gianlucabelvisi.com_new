import Icon from './Icons'
import styles from './RankFile.module.css'

/**
 * The Rank & File wordmark, set on a piece of chessboard: RANK on the eighth rank, FILE on the seventh,
 * one square further right, the gap filled by a knight. That's a knight's move between the two words.
 * Every tile keeps its real colour and carries its own tiny coordinate.
 */
const ROWS: { rank: number; cells: (string | null)[] }[] = [
  { rank: 8, cells: ['R', 'A', 'N', 'K', null] },
  { rank: 7, cells: ['knight', 'F', 'I', 'L', 'E'] },
]

export default function Logo({ size = 'clamp(52px, 15vw, 96px)', compact = false }: { size?: string; compact?: boolean }) {
  const Tag = compact ? 'span' : 'h1'
  let i = 0
  return (
    <Tag className={styles.wordmark} style={{ ['--tile' as string]: size }} aria-label="Rank and File">
      {ROWS.map(({ rank, cells }) => cells.map((c, f) => {
        if (c === null) return <span key={`${rank}${f}`} aria-hidden="true" />
        const light = (f + rank) % 2 === 0 // a8 is a light square, as on a real board
        const n = i++
        return (
          <span key={`${rank}${f}`} aria-hidden="true" style={{ ['--i' as string]: n }}
            className={`${styles.tileL} ${c === 'knight' ? styles.tileKnight : light ? styles.tileLight : styles.tileDark}`}>
            {c === 'knight' ? <Icon name="knight" /> : c}
            <small>{'abcde'[f]}{rank}</small>
          </span>
        )
      }))}
    </Tag>
  )
}
