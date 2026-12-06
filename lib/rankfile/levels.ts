/**
 * Rank & File: the course. Four units, fifteen levels, each a lesson of LESSON_LENGTH prompts.
 * A level unlocks when the one before it has at least one star. Every level opens with a short lesson card
 * (`tip`) the first time, and the card can be read again from the level's bubble.
 */

export type Pov = 'w' | 'b' | 'mix'
export type MoveSet = 'quiet' | 'pawns' | 'captures' | 'special' | 'disambig' | 'check' | 'openings' | 'traps'

export type Spec =
  | { kind: 'name-square'; pov: Pov }
  | { kind: 'find-square'; pov: Pov }
  | { kind: 'name-move'; set: MoveSet; pov: Pov }
  | { kind: 'name-piece'; pov: Pov }
  | { kind: 'find-piece'; pov: Pov }

export interface Tip {
  title: string
  body: string[]
  /** little worked examples: [what you see, what you type] */
  examples?: [string, string][]
}

export interface LevelDef {
  id: string
  n: number
  unit: number
  title: string
  /** an IconName from components/rankfile/Icons.tsx */
  icon: string
  /** one line under the title on the path */
  goal: string
  mix: Spec[]
  /** a lesson of this level must be answered faster than this (avg, ms) for three stars */
  fast: number
  tip: Tip
}

export interface UnitDef {
  n: number
  title: string
  blurb: string
  color: string
  shade: string
}

export const LESSON_LENGTH = 10
export const LIVES = 3
export const SECONDS = 10

export const UNITS: UnitDef[] = [
  { n: 1, title: 'The board', blurb: 'Sixty-four squares, sixty-four names.', color: '#ff4d8d', shade: '#c4245f' },
  { n: 2, title: 'Meet the pieces', blurb: 'Six pieces, five letters, and a pawn with none.', color: '#b57bff', shade: '#7d45d6' },
  { n: 3, title: 'Pieces on the move', blurb: 'A letter for the piece, a square for where it lands.', color: '#33b7f5', shade: '#1683b8' },
  { n: 4, title: 'The fine print', blurb: 'Castling, promotion, ambiguity and checks.', color: '#ffb020', shade: '#c47f00' },
  { n: 5, title: 'Real chess', blurb: 'Famous openings and traps, move by move.', color: '#8fd14f', shade: '#5c9a22' },
]

const MOVES_ALL: Spec[] = [
  { kind: 'name-move', set: 'quiet', pov: 'mix' },
  { kind: 'name-move', set: 'pawns', pov: 'mix' },
  { kind: 'name-move', set: 'captures', pov: 'mix' },
  { kind: 'name-move', set: 'special', pov: 'mix' },
  { kind: 'name-move', set: 'disambig', pov: 'mix' },
  { kind: 'name-move', set: 'check', pov: 'mix' },
]

