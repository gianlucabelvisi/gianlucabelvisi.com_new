import { AccountButton } from './GameAccount'
import { useEffect, useRef, useState, type RefObject } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/router'
import { FiHome, FiCompass, FiBox, FiSearch, FiArrowLeft, FiX } from 'react-icons/fi'
import { PROJECTS } from '../lib/projects'
import styles from './BlogMenu.module.css'

/** The blog's sections, as in the site header */
const LINKS = [
  { label: 'Home', note: 'Latest posts and series', href: '/', icon: FiHome },
  { label: 'Browse', note: 'Every post, by year and topic', href: '/archive', icon: FiCompass },
  { label: 'Projects', note: 'Games, maps and 3D walkthroughs', href: '/projects', icon: FiBox },
  { label: 'Search', note: 'Find a post', href: '/search', icon: FiSearch },
]

/**
 * The way back to the blog from a project. Every project page (Pantelleria, the two apartments, Tetratro, Avanti,
 * Rank & File) takes the whole screen: the site header and footer aren't rendered there (pages/_app.tsx), and the
 * project's own ☰ button posts {type: 'project:menu'} (Pantelleria's map: 'pantelleria:menu') to open this.
 * Projects in an iframe pass `frame`; projects that render in the page itself post the message to their own window.
 *
 * On a computer it's a drawer from the left, under the ☰ it was opened from: the blog's name, its sections with a line
 * about each, the other projects with their covers, and the way back. On a phone the same things come up as a sheet
 * from the bottom, with the projects in a row you can swipe.
 */
export default function BlogMenu({ frame, back = 'Back to the map' }: { frame?: RefObject<HTMLIFrameElement | null>; back?: string }) {
  const first = useRef<HTMLAnchorElement>(null)
  const [open, setOpen] = useState(false)
  const { pathname } = useRouter()
  const others = PROJECTS.filter(p => p.href !== pathname)

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const fromViewer = frame ? e.source === frame.current?.contentWindow : e.source === window
      if (e.origin !== window.location.origin || !fromViewer) return
      const type = e.data && e.data.type
      if (type === 'project:menu' || type === 'pantelleria:menu') setOpen(true)
    }
    window.addEventListener('message', onMessage)
    // nothing scrolls behind the full-screen project (see globals.css)
    document.documentElement.classList.add('viewer-immersive')
    return () => {
      window.removeEventListener('message', onMessage)
      document.documentElement.classList.remove('viewer-immersive')
    }
  }, [frame])

  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null
  const close = () => { setOpen(false); frame?.current?.focus() }

  return (
    <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Blog menu">
      <button className={styles.backdrop} aria-label={back} tabIndex={-1} onClick={close} />
      <div className={styles.card}>
        <div className={styles.head}>
          <Link href="/" className={styles.wordmark} aria-label="Gianluca Belvisi, home">gianluca<span aria-hidden="true">.</span></Link>
          <button className={styles.close} onClick={close} aria-label={back}><FiX aria-hidden="true" /></button>
        </div>

        <AccountButton />
        <nav className={styles.grid} aria-label="Sections">
          {LINKS.map(({ label, note, href, icon: Icon }, i) => (
            <Link key={href} href={href} className={styles.item} ref={i === 0 ? first : undefined}>
              <Icon aria-hidden="true" />
              <span className={styles.itemText}><b>{label}</b><small>{note}</small></span>
            </Link>
          ))}
        </nav>

        {others.length > 0 && (
          <section className={styles.more} aria-label="Other projects">
            <p className={styles.kicker}>Other projects</p>
            <div className={styles.projects}>
              {others.map(p => (
                <Link key={p.slug} href={p.href} className={styles.project}>
                  <Image src={p.image} alt="" width={240} height={150} className={styles.cover} />
                  <span className={styles.projectText}><small>{p.kicker}</small><b>{p.title}</b></span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <button className={styles.back} onClick={close}>
          <FiArrowLeft aria-hidden="true" /> {back}
        </button>
      </div>
    </div>
  )
}
