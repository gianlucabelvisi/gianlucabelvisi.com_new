/** The sceneries a player can pick in Settings (drawn by components/rankfile/Backdrop.tsx). Paper hills by default. */
export type BackdropId = 'paper' | 'neon' | 'stars' | 'toys' | 'cafe'
export const BACKDROPS: { id: BackdropId; name: string }[] = [
  { id: 'paper', name: 'Paper hills' },
  { id: 'neon', name: 'Neon horizon' },
  { id: 'stars', name: 'Night sky' },
  { id: 'toys', name: 'Giant toys' },
  { id: 'cafe', name: 'Café table' },
]
export const isBackdrop = (v: unknown): v is BackdropId => BACKDROPS.some(b => b.id === v)
