import styles from './RankFile.module.css'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8']
const PIECES: [string, string][] = [['K', '♔'], ['Q', '♕'], ['R', '♖'], ['B', '♗'], ['N', '♘']]

/**
 * The on-screen keys: on phones this replaces the system keyboard (which would cover the board),
 * on desktop it sits next to the real keyboard as a reminder of what you can type.
 */
export default function Keypad({ mode, onKey, disabled, canSubmit }: {
  mode: 'square' | 'move'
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
  return (
    <div className={`${styles.keypad} ${mode === 'square' ? styles.keypadSquare : ''}`}>
      {mode === 'move' && (
        <div className={styles.keyRow}>
          {PIECES.map(([k, g]) => key(k, <><span className={styles.keyGlyph}>{g}</span>{k}</>, styles.keyPiece))}
          {key('x', '×', styles.keySym)}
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
        {key('Backspace', '⌫', styles.keyWide)}
        {mode === 'move' && (
          <button type="button" className={`${styles.key} ${styles.keyEnter}`} disabled={disabled || !canSubmit} onPointerDown={e => { e.preventDefault(); if (!disabled && canSubmit) onKey('Enter') }}>
            Check ↵
          </button>
        )}
      </div>
    </div>
  )
}
