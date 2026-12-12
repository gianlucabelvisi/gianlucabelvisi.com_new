import dynamic from 'next/dynamic'
import { Manrope } from 'next/font/google'
import SEO from '../components/SEO'
import BlogMenu from '../components/BlogMenu'
import styles from '../components/avanti/Avanti.module.css'

// The course's interface type: a crisp sans that also covers Cyrillic; Italian titles use the site's --font-display
const ui = Manrope({ subsets: ['latin', 'latin-ext', 'cyrillic'], weight: ['500', '600', '700', '800'], variable: '--av-ui', display: 'swap' })

// localStorage, WebGL and Web Audio: render on the client only
const AvantiGame = dynamic(() => import('../components/avanti/AvantiGame'), { ssr: false })

/**
 * Avanti: Italian grammar as a level-by-level course, in the spirit of Rank & File.
 * 13 units, 67 chapters; each chapter is a lesson (cards you can tap for a translation, with quick checks)
 * and a few multiple-choice exercise sets. Explanations in English, Russian, Spanish or French (lib/avanti/course.ts),
 * a 3D character (lib/avanti/avatar3d.ts), synthesised tarantella and effects (lib/avanti/audio.ts), scenery per unit (Scenery.tsx).
 * Full screen like the other projects (no site header here, see pages/_app.tsx); the ☰ button opens the blog menu (components/BlogMenu.tsx).
 */
export default function Avanti() {
  return (
    <div className={`${styles.page} ${ui.variable}`}>
      <SEO
        title="Avanti! Italian grammar, level by level"
        description="An Italian grammar course played like a game: 67 chapters from articles to the conditional, with tap-to-translate lessons and exercises, explained in English, Russian, Spanish or French."
        path="/avanti"
      />
      <AvantiGame />
      <BlogMenu back="Back to the course" />
    </div>
  )
}
