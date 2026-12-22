/**
 * Rank & File icons: one chunky, rounded set drawn on a 24-unit grid in currentColor, so they take the colour
 * of whatever they sit in (a unit's button, a tile header, the dim top bar).
 */
import type { CSSProperties, ReactNode } from 'react'

export type IconName =
  | 'flame' | 'chart' | 'sound' | 'mute' | 'music' | 'musicOff' | 'menu' | 'close' | 'back' | 'heart' | 'lock' | 'star'
  | 'bolt' | 'target' | 'cloud' | 'cloudOff' | 'replay' | 'flip' | 'book' | 'crown' | 'question' | 'cross' | 'plus'
  | 'shuffle' | 'spark' | 'hand' | 'tag' | 'enter' | 'backspace' | 'check' | 'clock'
  | 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn' | 'kingDark'
  | 'calendar' | 'timer' | 'users' | 'swords' | 'eye' | 'eyeOff' | 'path' | 'trophy' | 'share' | 'gear' | 'link' | 'globe' | 'userPlus' | 'medal' | 'snow'

const BASE = <rect x="5" y="19" width="14" height="3" rx="1.5" />

const PIECES: Record<'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn', ReactNode> = {
  pawn: <>{BASE}<circle cx="12" cy="6.6" r="3.3" /><path d="M8.2 18.5h7.6l-1.3-5.2c1.2-.7 1.9-1.6 1.9-2.6H7.6c0 1 .7 1.9 1.9 2.6z" /></>,
  rook: <>{BASE}<path d="M5.8 2.8h2.7v2.1h2.1V2.8h2.8v2.1h2.1V2.8h2.7v5.4l-2.2 1.9.8 8.4H7.4l.8-8.4-2.4-1.9z" /></>,
  bishop: <>{BASE}<path fillRule="evenodd" d="M12 1.8c3.3 2.6 5 5.4 5 8.2 0 2.3-1.3 3.8-3 4.5l.9 4H9.1l.9-4c-1.7-.7-3-2.2-3-4.5 0-2.8 1.7-5.6 5-8.2zm2 3.9-3.3 3.6 1.1 1 3.3-3.6z" /></>,
  knight: <>{BASE}<path fillRule="evenodd" d="M6.6 18.5h11.1l-.4-3.2c-.4-2.8.6-4.9.6-7.5 0-3.4-2.6-6-6.2-6.4l-1-1.6-1.3 2.3C7.2 3.4 5.6 5.6 4.9 7.8l-.9 2.9 1.7 1.6 2.6-1.4 2.6-.4c-.6 2.5-3.6 4.6-4.3 8zm2.1-11.6a1.15 1.15 0 1 0 2.3 0 1.15 1.15 0 1 0-2.3 0z" /></>,
  queen: <>{BASE}<path d="M5.3 18.5h13.4l-.8-4.4L21 7.2l-4.6 3.5L14.2 4 12 10.4 9.8 4l-2.2 6.7L3 7.2l3.1 6.9z" /><circle cx="3" cy="6.4" r="1.6" /><circle cx="9.8" cy="3.2" r="1.6" /><circle cx="14.2" cy="3.2" r="1.6" /><circle cx="21" cy="6.4" r="1.6" /></>,
  king: <>{BASE}<path d="M10.9 1.5h2.2v2.2h2.2v2.1h-2.2v1.8c2.9.4 5 2.2 5 4.8 0 1.6-.7 2.9-1.9 3.8l.6 2.3H7.2l.6-2.3c-1.2-.9-1.9-2.2-1.9-3.8 0-2.6 2.1-4.4 5-4.8V5.8H8.7V3.7h2.2z" /></>,
}

