/**
 * Rank & File themes. Each is a whole look, not just a backdrop: the interface palette (CSS variables on the
 * game's root), the heading font, card and button shapes, the unit colours on the path, the logo tiles, and the
 * 3D board's colours. The scenery behind it is components/rankfile/Backdrop.tsx with the same id.
 * Picked in Settings; Paper hills by default.
 */
import type { BackdropId } from './backdrops'
import type { BoardPalette } from './board3d'

export type ThemeId = BackdropId

export interface Theme {
  id: ThemeId
  /** CSS custom properties set on the game root */
  vars: Record<string, string>
  /** the seven units' colours on the path: [fill, shade] */
  units: [string, string][]
  board: Partial<BoardPalette>
  /** light themes get dark scrollbars etc. */
  scheme: 'light' | 'dark'
}

const HEAD_ROUND = 'var(--rf-ui, system-ui), system-ui, sans-serif'

export const THEMES: Record<ThemeId, Theme> = {
  /* Paper hills: daylight, cream paper, cut-out cards with hard offset shadows, candy accents */
  paper: {
    id: 'paper', scheme: 'light',
    vars: {
      '--rf-bg': '#f7efe0', '--rf-panel': '#fffaf1', '--rf-panel2': '#f1e6d2', '--rf-line': '#dccaa8',
      '--rf-text': '#2d2346', '--rf-dim': '#7c6d8f', '--rf-ink': '#2d2346',
      '--rf-pink': '#ff5c8a', '--rf-pinkShade': '#d23a68', '--rf-sky': '#3fa9ec', '--rf-skyShade': '#1f7fc0',
      '--rf-sun': '#ffb020', '--rf-sunShade': '#cc8400', '--rf-mint': '#34cf7c', '--rf-mintShade': '#1d9a57',
      '--rf-red': '#ff4b4b', '--rf-redShade': '#c42a2a', '--rf-gold': '#ffbf2e', '--rf-goldShade': '#c48a00',
      '--rf-stage1': '#fffaf1', '--rf-stage2': '#efe2c8', '--rf-keyShade': '#d4c3a1', '--rf-cardShade': '#dccaa8',
      '--rf-cardShadow': '0 5px 0 #dccaa8', '--rf-glow': '0 0 0 transparent', '--rf-head': HEAD_ROUND, '--rf-headCase': 'none',
      '--rf-r': '18px', '--rf-veil': '#f7efe0d9',
      '--rf-tileL': '#ffd27a', '--rf-tileLShade': '#d8a347', '--rf-tileD': '#8f74ff', '--rf-tileDShade': '#5f45cf', '--rf-tileLText': '#2d2346', '--rf-tileDText': '#fffaf1',
    },
    units: [['#ff5c8a', '#d23a68'], ['#a77bff', '#7a4fdc'], ['#3fa9ec', '#1f7fc0'], ['#ff8a3d', '#d0601a'], ['#ffb020', '#cc8400'], ['#7cc94a', '#529a26'], ['#2fd0bd', '#16958a']],
    board: { light: '#fff0cf', dark: '#9b80ff', frame: '#e7d5b2', frameTop: '#f4e7cc', blackEdge: '#ff5c8a', blackPiece: '#3a2d63', rim: '#ffb3c8', ground: '#e9dcc0', sky: '#ffffff', outline: '#2d2346' },
  },

  /* Neon horizon: black-violet night, hot pink and cyan glow, mono uppercase headings */
  neon: {
    id: 'neon', scheme: 'dark',
    vars: {
      '--rf-bg': '#08051b', '--rf-panel': '#110b2d', '--rf-panel2': '#1b1145', '--rf-line': '#40206f',
      '--rf-text': '#f6ecff', '--rf-dim': '#a796d8', '--rf-ink': '#08051b',
      '--rf-pink': '#ff2e88', '--rf-pinkShade': '#a10f52', '--rf-sky': '#00e1ff', '--rf-skyShade': '#008aa3',
      '--rf-sun': '#ffd23f', '--rf-sunShade': '#a88400', '--rf-mint': '#3dffa2', '--rf-mintShade': '#0f9e5a',
      '--rf-red': '#ff3b5c', '--rf-redShade': '#a3112b', '--rf-gold': '#ffd23f', '--rf-goldShade': '#a88400',
      '--rf-stage1': '#1d0f48', '--rf-stage2': '#08051b', '--rf-keyShade': '#05030f', '--rf-cardShade': '#05030f',
      '--rf-cardShadow': '0 0 0 1px #ff2e8840, 0 0 26px #ff2e8826', '--rf-glow': '0 0 22px color-mix(in srgb, var(--unit) 60%, transparent)',
      '--rf-head': 'var(--rf-mono, ui-monospace), ui-monospace, monospace', '--rf-headCase': 'uppercase',
      '--rf-r': '6px', '--rf-veil': '#08051bcc',
      '--rf-tileL': '#ff2e88', '--rf-tileLShade': '#a10f52', '--rf-tileD': '#00e1ff', '--rf-tileDShade': '#008aa3', '--rf-tileLText': '#08051b', '--rf-tileDText': '#08051b',
    },
    units: [['#ff2e88', '#a10f52'], ['#b84dff', '#6f1fb0'], ['#00e1ff', '#008aa3'], ['#ff7a1a', '#a84600'], ['#ffd23f', '#a88400'], ['#3dffa2', '#0f9e5a'], ['#6e7bff', '#3540c0']],
    board: { light: '#2a1866', dark: '#0e0828', frame: '#05030f', frameTop: '#1a0f40', whiteEdge: '#00e1ff', blackEdge: '#ff2e88', glow: '#ff2e88', hover: '#00e1ff', whitePiece: '#e6fbff', blackPiece: '#2a0f45', rim: '#ff2e88', ground: '#20084a', sky: '#5a2bff', outline: '#000000' },
  },

  /* Night sky: deep navy, moonlight silver and soft gold, quiet rounded cards */
  stars: {
    id: 'stars', scheme: 'dark',
    vars: {
      '--rf-bg': '#0b1026', '--rf-panel': '#141c3f', '--rf-panel2': '#1d2752', '--rf-line': '#2f3c75',
      '--rf-text': '#eef1ff', '--rf-dim': '#9ba7d8', '--rf-ink': '#0b1026',
      '--rf-pink': '#c9a2ff', '--rf-pinkShade': '#8a63cf', '--rf-sky': '#7fc6ff', '--rf-skyShade': '#4b8ccc',
      '--rf-sun': '#ffd98a', '--rf-sunShade': '#c9a24f', '--rf-mint': '#7fe3c4', '--rf-mintShade': '#45a88a',
      '--rf-red': '#ff8193', '--rf-redShade': '#c24d60', '--rf-gold': '#ffe3a1', '--rf-goldShade': '#c9a24f',
      '--rf-stage1': '#1d2752', '--rf-stage2': '#0b1026', '--rf-keyShade': '#070a1a', '--rf-cardShade': '#070a1a',
      '--rf-cardShadow': '0 10px 30px #0008', '--rf-glow': '0 0 18px color-mix(in srgb, var(--unit) 30%, transparent)', '--rf-head': HEAD_ROUND, '--rf-headCase': 'none',
      '--rf-r': '22px', '--rf-veil': '#0b1026c4',
      '--rf-tileL': '#e8ecff', '--rf-tileLShade': '#9ba7d8', '--rf-tileD': '#3b4a9a', '--rf-tileDShade': '#232d66', '--rf-tileLText': '#0b1026', '--rf-tileDText': '#ffe3a1',
    },
    units: [['#c9a2ff', '#8a63cf'], ['#9fb2ff', '#6577cc'], ['#7fc6ff', '#4b8ccc'], ['#ffb38a', '#c97a4f'], ['#ffd98a', '#c9a24f'], ['#a5e38a', '#6aa84f'], ['#7fe3c4', '#45a88a']],
    board: { light: '#dfe5ff', dark: '#3d4c94', frame: '#0b1026', frameTop: '#1d2752', whiteEdge: '#ffe3a1', blackEdge: '#c9a2ff', glow: '#ffd98a', whitePiece: '#f4f6ff', blackPiece: '#1d2752', rim: '#9fb2ff', ground: '#0b1026', sky: '#cfd8ff', outline: '#060818' },
  },

  /* Giant toys: the original candy-purple look, chunky and glossy */
  toys: {
    id: 'toys', scheme: 'dark',
    vars: {
      '--rf-bg': '#17123a', '--rf-panel': '#241c58', '--rf-panel2': '#2f266e', '--rf-line': '#42388c',
      '--rf-text': '#fff7ea', '--rf-dim': '#b8b0e2', '--rf-ink': '#17123a',
      '--rf-pink': '#ff4d8d', '--rf-pinkShade': '#a8215a', '--rf-sky': '#33b7f5', '--rf-skyShade': '#1683b8',
      '--rf-sun': '#ffb020', '--rf-sunShade': '#c47f00', '--rf-mint': '#3fe08a', '--rf-mintShade': '#1fa65d',
      '--rf-red': '#ff4545', '--rf-redShade': '#9c1f30', '--rf-gold': '#ffc93c', '--rf-goldShade': '#c48a00',
      '--rf-stage1': '#3a2c8f', '--rf-stage2': '#1d1648', '--rf-keyShade': '#1b1548', '--rf-cardShade': '#120d33',
      '--rf-cardShadow': '0 6px 0 #120d33', '--rf-glow': '0 0 0 transparent', '--rf-head': HEAD_ROUND, '--rf-headCase': 'none',
      '--rf-r': '20px', '--rf-veil': '#17123ab8',
      '--rf-tileL': '#ffcf8a', '--rf-tileLShade': '#c98d3c', '--rf-tileD': '#7b55f0', '--rf-tileDShade': '#4b2fb0', '--rf-tileLText': '#2b1f4f', '--rf-tileDText': '#fff1dc',
    },
    units: [['#ff4d8d', '#c4245f'], ['#b57bff', '#7d45d6'], ['#33b7f5', '#1683b8'], ['#ff8a3d', '#c25a0e'], ['#ffb020', '#c47f00'], ['#8fd14f', '#5c9a22'], ['#2ee6d0', '#109c8b']],
    board: {},
  },

  /* Café table: dark walnut, cream and terracotta, a serif for headings, a real wooden board */
  cafe: {
    id: 'cafe', scheme: 'dark',
    vars: {
      '--rf-bg': '#24160d', '--rf-panel': '#352217', '--rf-panel2': '#45301f', '--rf-line': '#6b4a30',
      '--rf-text': '#f7ead2', '--rf-dim': '#c9ae88', '--rf-ink': '#24160d',
      '--rf-pink': '#e0795c', '--rf-pinkShade': '#a24a32', '--rf-sky': '#8fb9a4', '--rf-skyShade': '#5a8571',
      '--rf-sun': '#f2c98a', '--rf-sunShade': '#b88d4c', '--rf-mint': '#a3c46d', '--rf-mintShade': '#6c8a3a',
      '--rf-red': '#d64f5f', '--rf-redShade': '#8f2a36', '--rf-gold': '#f2c98a', '--rf-goldShade': '#b88d4c',
      '--rf-stage1': '#4a3020', '--rf-stage2': '#1c110a', '--rf-keyShade': '#1a0f08', '--rf-cardShade': '#140b05',
      '--rf-cardShadow': '0 8px 22px #0009', '--rf-glow': '0 0 0 transparent',
      '--rf-head': "var(--font-display, Georgia), Georgia, 'Times New Roman', serif", '--rf-headCase': 'none',
      '--rf-r': '12px', '--rf-veil': '#24160dc4',
      '--rf-tileL': '#efd9b0', '--rf-tileLShade': '#b89a68', '--rf-tileD': '#7a4a2a', '--rf-tileDShade': '#4e2c14', '--rf-tileLText': '#2a1a10', '--rf-tileDText': '#f7ead2',
    },
    units: [['#e0795c', '#a24a32'], ['#c9a07a', '#8f6a46'], ['#8fb9a4', '#5a8571'], ['#e59a5a', '#a8632a'], ['#f2c98a', '#b88d4c'], ['#a3c46d', '#6c8a3a'], ['#d9b9a0', '#9e7d64']],
    board: { light: '#e9cfa0', dark: '#7a4a2a', frame: '#2a170c', frameTop: '#3d2414', whiteEdge: '#f2c98a', blackEdge: '#e0795c', glow: '#e0795c', hover: '#8fb9a4', whitePiece: '#fbf1dc', blackPiece: '#3a2216', rim: '#ffb46b', ground: '#2a170c', sky: '#ffe3b8', outline: '#140b05' },
  },
}

export const themeOf = (id: ThemeId) => THEMES[id] ?? THEMES.paper
/** A unit's colours in this theme (n from 1) */
export const unitLook = (id: ThemeId, n: number) => { const u = themeOf(id).units[n - 1] ?? themeOf(id).units[0]; return { color: u[0], shade: u[1] } }
