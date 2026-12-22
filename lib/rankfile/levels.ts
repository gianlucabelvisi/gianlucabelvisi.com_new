/**
 * Rank & File: the course. Seven units, thirty-eight levels, with longer unit finales.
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
  /** you get the move in notation and make it on the board: tap the piece, then where it goes */
  | { kind: 'play-move'; set: 'quiet' | 'pawns' | 'captures' | 'special' | 'openings'; pov: Pov }
  /** pieces show for a moment, then vanish: tap where the named one stood */
  | { kind: 'flash'; pov: Pov; ms: number }
  /** a lone piece and a list of its moves, not shown: tap where it ends up */
  | { kind: 'follow'; pov: Pov; steps: number }
  /** the start position and a few moves of an opening, not shown: tap where the last piece came from */
  | { kind: 'mind-eye'; pov: Pov }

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
  { n: 1, title: 'The board', blurb: 'Sixty-four squares, sixty-four names.', color: '#53a698', shade: '#285e52' },
  { n: 2, title: 'Meet the pieces', blurb: 'Six pieces, five letters, and a pawn with none.', color: '#ce8660', shade: '#934529' },
  { n: 3, title: 'Pieces on the move', blurb: 'A letter for the piece, a square for where it lands.', color: '#9bbba4', shade: '#538263' },
  { n: 4, title: 'Play it', blurb: 'Read the move, then make it with your own hands.', color: '#e5ab82', shade: '#a06242' },
  { n: 5, title: 'The fine print', blurb: 'Castling, promotion, ambiguity and checks.', color: '#edc371', shade: '#bc8133' },
  { n: 6, title: 'Real chess', blurb: 'Famous openings and traps, move by move.', color: '#db9190', shade: '#a85356' },
  { n: 7, title: 'Blindfold', blurb: 'The board in your head: the last step to fluency.', color: '#a1b4d2', shade: '#596e92' },
]

const MOVES_ALL: Spec[] = [
  { kind: 'name-move', set: 'quiet', pov: 'mix' },
  { kind: 'name-move', set: 'pawns', pov: 'mix' },
  { kind: 'name-move', set: 'captures', pov: 'mix' },
  { kind: 'name-move', set: 'special', pov: 'mix' },
  { kind: 'name-move', set: 'disambig', pov: 'mix' },
  { kind: 'name-move', set: 'check', pov: 'mix' },
]