const ICONS: Record<IconName, ReactNode> = {
  ...PIECES,
  kingDark: <>{PIECES.king}<path fill="var(--rf-bg, #17123a)" d="M12 9.6c-2 .2-3.6 1.3-3.6 2.9 0 .9.4 1.6 1 2.1h5.2c.6-.5 1-1.2 1-2.1 0-1.6-1.6-2.7-3.6-2.9z" /></>,
  flame: <><path d="M12 1.8c.7 3.3 2.8 5 4.6 6.9 1.6 1.7 2.8 3.6 2.8 6.2 0 4.1-3.3 6.9-7.4 6.9s-7.4-2.8-7.4-6.9c0-2.5 1.1-4.4 2.8-5.9.2 1.7 1 2.9 2.3 3.6-.3-3.8.6-7.5 2.3-10.8z" /><path opacity=".45" fill="#fff" d="M12 12.2c.4 1.7 1.5 2.5 2.3 3.4.6.7 1 1.4 1 2.4 0 1.8-1.5 2.9-3.3 2.9s-3.3-1.1-3.3-2.9c0-1.6 1-2.6 2-3.3 0 .7.3 1.3.8 1.6 0-1.5.2-2.9.5-4.1z" /></>,
  chart: <><rect x="3.5" y="12" width="4.4" height="8.5" rx="1.6" /><rect x="9.8" y="4" width="4.4" height="16.5" rx="1.6" /><rect x="16.1" y="8.5" width="4.4" height="12" rx="1.6" /></>,
  sound: <><path d="M3.5 9.2c0-.7.5-1.2 1.2-1.2h3l4.3-3.7c.8-.7 2-.1 2 .9v13.6c0 1-1.2 1.6-2 .9L7.7 16h-3c-.7 0-1.2-.5-1.2-1.2z" /><path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M17 8.6c1 1 1.6 2.1 1.6 3.4s-.6 2.4-1.6 3.4M19.6 5.8c1.7 1.7 2.7 3.8 2.7 6.2s-1 4.5-2.7 6.2" /></>,
  mute: <><path d="M3.5 9.2c0-.7.5-1.2 1.2-1.2h3l4.3-3.7c.8-.7 2-.1 2 .9v13.6c0 1-1.2 1.6-2 .9L7.7 16h-3c-.7 0-1.2-.5-1.2-1.2z" /><path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M16.8 9.2l5 5.6M21.8 9.2l-5 5.6" /></>,
  music: <><path d="M9 17.3V6.4c0-.6.4-1.1 1-1.2l9.2-1.9c.7-.1 1.3.4 1.3 1.1v10.8h-2.3V7.6L11.3 9v8.3z" /><ellipse cx="6.6" cy="17.6" rx="3.1" ry="2.6" /><ellipse cx="16.9" cy="15.8" rx="3.1" ry="2.6" /></>,
  musicOff: <><g opacity=".55"><path d="M9 17.3V6.4c0-.6.4-1.1 1-1.2l9.2-1.9c.7-.1 1.3.4 1.3 1.1v10.8h-2.3V7.6L11.3 9v8.3z" /><ellipse cx="6.6" cy="17.6" rx="3.1" ry="2.6" /><ellipse cx="16.9" cy="15.8" rx="3.1" ry="2.6" /></g><path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M3.5 3.5l17 17" /></>,
  menu: <><rect x="3.5" y="5" width="17" height="2.8" rx="1.4" /><rect x="3.5" y="10.6" width="17" height="2.8" rx="1.4" /><rect x="3.5" y="16.2" width="17" height="2.8" rx="1.4" /></>,
  close: <path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />,
  back: <path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M19 12H6m5.5-6.5L5 12l6.5 6.5" />,
  heart: <path d="M12 20.8C5.8 16.8 2.3 13.3 2.3 8.9 2.3 5.9 4.6 3.8 7.3 3.8c2 0 3.7 1 4.7 2.7 1-1.7 2.7-2.7 4.7-2.7 2.7 0 5 2.1 5 5.1 0 4.4-3.5 7.9-9.7 11.9z" />,
  lock: <><rect x="4.5" y="10" width="15" height="11" rx="3" /><path fill="none" stroke="currentColor" strokeWidth="2.8" d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  star: <path stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M12 2.6l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.2l-5.7 3.1 1.1-6.4-4.6-4.5 6.4-.9z" />,
  bolt: <path d="M13.8 1.8 4.6 13.6c-.4.5 0 1.3.7 1.3h5.2l-1.6 7.3 9.4-12c.4-.6 0-1.3-.7-1.3h-5.3z" />,
  target: <><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" strokeWidth="2.4" /><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2.4" /><circle cx="12" cy="12" r="1.9" /></>,
  cloud: <path d="M7 19.5h10.6a4.4 4.4 0 0 0 .7-8.7 6 6 0 0 0-11.6-1.4A5.1 5.1 0 0 0 7 19.5z" />,
  cloudOff: <><path opacity=".55" d="M7 19.5h10.6a4.4 4.4 0 0 0 .7-8.7 6 6 0 0 0-11.6-1.4A5.1 5.1 0 0 0 7 19.5z" /><path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M3.5 3.5l17 17" /></>,
  replay: <><path fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" d="M5.2 13.5A7 7 0 1 0 7 7.3" /><path d="M3.2 3.6l.6 6.4 6.3-1.2z" /></>,
  flip: <><path fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" d="M4.6 10.5a7.6 7.6 0 0 1 13.2-4.2M19.4 13.5a7.6 7.6 0 0 1-13.2 4.2" /><path d="M20.4 2.6l-.4 6.2-6-1.6zM3.6 21.4l.4-6.2 6 1.6z" /></>,
  book: <><path d="M2.5 5.2c3.4-.9 6.3-.4 8.4 1.3v13.7c-2.1-1.6-5-2-8.4-1.2z" /><path d="M21.5 5.2c-3.4-.9-6.3-.4-8.4 1.3v13.7c2.1-1.6 5-2 8.4-1.2z" /></>,
  crown: <><path d="M3 7.6l4.6 4L12 4.4l4.4 7.2 4.6-4-1.9 10.8H4.9z" /><rect x="4.9" y="19.2" width="14.2" height="2.6" rx="1.3" /></>,
  question: <><path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M8.6 8.4a3.6 3.6 0 1 1 5.2 3.2c-1.1.6-1.8 1.4-1.8 2.6v.8" /><circle cx="12" cy="19.3" r="1.9" /></>,
  cross: <path fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />,
  plus: <path fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" d="M12 4.5v15M4.5 12h15" />,
  check: <path fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.5l5 5 10-11" />,
  shuffle: <><path fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" d="M3 7h3.5c4.5 0 6.5 10 11 10H19M3 17h3.5c1.6 0 2.8-1.3 3.8-2.9M13.7 9.9C14.7 8.3 16 7 17.5 7H19" /><path d="M18 3.6l4 3.4-4 3.4zM18 13.6l4 3.4-4 3.4z" /></>,
  spark: <path d="M12 1.5l2.2 6.3 6.3-2.3-3.6 5.6 5.6 3.4-6.6.8.4 6.7-4.3-5.1-4.3 5.1.4-6.7-6.6-.8 5.6-3.4L3.5 5.5l6.3 2.3z" />,
  hand: <path d="M9.2 3.5c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6v6.2l5.6 1.2c1.5.3 2.4 1.7 2.1 3.2l-1.2 5.6c-.3 1.3-1.4 2.3-2.8 2.3h-5.4c-1 0-1.9-.5-2.4-1.4l-3.6-5.9c-.5-.8-.2-1.8.6-2.2.7-.4 1.6-.2 2.1.4l1.8 2.3z" />,
  tag: <><path fillRule="evenodd" d="M3 4.4C3 3.6 3.6 3 4.4 3h6.3c.5 0 .9.2 1.2.5l8.6 8.6c.6.6.6 1.5 0 2.1l-6.4 6.4c-.6.6-1.5.6-2.1 0L3.5 12c-.3-.3-.5-.7-.5-1.2zm4.5 4.8a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z" /></>,
  enter: <path fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" d="M19.5 5v6.5c0 1.4-1.1 2.5-2.5 2.5H5.5m4.5-4.5L5.5 14l4.5 4.5" />,
  backspace: <><path d="M8.3 5h11.2c1.4 0 2.5 1.1 2.5 2.5v9c0 1.4-1.1 2.5-2.5 2.5H8.3c-.7 0-1.4-.3-1.9-.9L2.4 13.3c-.7-.8-.7-1.9 0-2.7l4-4.7C6.9 5.3 7.6 5 8.3 5z" /><path fill="none" stroke="var(--rf-panel2, #2f266e)" strokeWidth="2.4" strokeLinecap="round" d="M11.5 9.2l5.6 5.6M17.1 9.2l-5.6 5.6" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M3 10h18" stroke="currentColor" strokeWidth="2.6" /><rect x="7" y="2.5" width="2.6" height="5" rx="1.3" /><rect x="14.4" y="2.5" width="2.6" height="5" rx="1.3" /><rect x="7" y="13" width="4" height="4" rx="1" /></>,
  timer: <><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" strokeWidth="2.6" /><rect x="9.5" y="1.8" width="5" height="2.8" rx="1.4" /><path d="M12 13.5V9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><path d="M18.4 5.6l1.6-1.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></>,
  users: <><circle cx="9" cy="8" r="3.8" /><path d="M2 20c0-3.9 3.1-6.6 7-6.6s7 2.7 7 6.6z" /><circle cx="17" cy="7.5" r="3" opacity=".6" /><path opacity=".6" d="M17.6 12.4c2.6.3 4.4 2.6 4.4 5.6h-4.6c-.2-2.2-1-4.1-2.5-5.3.8-.2 1.7-.3 2.7-.3z" /></>,
  userPlus: <><circle cx="9" cy="8" r="3.8" /><path d="M2 20c0-3.9 3.1-6.6 7-6.6s7 2.7 7 6.6z" /><path d="M19 7v7M15.5 10.5h7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></>,
  swords: <><path d="M4 3.5l9.5 9.5-2.2 2.2L1.8 5.7 2 3.6z" /><path d="M20 3.5l-9.5 9.5 2.2 2.2 9.5-9.5-.2-2.1z" /><path d="M5.2 14.6l4.2 4.2-1.8 1.8-1.6-1.6-2.2 2.2-1.2-1.2 2.2-2.2-1.4-1.4zM18.8 14.6l-4.2 4.2 1.8 1.8 1.6-1.6 2.2 2.2 1.2-1.2-2.2-2.2 1.4-1.4z" /></>,
  eye: <><path d="M12 5c5.2 0 8.8 4 10 7-1.2 3-4.8 7-10 7S3.2 15 2 12c1.2-3 4.8-7 10-7z" /><circle cx="12" cy="12" r="3.6" fill="var(--rf-bg, #17123a)" /><circle cx="13.2" cy="10.8" r="1.2" /></>,
  eyeOff: <><path opacity=".5" d="M12 5c5.2 0 8.8 4 10 7-1.2 3-4.8 7-10 7S3.2 15 2 12c1.2-3 4.8-7 10-7z" /><path d="M3.5 3.5l17 17" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></>,
  path: <><ellipse cx="7.5" cy="16.5" rx="3" ry="4.2" transform="rotate(-12 7.5 16.5)" /><ellipse cx="16" cy="8" rx="3" ry="4.2" transform="rotate(12 16 8)" /><circle cx="5.5" cy="10.5" r="1.3" /><circle cx="18.5" cy="14" r="1.3" /></>,
  trophy: <><path d="M7 3h10v6a5 5 0 0 1-10 0z" /><path d="M7 5H3.5c0 3.4 1.8 5.4 4.2 5.8M17 5h3.5c0 3.4-1.8 5.4-4.2 5.8" fill="none" stroke="currentColor" strokeWidth="2.2" /><rect x="10.6" y="13" width="2.8" height="4" /><rect x="7" y="17" width="10" height="3.6" rx="1.4" /></>,
  share: <><path d="M12 2.5l5 5h-3.4v7h-3.2v-7H7z" /><path d="M5 12v7.5c0 .8.7 1.5 1.5 1.5h11c.8 0 1.5-.7 1.5-1.5V12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></>,
  gear: <path fillRule="evenodd" d="M10.3 2h3.4l.5 2.6c.7.2 1.4.5 2 .9l2.2-1.5 2.4 2.4-1.5 2.2c.4.6.7 1.3.9 2l2.6.5v3.4l-2.6.5c-.2.7-.5 1.4-.9 2l1.5 2.2-2.4 2.4-2.2-1.5c-.6.4-1.3.7-2 .9l-.5 2.6h-3.4l-.5-2.6c-.7-.2-1.4-.5-2-.9l-2.2 1.5-2.4-2.4 1.5-2.2c-.4-.6-.7-1.3-.9-2L2 13.7v-3.4l2.6-.5c.2-.7.5-1.4.9-2L4 5.6 6.4 3.2l2.2 1.5c.6-.4 1.3-.7 2-.9zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" />,
  link: <path fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" d="M10.5 13.5a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.2 1.2M13.5 10.5a4 4 0 0 0-5.7 0l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.2-1.2" />,
  globe: <><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M2.8 12h18.4M12 2.8c2.6 2.6 3.8 5.7 3.8 9.2S14.6 18.6 12 21.2C9.4 18.6 8.2 15.5 8.2 12S9.4 5.4 12 2.8z" fill="none" stroke="currentColor" strokeWidth="2" /></>,
  medal: <><path d="M7 2h4l2 5H9zM17 2h-4l-2 5h4z" opacity=".7" /><circle cx="12" cy="14.5" r="7" /><path fill="var(--rf-bg, #17123a)" d="M12 10.5l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" /></>,
  snow: <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.4 3.6L12 6l2.6-2.4M9.4 20.4L12 18l2.6 2.4M3.4 11l3.4-.9-.9-3.4M20.6 13l-3.4.9.9 3.4M20.6 11l-3.4-.9.9-3.4M3.4 13l3.4.9-.9 3.4" />,
  clock: <><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" strokeWidth="2.6" /><path fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" d="M12 7v5.3l3.4 2.2" /></>,
}

export default function Icon({ name, size = '1em', className, style, title }: { name: IconName; size?: number | string; className?: string; style?: CSSProperties; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={className} style={{ display: 'inline-block', verticalAlign: '-0.14em', flex: 'none', ...style }}
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      {ICONS[name]}
    </svg>
  )
}

/** The piece icon for a SAN letter (P or '' = pawn) */
export const pieceIcon = (letter: string): IconName =>
  (({ K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight' } as Record<string, IconName>)[letter] ?? 'pawn')
