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
  /** extra gravity levels gained over a shift, in evenly spaced steps */
  ramp: number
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
  /** chance a rotation simply fails (the Clumsy bane) */
  rotFail: number
  /** hard drop disabled */
  noHard: boolean
  /** every Tetris also blasts the top two rows of the stack (the Demolition Expert) */
  demolish: boolean
  /** Back-to-back multiplier (1.5 normally) */
  b2b: number
  target: number
  upgrades: Partial<Record<Shape, Upgrade>>
  paints: Partial<Record<Shape, Paint>>
}

/**
 * One line of a clear's score, in order. base = the clear type's Bricks × Zeal; chips = +Bricks; add = +Zeal;
 * mul = ×Zeal; note = something happened that changed nothing (a comrade on strike).
 * gain = how much Production this step added (filled in after scoring, used by the shift ledger).
 */
export interface ScoreStep {
  label: string
  kind: 'base' | 'chips' | 'add' | 'mul' | 'note'
  amount: number
  base?: [number, number]
  uid?: string
  bane?: boolean
  /** ledger group when there is no uid: 'clear', 'combo', 'upgrades', 'bonus' */
  group?: string
  gain?: number
  /** chips and mult after this step */
  chips?: number
  mult?: number
}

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
  /** ms since the shift started (clock time), and since the previous clear */
  elapsed: number
  sinceLast: number
  /** the piece that completed the clear, and whether it came out of Hold */
  shape: string
  fromHold: boolean
  burnsUsed: number
  /** rows of stack left after the clear, and empty rows above it */
  stackRows: number
  emptyAbove: number
  posters: number
  quotasMet: number
  /** distinct colours among the cleared cells (garbage excluded) */
  colours: number
  garbageCleared: number
  brigadeSize: number
  clearsThisShift: number
  typesThisShift: number
  /** total Pace of the brigade */
  pace: number
  /** multiplier on comrades' +Zeal (the Strongman) */
  addBoost: number
  /** per-shift scratch memory for a comrade */
  mem: (uid: string) => Record<string, number>
  money: number
  banes: number
  hardDropRows: number
}
