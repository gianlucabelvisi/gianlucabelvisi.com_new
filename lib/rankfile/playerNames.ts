import { badName } from './names'
import { MAX_NAME } from './profile'

const titles = [
  'Sir', 'Lady', 'Captain', 'Doctor', 'Little', 'Grand', 'Sneaky', 'Brave', 'Quiet', 'Lucky', 'Rapid', 'Sleepy',
  'Duke', 'Dame', 'Dr', 'Baron', 'Count', 'Major', 'Chef', 'Agent', 'Boss', 'Coach', 'Prof', 'DJ', 'Don',
  'Aunt', 'Uncle', 'Baby', 'Old', 'Tiny', 'Big', 'Mad', 'Wild', 'Odd', 'Shy', 'Wily', 'Snug', 'Minty',
  'Sly', 'Zippy', 'Rusty', 'Disco', 'Turbo', 'Spicy', 'Fuzzy', 'Dizzy', 'Moody', 'Saucy', 'Posh', 'Jolly',
  'Moxie', 'Basil', 'Pip', 'Lulu', 'Otto', 'Dot', 'Bo', 'Gus', 'Mimi', 'Fitz', 'Ziggy', 'Kit', 'Ivy',
]
const endings = [
  'worth', 'wick', 'well', 'ford', 'shire', 'by', 'ton', 'wood', 'field', 'ley', 'win', 'bury',
  'bell', 'beam', 'bloom', 'briar', 'leaf', 'fern', 'berry', 'dew', 'dust', 'spark', 'glow', 'song',
  'whisk', 'boots', 'toes', 'beard', 'nose', 'chin', 'puff', 'pop', 'cake', 'bun', 'jam', 'crisp',
  'bean', 'pie', 'pot', 'kins', 'ling', 'let', 'o', 'ini', 'ella', 'ette', 'ski', 'aroo',
]