export const LEVELS: LevelDef[] = [
  {
    id: 'white', n: 1, unit: 1, title: 'White’s view', icon: 'king', goal: 'Name the glowing square', fast: 3500,
    mix: [{ kind: 'name-square', pov: 'w' }],
    tip: {
      title: 'Every square has a name',
      body: [
        'Columns are files, lettered a to h from your left to your right. Rows are ranks, numbered 1 to 8 starting from your side.',
        'A square is its file, then its rank: a1 is the dark corner on your left, h1 the light one on your right ("light on the right"). The kings start on e1 and e8.',
        'A square lights up: type its name before the clock runs out. Two keys is all it takes, no Enter needed.',
      ],
      examples: [['bottom-left corner', 'a1'], ['white king’s square', 'e1'], ['centre, your side', 'd4 e4']],
    },
  },
  {
    id: 'black', n: 2, unit: 1, title: 'Black’s view', icon: 'kingDark', goal: 'Same names, board turned round', fast: 4000,
    mix: [{ kind: 'name-square', pov: 'b' }],
    tip: {
      title: 'Sitting on the other side',
      body: [
        'The squares keep their names when you play Black; you just see them from the other end. Rank 8 is now nearest to you, and the h-file is on your left.',
        'Your bottom-left corner is h8, bottom-right is a8. a1 is far away, on the top right.',
        'A good anchor: the queens start on their own colour, d1 and d8, and the kings stay on the e-file.',
      ],
      examples: [['bottom-left corner', 'h8'], ['black king’s square', 'e8'], ['far top-right corner', 'a1']],
    },
  },
  {
    id: 'flip', n: 3, unit: 1, title: 'Flip side', icon: 'flip', goal: 'The board turns between prompts', fast: 4000,
    mix: [{ kind: 'name-square', pov: 'mix' }],
    tip: {
      title: 'Keep track of the turn',
      body: [
        'Now the board may spin round between prompts. Glance at the badge (or the coloured edge of the board nearest you) to know which side you are on.',
        'Trick: find a1 first. It is always a dark square, in White’s bottom-left and Black’s top-right.',
      ],
    },
  },
  {
    id: 'point', n: 4, unit: 1, title: 'Point to it', icon: 'target', goal: 'Tap the named square', fast: 3500,
    mix: [{ kind: 'find-square', pov: 'mix' }],
    tip: {
      title: 'Now the other way round',
      body: [
        'You get a name, you find the square. Tap or click it on the board.',
        'This is the skill you need when reading a book or a game score: "Nf3" only helps if your eyes go to f3 at once.',
      ],
    },
  },
  {
    id: 'speed', n: 5, unit: 1, title: 'Square sprint', icon: 'bolt', goal: 'Both directions, both sides', fast: 3000,
    mix: [{ kind: 'name-square', pov: 'mix' }, { kind: 'find-square', pov: 'mix' }],
    tip: {
      title: 'Speed round',
      body: [
        'Names and taps, mixed, from both sides of the board. For three stars, average under three seconds with no mistakes.',
        'If a square keeps tripping you up, it will show up red in your stats, and Practice will send it back to you.',
      ],
    },
  },
  {
    id: 'meet', n: 6, unit: 2, title: 'Name the piece', icon: 'tag', goal: 'A piece glows: type its letter', fast: 2500,
    mix: [{ kind: 'name-piece', pov: 'w' }],
    tip: {
      title: 'One letter per piece',
      body: [
        'In notation every piece has a capital letter: K king, Q queen, R rook, B bishop, N knight. The knight is N because K was already taken by the king.',
        'Pawns get no letter in a move, but when you talk about one it is a P. Here, type P for a pawn.',
        'A piece lights up: press its letter. One key, no Enter.',
      ],
      examples: [['the tallest, with a cross', 'K'], ['the crown of points', 'Q'], ['the castle tower', 'R'], ['the pointed hat with a slit', 'B'], ['the horse', 'N'], ['the small round one', 'P']],
    },
  },
  {
    id: 'spot', n: 7, unit: 2, title: 'Find the piece', icon: 'hand', goal: 'Tap the piece you’re asked for', fast: 3000,
    mix: [{ kind: 'find-piece', pov: 'mix' }],
    tip: {
      title: 'Which one is the knight?',
      body: [
        'Now you get the piece and its colour, and you tap it. The board may be turned round, so check whose side you are on.',
        'If there are two of them, the prompt adds the square, the way notation would: Nf3 is the knight on f3, Rh8 the rook on h8.',
      ],
      examples: [['White’s queen', 'Q'], ['Black’s knight on c6', 'Nc6'], ['White’s pawn on e4', 'e4']],
    },
  },
  {
    id: 'army', n: 8, unit: 2, title: 'Full armies', icon: 'queen', goal: 'Name and find, from both sides', fast: 2800,
    mix: [{ kind: 'name-piece', pov: 'mix' }, { kind: 'find-piece', pov: 'mix' }],
    tip: {
      title: 'Both directions',
      body: [
        'Name the glowing piece, or find the one asked for, with the board seen from White’s or Black’s side.',
        'This is the vocabulary the rest of the course is written in.',
      ],
    },
  },
  {
    id: 'pieces', n: 9, unit: 3, title: 'Piece letters', icon: 'knight', goal: 'Letter + square: Nf3', fast: 5000,
    mix: [{ kind: 'name-move', set: 'quiet', pov: 'w' }],
    tip: {
      title: 'Writing a move',
      body: [
        'A move is written as the piece’s letter, then the square it lands on. Where it came from is left out.',
        'K king, Q queen, R rook, B bishop, N knight (K was taken). Always capital letters.',
        'Watch the piece move, then type the move and press Enter.',
      ],
      examples: [['knight to f3', 'Nf3'], ['bishop to b5', 'Bb5'], ['king to e2', 'Ke2']],
    },
  },
  {
    id: 'pawns', n: 10, unit: 3, title: 'Pawn pushes', icon: 'pawn', goal: 'Pawns have no letter', fast: 4500,
    mix: [{ kind: 'name-move', set: 'pawns', pov: 'mix' }, { kind: 'name-move', set: 'quiet', pov: 'b' }],
    tip: {
      title: 'Just the square',
      body: [
        'Pawns get no letter: a pawn moving to e4 is simply e4.',
        'Black’s moves are written exactly the same way, with capital piece letters. In a game score they follow White’s: 1.e4 e5 2.Nf3 Nc6.',
      ],
      examples: [['pawn to e4', 'e4'], ['black pawn to d5', 'd5'], ['black knight to c6', 'Nc6']],
    },
  },
  {
    id: 'captures', n: 11, unit: 3, title: 'Captures', icon: 'cross', goal: 'An x for every take', fast: 5000,
    mix: [{ kind: 'name-move', set: 'captures', pov: 'mix' }],
    tip: {
      title: 'x marks the capture',
      body: [
        'When a piece takes, put an x between its letter and the square: Bxe5 means a bishop captures on e5.',
        'A pawn that captures is named by the file it came from: exd5 is the e-pawn taking on d5.',
      ],
      examples: [['bishop takes on e5', 'Bxe5'], ['e-pawn takes on d5', 'exd5'], ['queen takes on h7', 'Qxh7']],
    },
  },
  {
    id: 'both', n: 12, unit: 3, title: 'Both armies', icon: 'shuffle', goal: 'Every kind of move, either side', fast: 5000,
    mix: [
      { kind: 'name-move', set: 'quiet', pov: 'mix' },
      { kind: 'name-move', set: 'pawns', pov: 'mix' },
      { kind: 'name-move', set: 'captures', pov: 'mix' },
    ],
    tip: {
      title: 'Mixing it up',
      body: [
        'Quiet moves, pawn moves and captures, by White and by Black, seen from either side.',
        'Don’t name the colour: Nf3 is a knight to f3 whoever owns it.',
      ],
    },
  },
  {
    id: 'special', n: 13, unit: 4, title: 'Special moves', icon: 'rook', goal: 'O-O, e8=Q and en passant', fast: 5500,
    mix: [{ kind: 'name-move', set: 'special', pov: 'mix' }],
    tip: {
      title: 'Moves with their own spelling',
      body: [
        'Castling short (king side) is O-O, castling long (queen side) is O-O-O. Those are capital O’s, but zeros are accepted too.',
        'A pawn reaching the last rank promotes: write the square, an equals sign and the new piece: e8=Q, or exf8=N when it captures on the way.',
        'En passant is written like any pawn capture, with the square the pawn lands on: exd6.',
      ],
      examples: [['castle king side', 'O-O'], ['castle queen side', 'O-O-O'], ['pawn promotes on e8', 'e8=Q'], ['en passant', 'exd6']],
    },
  },
  {
    id: 'which', n: 14, unit: 4, title: 'Which one?', icon: 'question', goal: 'Two knights, one square', fast: 6000,
    mix: [{ kind: 'name-move', set: 'disambig', pov: 'mix' }],
    tip: {
      title: 'When two pieces could go there',
      body: [
        'If two pieces of the same kind could reach the square, add the file of the one that moved: Nbd2 (the knight from the b-file).',
        'If they share a file, use the rank instead: R1e2 (the rook from the first rank). In the rare case neither is enough, write both: Qh4e1.',
        'Pawn captures already name their file, so they never need this.',
      ],
      examples: [['knight from b1 to d2, other on f3', 'Nbd2'], ['rook from e1 to e2, other on e8', 'R1e2']],
    },
  },
  {
    id: 'check', n: 15, unit: 4, title: 'Check and mate', icon: 'plus', goal: 'Here + and # count', fast: 5500,
    mix: [{ kind: 'name-move', set: 'check', pov: 'mix' }],
    tip: {
      title: 'Plus for check, hash for mate',
      body: [
        'A move that gives check ends with +: Bb5+. A move that gives checkmate ends with #: Qh4#.',
        'Elsewhere in the game a missing + is forgiven. Here it is the whole point: every move gives check, and you must write it.',
      ],
      examples: [['bishop to b5, check', 'Bb5+'], ['queen to h4, mate', 'Qh4#'], ['rook takes e8, mate', 'Rxe8#']],
    },
  },
  {
    id: 'openings', n: 16, unit: 5, title: 'Openings', icon: 'book', goal: 'Play famous lines move by move', fast: 5000,
    mix: [{ kind: 'name-move', set: 'openings', pov: 'mix' }],
    tip: {
      title: 'Reading a real game',
      body: [
        'Each prompt is the next move of a well-known opening: the Italian, the Sicilian, the Queen’s Gambit and others. White and Black take turns, as in a game.',
        'Game scores number each pair of moves: 1.e4 e5 2.Nf3 Nc6 3.Bb5. You type only the move itself.',
      ],
    },
  },
  {
    id: 'traps', n: 17, unit: 5, title: 'Famous traps', icon: 'spark', goal: 'Short games with a sting', fast: 5000,
    mix: [{ kind: 'name-move', set: 'traps', pov: 'mix' }],
    tip: {
      title: 'Games that end early',
      body: [
        'Fool’s mate, Scholar’s mate, Légal’s mate, the Blackburne Shilling and more, from the first move to the last.',
        'They are full of checks and captures, so they’re good practice for everything so far. You may leave out + and # here.',
      ],
    },
  },
  {
    id: 'master', n: 18, unit: 5, title: 'Grandmaster', icon: 'crown', goal: 'Everything, anywhere', fast: 4500,
    mix: [{ kind: 'name-square', pov: 'mix' }, { kind: 'find-square', pov: 'mix' }, { kind: 'name-piece', pov: 'mix' }, { kind: 'find-piece', pov: 'mix' }, ...MOVES_ALL],
    tip: {
      title: 'The final exam',
      body: [
        'Squares, taps and every kind of move, from both sides. Three stars here and you read notation like a native.',
      ],
    },
  },
]

/** Daily practice: a mix of what you have unlocked, leaning on your weakest squares */
export const PRACTICE_ID = 'practice'

export const levelById = (id: string) => LEVELS.find(l => l.id === id)

/** Open when the level before has a star, or when this one was already played (levels can be added in between) */
export function unlocked(levelN: number, starsOf: (id: string) => number): boolean {
  if (levelN <= 1) return true
  const self = LEVELS.find(l => l.n === levelN)
  if (self && starsOf(self.id) > 0) return true
  const prev = LEVELS.find(l => l.n === levelN - 1)
  return !!prev && starsOf(prev.id) > 0
}
