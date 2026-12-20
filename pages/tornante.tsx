import { useRef } from 'react'
import SEO from '../components/SEO'
import BlogMenu from '../components/BlogMenu'
import styles from '../styles/Apartment.module.css'

export default function Tornante() {
  const frame = useRef<HTMLIFrameElement>(null)
  return (
    <div className={`${styles.page} ${styles.immersive}`}>
      <SEO
        title="Tornante"
        description="A rally game prototype. Race three rivals through the asphalt and gravel bends of Passo Verde."
        path="/tornante"
        image="/projects/tornante.jpg"
      />
      <iframe
        ref={frame}
        className={styles.frame}
        src="/tornante/rally.html"
        title="Tornante rally prototype"
        allow="fullscreen"
        allowFullScreen
      />
      <BlogMenu frame={frame} back="Back to Tornante" />
    </div>
  )
}