const ALL_LEVELS: LevelDef[] = [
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
        'Check which side is facing you. Type the name of the glowing square, or tap the square you’re given. The file letter always comes first, even from Black’s side.',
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
    id: 'special', n: 16, unit: 5, title: 'Special moves', icon: 'rook', goal: 'O-O, e8=Q and en passant', fast: 5500,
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
    id: 'which', n: 17, unit: 5, title: 'Which one?', icon: 'question', goal: 'Two knights, one square', fast: 6000,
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
    id: 'check', n: 18, unit: 5, title: 'Check and mate', icon: 'plus', goal: 'Here + and # count', fast: 5500,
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
    id: 'openings', n: 19, unit: 6, title: 'Openings', icon: 'book', goal: 'Play famous lines move by move', fast: 5000,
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
    id: 'traps', n: 21, unit: 6, title: 'Famous traps', icon: 'spark', goal: 'Short games with a sting', fast: 5000,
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
    id: 'master', n: 25, unit: 7, title: 'Grandmaster', icon: 'crown', goal: 'Everything, anywhere', fast: 4500,
    mix: [
      { kind: 'name-square', pov: 'mix' }, { kind: 'find-square', pov: 'mix' }, { kind: 'name-piece', pov: 'mix' }, { kind: 'find-piece', pov: 'mix' }, ...MOVES_ALL,
      { kind: 'play-move', set: 'captures', pov: 'mix' }, { kind: 'flash', pov: 'mix', ms: 2500 }, { kind: 'follow', pov: 'mix', steps: 3 },
    ],
    tip: {
      title: 'The final exam',
      body: [
        'Squares, pieces, every kind of move, moves to play and boards to remember, from both sides. Three stars here and you read notation like a native.',
      ],
    },
  },
  {
    id: 'play', n: 13, unit: 4, title: 'Make the move', icon: 'hand', goal: 'Read Nf3, play Nf3', fast: 4000,
    mix: [{ kind: 'play-move', set: 'quiet', pov: 'w' }, { kind: 'play-move', set: 'captures', pov: 'w' }, { kind: 'play-move', set: 'pawns', pov: 'w' }],
    tip: {
      title: 'Now you move the pieces',
      body: [
        'You get a move in notation. Make it on the board: tap the piece that moves, then the square it goes to.',
        'Tapped the wrong piece? Tap another of yours to change your mind. The second tap on a square that isn’t yours is your answer.',
        'This is how you replay a game from a book: read, find, move.',
      ],
      examples: [['Nf3', 'knight → f3'], ['exd5', 'e-pawn takes on d5'], ['Qh5', 'queen → h5']],
    },
  },
  {
    id: 'play-both', n: 14, unit: 4, title: 'Both sides', icon: 'flip', goal: 'Move for White and for Black', fast: 4500,
    mix: [{ kind: 'play-move', set: 'quiet', pov: 'mix' }, { kind: 'play-move', set: 'captures', pov: 'mix' }, { kind: 'play-move', set: 'pawns', pov: 'mix' }],
    tip: {
      title: 'Sitting on either side',
      body: [
        'Same as before, but now you also play Black, with the board turned round. Check the strip on the near edge of the board to see which side is yours.',
        'A move tells you the piece and the square, never the colour: the side to move is always the one you play here.',
      ],
    },
  },
  {
    id: 'play-special', n: 15, unit: 4, title: 'Castle and promote', icon: 'rook', goal: 'O-O, e8=Q, exd6 by hand', fast: 5000,
    mix: [{ kind: 'play-move', set: 'special', pov: 'mix' }],
    tip: {
      title: 'Special moves, by hand',
      body: [
        'To castle, move the king two squares towards the rook: the rook jumps over by itself. O-O goes to g1 (or g8), O-O-O to c1 (or c8).',
        'To promote, move the pawn onto the last rank. En passant: the pawn moves diagonally to the empty square behind the pawn it takes.',
      ],
      examples: [['O-O (White)', 'king e1 → g1'], ['O-O-O (Black)', 'king e8 → c8'], ['e8=Q', 'pawn e7 → e8']],
    },
  },
  {
    id: 'play-openings', n: 20, unit: 6, title: 'Play the opening', icon: 'knight', goal: 'Both sides of a famous line', fast: 4500,
    mix: [{ kind: 'play-move', set: 'openings', pov: 'mix' }],
    tip: {
      title: 'Replay the book',
      body: [
        'A famous opening, read out one move at a time. Play every move yourself, for both White and Black.',
        'This is exactly what you do when you follow a game in a chess book or an article.',
      ],
    },
  },
  {
    id: 'flash', n: 22, unit: 7, title: 'Flash', icon: 'eye', goal: 'Remember where it stood', fast: 4000,
    mix: [{ kind: 'flash', pov: 'mix', ms: 3000 }],
    tip: {
      title: 'Three seconds to look',
      body: [
        'The pieces stand on the board for three seconds, then vanish. Tap where the piece you’re asked about was.',
        'Tip: don’t memorise pictures, memorise names. "Knight on f3" sticks better than a shape on a square.',
      ],
    },
  },
  {
    id: 'follow', n: 23, unit: 7, title: 'Follow the piece', icon: 'path', goal: 'Nf3, Ng5, Ne6: where is it?', fast: 6000,
    mix: [{ kind: 'follow', pov: 'mix', steps: 3 }],
    tip: {
      title: 'Moves you don’t see',
      body: [
        'A lone piece stands on its square. You get three of its moves in notation, but the board doesn’t move it.',
        'Follow it in your head and tap the square where it ends up.',
      ],
      examples: [['Knight on g1: Nf3, Ng5, Ne6', 'e6'], ['Rook on a1: Ra5, Rh5, Rh2', 'h2']],
    },
  },
  {
    id: 'mind', n: 24, unit: 7, title: 'Mind’s eye', icon: 'eyeOff', goal: 'Read a game without moving it', fast: 7000,
    mix: [{ kind: 'mind-eye', pov: 'mix' }],
    tip: {
      title: 'Read it, see it',
      body: [
        'The board stays in the starting position. Underneath, a few moves of a real opening.',
        'Play them in your head, then tap the square the last piece came from. If it moved twice, that’s where it stood before its last move.',
      ],
      examples: [['1.e4 e5 2.Nf3 Nc6 3.Bb5', 'f1'], ['1.d4 d5 2.c4 dxc4', 'd5']],
    },
  },
]

