import { useMemo } from 'react'
import styles from './Avanti.module.css'

/**
 * The burst over a chapter tile when it's finished: a few dozen little things flying out and falling, picked for the
 * place you're in (lemons on the Amalfi coast, gondola-water drops in Venice, snowflakes in the Dolomites…) mixed
 * with tricolore paper. Pure CSS: each piece gets its own angle, distance, spin and delay.
 */
const THEMES: Record<string, string[]> = {
  roma: ['🏛️', '🍝', '✨'],
  firenze: ['⚜️', '🌸', '✨'],
  venezia: ['🎭', '💧', '✨'],
  bologna: ['🍝', '🧡', '✨'],
  pisa: ['⭐', '🍕', '✨'],
  verona: ['❤️', '🌹', '✨'],
  como: ['⛵', '💙', '🌸'],
  napoli: ['🍕', '🌋', '✨'],
  milano: ['✨', '💎', '🎶'],
  sicilia: ['🍋', '🍊', '☀️'],
  cinqueterre: ['🐟', '🌊', '🍋'],
  dolomiti: ['❄️', '🌲', '⭐'],
  toscana: ['🌻', '🍇', '🍷'],
  amalfi: ['🍋', '🌊', '☀️'],
  torino: ['☕', '🍫', '✨'],
  puglia: ['🫒', '☀️', '🌼'],
}
const PAPER = ['#1f8a4c', '#ffffff', '#c8312f', '#f6c94a']

/** The pieces for one burst: the same every time for a place */
function makePieces(scene: string) {
  const icons = THEMES[scene] ?? THEMES.roma
  let h = 0
  for (const ch of scene) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) / 16777216 }
  return Array.from({ length: 34 }, (_, i) => {
    const a = rnd() * Math.PI * 2, d = 70 + rnd() * 110
    return {
      icon: i % 3 === 2 ? null : icons[i % icons.length],
      color: PAPER[i % PAPER.length],
      x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 - 40,
      spin: (rnd() - 0.5) * 720, delay: rnd() * 0.35, size: 0.8 + rnd() * 0.7,
    }
  })
}

export function Confetti({ scene }: { scene: string }) {
  const pieces = useMemo(() => makePieces(scene), [scene])
  return (
    <span className={styles.confetti} aria-hidden="true">
      {pieces.map((q, i) => (
        <i key={i} className={q.icon ? styles.confettiIcon : styles.confettiPaper}
          style={{ ['--x' as string]: `${q.x}px`, ['--y' as string]: `${q.y}px`, ['--spin' as string]: `${q.spin}deg`, ['--size' as string]: q.size, animationDelay: `${q.delay}s`, background: q.icon ? undefined : q.color }}>
          {q.icon}
        </i>
      ))}
    </span>
  )
}
