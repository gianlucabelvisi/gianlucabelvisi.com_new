import dynamic from 'next/dynamic'
import { Golos_Text, JetBrains_Mono, Unbounded } from 'next/font/google'
import SEO from '../components/SEO'
import BlogMenu from '../components/BlogMenu'
import styles from '../components/tetratro/Tetratro.module.css'

// The game's own type: a wide Constructivist display face, a sans drawn for Russian signage, and a mono for numbers
const display = Unbounded({ subsets: ['latin', 'cyrillic'], variable: '--tt-display', display: 'swap' })
const text = Golos_Text({ subsets: ['latin', 'cyrillic'], variable: '--tt-text', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin', 'cyrillic'], variable: '--tt-mono', display: 'swap' })

// Canvas, Web Audio and localStorage: render on the client only
const TetratroGame = dynamic(() => import('../components/tetratro/TetratroGame'), { ssr: false })

/**
 * Tetratro: a Tetris roguelike set in the People's Republic of Tetrograd, inspired by Balatro.
 * Full screen like the other projects: under the site header on desktop, the whole screen on phones,
 * where the game's ☰ button opens the blog menu (components/BlogMenu.tsx).
 * The engine lives in lib/tetratro/, the screens in components/tetratro/, scores in convex/tetratro.ts.
 */
export default function Tetratro() {
  return (
    <div className={`${styles.page} ${display.variable} ${text.variable} ${mono.variable}`}>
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