type Vocabulary = { classics: string[]; roots: string[]; specials: string[] }
const pieces: Record<string, Vocabulary> = {
  Pawn: {
    classics: ['Pawnsworth', 'En Passant', 'Two-Step', 'Marchfoot', 'Promote', 'Rankwell', 'Pawndora', 'Pawndini', 'Pawnsley', 'Passer', 'Underdog', 'Halfpint', 'Tiptoe', 'Pawncho', 'Footnote', 'Pawntoon'],
    roots: ['Pawn', 'Step', 'March', 'Rank', 'Bud', 'Seed', 'Sprout', 'Pea', 'Scout', 'Tread', 'Pebble', 'Hike', 'Dash', 'Skip', 'Stomp', 'Foot', 'Stride', 'Lance', 'File', 'Pace'],
    specials: ['Queen Pending', 'The Eighth Rank', 'One Step Ahead', 'Pawn Burgundy', 'Pawn Solo', 'Just Passing', 'Two on Debut', 'Pawn Appétit', 'Future Royal', 'Small Fry', 'Pawn Voyage', 'Last One Left'],
  },
  Knight: {
    classics: ['Knightly', 'Gallop', 'Hoofbeat', 'Forksworth', 'Leaper', 'Longspur', 'Neighsmith', 'Canter', 'Ponytail', 'Horseshoe', 'Stirrup', 'Clip-Clop', 'Saddlebag', 'Haystack', 'Lancer', 'Trotsky'],
    roots: ['Knight', 'Neigh', 'Hoof', 'Mane', 'Spur', 'Pony', 'Leap', 'Trot', 'Colt', 'Hay', 'Oat', 'Jump', 'Gallop', 'Fork', 'Steed', 'Rein', 'Saddle', 'Foal', 'Bridle', 'Mare'],
    specials: ['The L Factor', 'Stable Genius', 'No Straight Line', 'Knight Shift', 'Neigh Sayer', 'Fork of Nature', 'Sir L Jumpsalot', 'Hay Fever', 'Pony Express', 'Knighty Knight', 'L of a Ride', 'Horse With WiFi'],
  },
  Bishop: {
    classics: ['Fianchetto', 'Bishopp', 'Diagonal', 'Mitre', 'Longpin', 'Crosier', 'Biscotti', 'Vespers', 'Slantwise', 'Friar Tuck', 'Crosswind', 'Sideways', 'Pinocchio', 'Vicar', 'Skewer', 'Cantor'],
    roots: ['Bishop', 'Mitre', 'Pin', 'Slant', 'Cross', 'Choir', 'Chime', 'Chapel', 'Halo', 'Monk', 'Abbey', 'Tilt', 'Quill', 'Hymn', 'Vow', 'Dusk', 'Dawn', 'Sash', 'Angle', 'Ray'],
    specials: ['Holy Guacamole', 'The Long Pin', 'Bishop of Brie', 'One Shade Only', 'Friar Flank', 'Diagonal Dave', 'Bless This Mess', 'Pin and Needles', 'The Odd Angle', 'Slant Claus', 'Fianchetto Fred', 'Bishop of Jazz'],
  },
  Rook: {
    classics: ['Rookie', 'Castle', 'Rampart', 'Tower', 'Openfile', 'Battlement', 'Turret', 'Drawbridge', 'Redbrick', 'Rampage', 'Rookford', 'Fortissimo', 'Bulwark', 'Stonewall', 'Portcullis', 'Keepwell'],
    roots: ['Rook', 'Tower', 'Keep', 'Fort', 'Wall', 'Brick', 'Moat', 'Stone', 'Gate', 'Crag', 'Rock', 'Castle', 'Block', 'Roof', 'Iron', 'Oak', 'Mason', 'Bridge', 'Slate', 'Guard'],
    specials: ['Rook and Roll', 'Castle Casual', 'The Open File', 'Straight Outta A', 'Brick Astley', 'Tower of Flour', 'Moat Potato', 'Rook Skywalker', 'Wall Street', 'Fort Knox Socks', 'No Corners Cut', 'Rook of the Year'],
  },
  Queen: {
    classics: ['Queenie', 'Gambit', 'Regina', 'Tiara', 'Majesty', 'Highness', 'Duchess', 'Allsorts', 'Prima', 'Royale', 'Gloriana', 'Countess', 'Empress', 'Diadem', 'Queendra', 'Diva'],
    roots: ['Queen', 'Gem', 'Pearl', 'Ruby', 'Rose', 'Lace', 'Silk', 'Gold', 'Star', 'Dame', 'Jade', 'Opal', 'Velvet', 'Flair', 'Waltz', 'Plume', 'Glitz', 'Gale', 'Storm', 'Blitz'],
    specials: ['Drama Queen', 'Queen of Beans', 'Her Move', 'Any Which Way', 'The Whole Board', 'Tiara Tuesday', 'Royal Flush', 'Queen Bee', 'Gambit Girl', 'Slay All Day', 'Miss Direction', 'Your Move Honey'],
  },
  King: {
    classics: ['Kingsley', 'Checkmate', 'Monarch', 'Sceptre', 'Crown', 'Throne', 'Rexford', 'Kingston', 'Sovereign', 'Regent', 'Overlord', 'Kingly', 'Highbrow', 'Kingpin', 'Dynasty', 'Liege'],
    roots: ['King', 'Rex', 'Crown', 'Throne', 'Check', 'Mate', 'Rule', 'Reign', 'Lord', 'Lion', 'Cape', 'Seal', 'Heir', 'Court', 'Crest', 'Robe', 'Duke', 'Oath', 'Realm', 'Sire'],
    specials: ['King of Snacks', 'One Square Max', 'Please Protect', 'Check Please', 'The Last Piece', 'Crown Me Maybe', 'Rex on Deck', 'His Slow Grace', 'Long Live Me', 'Royal Nap', 'Hide and Check', 'Throne Alone'],
  },
}

const pick = (items: string[]) => items[Math.floor(Math.random() * items.length)]

export const nameExample = (piece: string) => 'Sir ' + pieces[piece].classics[0]

// Sample a single name at a time. Give the hand-written jokes and chess terms
// a chance to appear alongside the much larger set of compound surnames.
export function createNamePicker() {
  const recent = new Set<string>()
  return (piece: string, previous: string) => {
    const { classics, roots, specials } = pieces[piece]
    for (let attempt = 0; attempt < 32; attempt++) {
      const roll = Math.random()
      const name = roll < .12 ? pick(specials)
        : pick(titles) + ' ' + (roll < .38 ? pick(classics) : pick(roots) + pick(endings))
      if (name.length > MAX_NAME || name === previous || recent.has(name) || badName(name)) continue
      recent.add(name)
      if (recent.size > 64) recent.delete(recent.values().next().value!)
      return name
    }
    return specials.find(n => n !== previous && !badName(n) && n.length <= MAX_NAME)!
  }
}
