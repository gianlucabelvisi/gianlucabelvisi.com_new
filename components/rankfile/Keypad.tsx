import Icon, { type IconName } from './Icons'
import styles from './RankFile.module.css'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8']
const PIECES: [string, IconName][] = [['K', 'king'], ['Q', 'queen'], ['R', 'rook'], ['B', 'bishop'], ['N', 'knight']]

/**
 * The on-screen keys: on phones this replaces the system keyboard (which would cover the board),
 * on desktop it sits next to the real keyboard as a reminder of what you can type.
 */
export default function Keypad({ mode, onKey, disabled, canSubmit }: {
  mode: 'square' | 'move' | 'piece'
  onKey: (k: string) => void
  disabled: boolean
  canSubmit: boolean
}) {
  const key = (k: string, label: React.ReactNode = k, cls = '') => (
    <button
      key={k}
      type="button"
      className={`${styles.key} ${cls}`}
      disabled={disabled}
      // pointerdown, not click: faster on phones, and the button never steals focus
      onPointerDown={e => { e.preventDefault(); if (!disabled) onKey(k) }}
      onKeyDown={e => { if (e.key === ' ') { e.preventDefault(); onKey(k) } }}
      aria-label={k === 'Backspace' ? 'Delete' : k}
    >
      {label}
    </button>
  )
  if (mode === 'piece') {
    return (
      <div className={`${styles.keypad} ${styles.keypadPiece}`}>
        <div className={styles.keyRow}>{[...PIECES, ['P', 'pawn'] as [string, IconName]].slice(0, 3).map(([k, g]) => key(k, <><Icon name={g} className={styles.keyGlyph} />{k}</>, styles.keyPiece))}</div>
        <div className={styles.keyRow}>{[...PIECES, ['P', 'pawn'] as [string, IconName]].slice(3).map(([k, g]) => key(k, <><Icon name={g} className={styles.keyGlyph} />{k}</>, styles.keyPiece))}</div>
      </div>
    )
  }
  return (
    <div className={`${styles.keypad} ${mode === 'square' ? styles.keypadSquare : ''}`}>
      {mode === 'move' && (
        <div className={styles.keyRow}>
          {PIECES.map(([k, g]) => key(k, <><Icon name={g} className={styles.keyGlyph} />{k}</>, styles.keyPiece))}
          {key('x', 'x', styles.keySym)}
          {key('=', '=', styles.keySym)}
          {key('+', '+', styles.keySym)}
          {key('#', '#', styles.keySym)}
        </div>
      )}
      <div className={styles.keyRow}>{FILES.map(f => key(f))}</div>
      <div className={styles.keyRow}>{RANKS.map(r => key(r))}</div>
      <div className={styles.keyRow}>
        {mode === 'move' && key('O-O', 'O-O', styles.keyWide)}
        {mode === 'move' && key('O-O-O', 'O-O-O', styles.keyWide)}
        {key('Backspace', <Icon name="backspace" size="1.3em" />, styles.keyWide)}
        {mode === 'move' && (
          <button type="button" className={`${styles.key} ${styles.keyEnter}`} disabled={disabled || !canSubmit} onPointerDown={e => { e.preventDefault(); if (!disabled && canSubmit) onKey('Enter') }}>
            Check <Icon name="enter" />
          </button>
        )}
      </div>
    </div>
  )
}
