import type { Paint, Shape } from './pieces'

export type ClearId =
  | 'single' | 'double' | 'triple' | 'tetris' | 'pentris'
  | 'tspin1' | 'tspin2' | 'tspin3' | 'mono' | 'rainbow' | 'monotetris'

/** Per-shape upgrade, attached by Posters (Balatro's enhancements) */
export type Upgrade = 'reinforced' | 'zealous' | 'lucky' | 'glass' | 'steel' | 'gold' | 'lead' | 'wild'

export interface Cell {
  s: Shape
  up?: Upgrade
  paint?: Paint
  /** Grey: the Monolith inspector strips all colour */
  grey?: boolean
  /** The Censor hides one shape after it locks */
  hidden?: boolean
}
export type Board = (Cell | null)[][]

export type ToolId = 'dynamite' | 'sickle' | 'crane' | 'hammer' | 'wrecking' | 'timecard' | 'ration' | 'redflag'

/** Everything a round needs to know, rebuilt from the run (brigade, vouchers, inspector) before each quota */
export interface Rules {
  cols: number
  rows: number
  gravity: number
  /** gravity multiplier for the last LATE_SEC seconds of a shift (Overtime Rush) */
  gravityMulLate: number
  gravityMul: number
  lockDelay: number
  infiniteSpin: boolean
  preview: number
  previewHidden: boolean
  previewLie: number
  ghost: boolean
  hold: boolean
  softDrop: boolean
  inputDelay: number
  swapLR: number
  committeeEvery: number
  hangoverEvery: number
  tspin: boolean
  weights: Partial<Record<Shape, number>>
  /** shift length in seconds: the whistle ends it */
  shift: number
  burns: number
  startGarbage: number
  risingEvery: number
  blackout: boolean
  mirror: boolean
  censorShape: Shape | null
  bureaucratEvery: number
  monolith: boolean
  garbageZero: boolean
  collector: boolean
  taxSmall: boolean
  egal: boolean
  target: number
  upgrades: Partial<Record<Shape, Upgrade>>
  paints: Partial<Record<Shape, Paint>>
}

export interface ScoreStep { label: string; value: string; uid?: string }

/** Passed through the brigade, left to right, for every clear */
export interface ScoreCtx {
  clear: ClearId
  lines: number
  chips: number
  mult: number
  steps: ScoreStep[]
  cleared: Cell[]
  board: Board
  chain: number
  pentaHit: boolean
  gravity: number
  /** seconds left before the whistle */
  secLeft: number
  money: number
  banes: number
  hardDropRows: number
}
