/**
 * 12×12 pixel icons for the cards: every Tool, every Voucher, Launches, State Secrets and the non-shape Posters.
 * Same hand as the pixel workers: one character per pixel, painted as rectangles.
 */
const PAL: Record<string, string> = {
  k: '#1a1a22', r: '#e2382f', R: '#9e2219', y: '#f0b429', Y: '#ffd27a', g: '#b9bdcc', G: '#565a74', w: '#efe5cf',
  n: '#8a5a3c', N: '#5e3b25', b: '#3d6fd9', B: '#7fd3e6', o: '#f08a3c', e: '#5bbf6a', p: '#6a5f8a', s: '#e8b48a',
}

export const ICONS: Record<string, string[]> = {
  dynamite: ['.......Y....', '......Y.y...', '.....k......', '....k.......', '...rrrr.....', '..rrrrrr....', '..rRrrRr....', '..rRrrRr....', '..wwwwww....', '..rRrrRr....', '..rRrrRr....', '..rrrrrr....'],
  sickle: ['....gggg....', '..gg....gg..', '.g.......g..', 'g.........g.', 'g.........g.', '.........g..', '........g...', '......Ng....', '.....N......', '....N.......', '...N........', '..N.........'],
  hammer: ['..GGGGGGG...', '..GgggggG...', '..GGGGGGG...', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '.....NN.....', '............'],
  crane: ['yyyyyyyyyyy.', 'y.y.y.y.y.y.', 'yyyyyyyyyyy.', '.yy.......k.', '.yy.......k.', '.yy.......k.', '.yy......kkk', '.yy......k.k', '.yy.........', '.yy.........', 'GGGG........', 'GGGG........'],
  wrecking: ['.....k......', '.....k......', '......k.....', '......k.....', '.......k....', '.......k....', '.....kkkk...', '....kGGGkk..', '...kGgGGGk..', '...kGGGGGk..', '....kGGGk...', '.....kkk....'],
  timecard: ['.wwwwwwwwww.', '.w........w.', '.w..kkkk..w.', '.w.k.k..k.w.', '.wk..k...kw.', '.wk..kk..kw.', '.wk......kw.', '.w.k....k.w.', '.w..kkkk..w.', '.w........w.', '.wrrrrrrrrw.', '.wwwwwwwwww.'],
  ration: ['............', '.nnnnnnnnnn.', '.NNNNNNNNNN.', '.nnnnnnnnnn.', '.nnnnrnnnnn.', '.nnnrrrnnnn.', '.nnrrrrrnnn.', '.nnnrrrnnnn.', '.nnnrnrnnnn.', '.nnnnnnnnnn.', '.NNNNNNNNNN.', '............'],
  redflag: ['.nrrrrrrr...', '.nrrryrrr...', '.nrryyyrrr..', '.nrrryrrrr..', '.nrryryrrr..', '.nrrrrrrr...', '.n..........', '.n..........', '.n..........', '.n..........', '.n..........', 'NNN.........'],
  rocket: ['.....ww.....', '....wwww....', '....wbbw....', '....wbbw....', '....wwww....', '....wwww....', '...rwwwwr...', '..rrwwwwrr..', '..rr.ww.rr..', '.....oo.....', '....oYYo....', '.....yy.....'],
  secret: ['............', '.yyyy.......', '.yyyyyyyyyy.', '.yyyyyyyyyy.', '.yyrrrrrryy.', '.yyr.rr.ryy.', '.yyrrrrrryy.', '.yyyyyyyyyy.', '.yyyyyyyyyy.', '.yyyyyyyyyy.', '.YYYYYYYYYY.', '............'],
  flame: ['.....r......', '....rr......', '....rro.....', '...rroo.....', '...roooo....', '..rooYoor...', '..roYYYor...', '..roYYYor...', '..rroYorr...', '...rrrrr....', '....rrr.....', '............'],
  brigade: ['............', '..kk....kk..', '.ssss..ssss.', '.sksk..sksk.', '.ssss..ssss.', '..ss....ss..', '.rrrr..bbbb.', 'rrrrrrbbbbbb', 'rrrrrrbbbbbb', 'rrrrrrbbbbbb', '............', '............'],
  telescope: ['............', '.........gg.', '.......gggg.', '.....gggggk.', '...ggggggk..', '.gGgggggk...', '.gGggggk....', '..Gg.k......', '.....k......', '....k.k.....', '...k...k....', '..k.....k...'],
  clearance: ['............', '......yyyy..', '.....yyyyy..', '....yykyyy..', '...yyyyyyy..', '..yykyykyy..', '.yyyyykyyy..', '.yykyyyyy...', '.yyyykyy....', '..yyyyy.....', '...yyy......', '............'],
  calm: ['.....B......', '...B.B.B....', '....BBB.....', '.BB.BBB.BB..', '...BBBBB....', 'BBBBBwBBBBB.', '...BBBBB....', '.BB.BBB.BB..', '....BBB.....', '...B.B.B....', '.....B......', '............'],
  savings: ['............', '.rrrrrrrrr..', '.rwwwwwwwr..', '.rwyyyyywr..', '.rwy...ywr..', '.rwyyyyywr..', '.rwwwwwwwr..', '.rwkkkkkwr..', '.rwwwwwwwr..', '.rwkkkkwwr..', '.rrrrrrrrr..', '............'],
  petition: ['............', '.wwwwwwwwww.', '..w......w..', '..w.kkkk.w..', '..w......w..', '..w.kkkkkw..', '..w......w..', '..w.kkk..w..', '..w....rrr..', '..w...rrrrr.', '.wwwwwwrrr..', '............'],
  hold: ['............', '....gggg....', '...g....g...', '...g....g...', '...g........', '..yyyyyyyy..', '..yyyyyyyy..', '..yyykkyyy..', '..yyykkyyy..', '..yyyykyyy..', '..yyyyyyyy..', '............'],
  coins: ['............', '...yyyyyy...', '..yYYYYYYy..', '..yyyyyyyy..', '...yyyyyy...', '..yYYYYYYy..', '..yyyyyyyy..', '...yyyyyy...', '..yYYYYYYy..', '..yyyyyyyy..', '...yyyyyy...', '............'],
  again: ['............', '....rrrr....', '..rr....rr..', '.r........r.', '.r.........r', 'rrr........r', '.r.........r', '...........r', '.r........r.', '..rr....rr..', '....rrrr....', '............'],
}

/** Which icon each item uses */
export const ICON_FOR: Record<string, string> = {
  // tools
  dynamite: 'dynamite', sickle: 'sickle', crane: 'crane', hammer: 'hammer', wrecking: 'wrecking', timecard: 'timecard', ration: 'ration', redflag: 'redflag',
  // vouchers
  overtime: 'timecard', spare: 'flame', brigade: 'brigade', telescope: 'telescope', clearance: 'clearance', calm: 'calm', savings: 'savings', petition: 'petition', hold: 'hold',
  // posters without a shape
  stars: 'rocket', saving: 'coins', collectivise: 'brigade', recruit: 'brigade', again: 'again',
  // secrets
  leap: 'rocket', rehab: 'petition', tunguska: 'dynamite',
}

export function paintIcon(ctx: CanvasRenderingContext2D, id: string) {
  const grid = ICONS[id] ?? ICONS.secret
  ctx.clearRect(0, 0, 12, 12)
  grid.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return
    ctx.fillStyle = PAL[ch] ?? ch
    ctx.fillRect(x, y, 1, 1)
  }))
}
