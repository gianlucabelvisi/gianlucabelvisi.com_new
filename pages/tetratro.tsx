import dynamic from 'next/dynamic'
import type { CSSProperties } from 'react'
import { golosText } from '../fonts/golos-text'
import { jetbrainsMono } from '../fonts/jetbrains-mono'
import { unbounded } from '../fonts/unbounded'
import SEO from '../components/SEO'
import BlogMenu from '../components/BlogMenu'
import styles from '../components/tetratro/Tetratro.module.css'

// The game's own type: a wide Constructivist display face, a sans drawn for Russian signage, and a mono for numbers
const type = { '--tt-display': unbounded, '--tt-text': golosText, '--tt-mono': jetbrainsMono } as CSSProperties

// Canvas, Web Audio and localStorage: render on the client only
const TetratroGame = dynamic(() => import('../components/tetratro/TetratroGame'), { ssr: false })

/**
 * Tetratro: a Tetris roguelike set in the People's Republic of Tetrograd, inspired by Balatro.
 * Full screen like the other projects, at every size (no site header here, see pages/_app.tsx),
 * where the game's ☰ button opens the blog menu (components/BlogMenu.tsx).
 * The engine lives in lib/tetratro/, the screens in components/tetratro/, scores in convex/tetratro.ts.
 */
export default function Tetratro() {
  return (
    <div className={styles.page} style={type}>
      <SEO
        title="Tetratro"
        description="Tetratro: a Tetris roguelike. Meet the quota, hire comrades who bend the rules, and pay for every boon with a bane."
        path="/tetratro"
      />
      <TetratroGame />
      <BlogMenu back="Back to the game" />
    </div>
  )
}