/** Path order */
export const LEGACY_LEVELS = ALL_LEVELS
export const BOSS_LENGTH = 15
// Rounds, total seconds and perfect-run seconds, indexed by unit.
export const duels = [
  [20, 90, 60],
  [15, 80, 42],
  [15, 150, 75],
  [15, 150, 75],
  [15, 180, 83],
  [15, 180, 75],
  [20, 240, 120],
]
const path = [
  ['white', 'black', 'flip', 'point', 'point-black', 'point-flip', 'speed'],
  ['meet', 'spot', 'twins', 'army'],
  ['pieces', 'minor', 'major', 'pawns', 'captures', 'pawn-takes', 'perspective', 'both'],
  ['play', 'play-both', 'castle', 'en-passant', 'play-special'],
  ['special', 'which', 'check', 'discovery', 'precision'],
  ['openings', 'play-openings', 'snares', 'traps'],
  ['flash', 'follow', 'tracks', 'mind', 'master'],
]
const variants: Record<string, [string, string, string]> = {
  point: ['point', 'Point as White', 'Tap the named square with White at the bottom. Files run from a to h, left to right.'],
  'point-black': ['point', 'Point as Black', 'Tap the named square with Black at the bottom. The nearest left corner is h8.'],
  'point-flip': [
    'point',
    'Flip and find',
    'The board turns every round. Check the near edge before tapping the named square.',
  ],
  spot: [
    'spot',
    'Find the piece',
    'Read the colour and letter, then tap the only matching piece. P stands for pawn in this drill.',
  ],
  twins: [
    'spot',
    'Which piece?',
    'Two pieces match. For Ra8, look along the a-file and check rank 8. Pawns use just the square.',
  ],
  pieces: ['pieces', 'Your first move', 'Write N for knight followed by its landing square. A knight landing on f3 is Nf3.'],
  minor: ['pieces', 'Knights and bishops', 'Write N for knight or B for bishop, then the destination. Try Nf3 or Bc4.'],
  major: ['pieces', 'Rooks, queens and kings', 'Use R for rook, Q for queen and K for king. A rook moving to d3 is Rd3.'],
  pawns: ['pawns', 'Pawn pushes', 'Write only the destination square. A white pawn advancing from e2 to e4 is written e4.'],
  captures: ['captures', 'Piece captures', 'Put x between the piece and its destination. A bishop taking on c4 is Bxc4.'],
  'pawn-takes': ['captures', 'Pawn captures', 'Start with the file the pawn left. From e4 to d5, write exd5.'],
  perspective: [
    'both',
    'Black’s perspective',
    'Watch Black from the other side. The square names stay fixed, even for pawn captures.',
  ],
  castle: [
    'play-special',
    'Castle and promote',
    'Move the king two squares for castling. Take a pawn to the last rank to promote it to a queen.',
  ],
  'en-passant': [
    'play-special',
    'En passant',
    'Watch the double step. Capture immediately on the empty square the pawn crossed.',
  ],
  'play-special': [
    'play-special',
    'Castlewood’s trial',
    'Play ordinary moves, captures, castling, promotion and en passant from either side.',
  ],
  check: ['check', 'Check, mate or neither', 'Add + for check and # for checkmate. Leave both off when the king is safe.'],
  discovery: [
    'check',
    'Discovered checks',
    'Watch the line behind the bishop. When it moves, a rook may give check. A blocker on the file prevents it.',
  ],
  precision: [
    'check',
    'Midnight’s test',
    'Write special moves, distinguish identical pieces and check every line to the king. Include + or # only when needed.',
  ],
  snares: ['traps', 'Famous traps', 'Write the moves through the decisive finish. Watch for the weakness that allows mate.'],
  traps: [
    'traps',
    'Lady Gambit’s duel',
    'Play the opening moves, then take over the scoresheet and write the remaining moves, including check and mate.',
  ],
  follow: [
    'follow',
    'Follow the piece',
    'Remember where the piece stood just before its last move. For Nf3, Ng5, Ne6, tap g5.',
  ],
  tracks: [
    'follow',
    'Two tracks',
    'Track both knights. When the moves disappear, tap the final square of the colour requested.',
  ],
  master: ['master', 'Grandmaster', 'Start with squares and pieces, play and record a line, then finish from memory.'],
}
export const LEVELS: LevelDef[] = path.flat().map((id, index) => {
  const change = variants[id]
  const base = ALL_LEVELS.find((l) => l.id === (change?.[0] ?? id))!
  const [count, , perfect] = duels[base.unit - 1]
  const boss = path[base.unit - 1].at(-1) === id
  return {
    ...base,
    id,
    n: index + 1,
    fast: boss ? (perfect * 1000) / count : base.fast,
    ...(change && { title: change[1], goal: change[2].split('. ')[0], tip: { title: change[1], body: [change[2]] } }),
  }
})

const finals = new Map(LEVELS.map(level => [level.unit, level.id]))
export const isBoss = (level: LevelDef) => finals.get(level.unit) === level.id
export const bossLevel = (unit: number) => finals.get(unit)!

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
