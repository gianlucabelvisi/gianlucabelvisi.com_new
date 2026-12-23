import dynamic from 'next/dynamic'
import type { CSSProperties } from 'react'
import { jetbrainsMono } from '../fonts/jetbrains-mono'
import { nunito } from '../fonts/nunito'
import SEO from '../components/SEO'
import BlogMenu from '../components/BlogMenu'
import styles from '../components/rankfile/RankFile.module.css'

// The game's own type: a round, heavy sans for the interface and a mono for notation
const type = { '--rf-ui': nunito, '--rf-mono': jetbrainsMono } as CSSProperties

// WebGL, Web Audio and localStorage: render on the client only
const RankFileGame = dynamic(() => import('../components/rankfile/RankFileGame'), { ssr: false })

/**
 * Rank & File: a Duolingo-style course in chess notation on a three.js board.
 * Full screen like the other projects, at every size (no site header here, see pages/_app.tsx),
 * where the game's ☰ button opens the blog menu (components/BlogMenu.tsx).
 * Course and logic in lib/rankfile/, screens in components/rankfile/, progress in convex/rankfile.ts.
 */
export default function RankAndFile() {
  return (
    <div className={styles.page} style={type}>
      <SEO
        title="Rank & File"
        description="Learn chess notation like a language: name squares and moves on a 3D board against a ten-second clock, level by level, with a daily streak."
        path="/rank-and-file"
        image="/rankfile/og.jpg"
      />
      <RankFileGame />
      <BlogMenu back="Back to the board" />
    </div>
  )
}
