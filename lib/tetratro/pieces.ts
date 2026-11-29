/**
 * Tetratro pieces: the seven tetrominoes, the pentominoes some comrades smuggle in, garbage and the Dynamite bomb.
 * Shapes are matrices of 0/1; rotation is a plain matrix turn with a small kick table in the engine.
 */
export type Shape = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L' | 'I5' | 'P' | 'U' | 'W' | 'G' | 'BOMB'
export type Matrix = number[][]

export const BASE: Shape[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L']
export const PENTAS: Shape[] = ['I5', 'P', 'U', 'W']

interface ShapeDef { rows: string[]; color: string; penta?: boolean; name: string }

export const SHAPES: Record<Shape, ShapeDef> = {
  I: { rows: ['....', 'XXXX', '....', '....'], color: '#4cc3d9', name: 'I' },
  O: { rows: ['XX', 'XX'], color: '#f2c14e', name: 'O' },
  T: { rows: ['.X.', 'XXX', '...'], color: '#a06bd8', name: 'T' },
  S: { rows: ['.XX', 'XX.', '...'], color: '#5bbf6a', name: 'S' },
  Z: { rows: ['XX.', '.XX', '...'], color: '#e2433a', name: 'Z' },
  J: { rows: ['X..', 'XXX', '...'], color: '#3d6fd9', name: 'J' },
  L: { rows: ['..X', 'XXX', '...'], color: '#f08a3c', name: 'L' },
  I5: { rows: ['.....', '.....', 'XXXXX', '.....', '.....'], color: '#c9c1b0', penta: true, name: 'long I' },
  P: { rows: ['XX.', 'XX.', 'X..'], color: '#d96ba0', penta: true, name: 'P' },
  U: { rows: ['X.X', 'XXX', '...'], color: '#8fb8a8', penta: true, name: 'U' },
  W: { rows: ['X..', 'XX.', '.XX'], color: '#b88a5a', penta: true, name: 'W' },
  G: { rows: ['X'], color: '#565a74', name: 'garbage' },
  BOMB: { rows: ['X'], color: '#2a2a33', name: 'bomb' },
}

export const PAINTS = { ochre: '#d9a63a', blue: '#2f6bd6', red: '#d8332b', black: '#34343f' } as const
export type Paint = keyof typeof PAINTS

export const MIRROR: Partial<Record<Shape, Shape>> = { L: 'J', J: 'L', S: 'Z', Z: 'S' }

export const toMatrix = (s: Shape): Matrix => SHAPES[s].rows.map(r => [...r].map(c => (c === 'X' ? 1 : 0)))
export const rotateCW = (m: Matrix): Matrix => m[0].map((_, i) => m.map(r => r[i]).reverse())
export const rotate = (m: Matrix, dir: 1 | -1): Matrix => (dir > 0 ? rotateCW(m) : rotateCW(rotateCW(rotateCW(m))))
export const isPenta = (s: Shape) => !!SHAPES[s].penta

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, v + amt))
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`
}
