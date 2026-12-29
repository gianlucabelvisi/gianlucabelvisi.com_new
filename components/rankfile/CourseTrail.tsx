import { useEffect, useRef } from 'react'
import { sfx } from '../../lib/rankfile/audio'
import styles from './RankFile.module.css'

// Road centres, in percent of the playable column. Each bend has its own
// horizontal control points and distance to the next stop in CSS pixels.
type Stop = [x: number, out: number, into: number, distance: number]
const roads: Stop[][] = [
  [[62, 84, 34, 144], [24, 13, 35, 134], [54, 72, 90, 150], [68, 51, 24, 141], [37, 21, 17, 162], [27, 43, 74, 162], [64, 0, 0, 0]],
  [[61, 43, 26, 156], [31, 36, 65, 174], [48, 64, 76, 162], [66, 0, 0, 0]],
  [[34, 39, 78, 159], [66, 54, 16, 151], [31, 46, 60, 136], [43, 59, 82, 162], [72, 56, 38, 162], [48, 32, 16, 162], [26, 42, 74, 162], [64, 0, 0, 0]],
  [[47, 21, 28, 158], [39, 61, 84, 175], [67, 51, 42, 162], [52, 36, 20, 162], [30, 0, 0, 0]],
  // Observatory, library, throne room
  [[63, 54, 19, 151], [29, 38, 82, 176], [65, 49, 38, 162], [48, 32, 22, 162], [32, 0, 0, 0]],
  [[65, 58, 29, 160], [37, 46, 75, 181], [54, 38, 19, 162], [29, 0, 0, 0]],
  [[45, 28, 31, 159], [55, 74, 71, 137], [61, 52, 33, 164], [35, 51, 73, 162], [63, 0, 0, 0]],
]

export function trailStop(unit: number, index: number, spectators: number) {
  const road = roads[unit - 1]
  const [x, out, into, distance] = road[index]
  const next = road[index + 1]
  // Position spectators beside the curve, with extra space before a guardian.
  const span = next?.[3] === 0 ? Math.max(distance, 228) : distance
  const t = next?.[3] === 0 ? .32 : .5
  const bend = next ? x * (1-t)**3 + 3 * out * t * (1-t)**2 + 3 * into * t*t * (1-t) + next[0] * t**3 : x
  const side = bend < 50 ? 1 : -1
  // Reserve enough room for both ends of a group of up to six players.
  const half = spectators > 1 ? spectators * 16 + 10 : 42
  const offset = side * (88 + 16 * Math.max(0, spectators - 1))
  return {
    side,
    spectatorStyle: {
      top: span ? span * t - 29 : 48,
      left: `clamp(${half}px, calc(${bend}% + ${offset}px), 100% - ${half}px)`,
    },
    x, distance: span,
    curve: next ? `M${x} 0 C${out} 32 ${into} 68 ${next[0]} 100` : undefined,
  }
}

export type Journey = { from: number; to: number; open?: string }

// Sample the same path that is printed on the map, including its responsive scaling.
function steps(start: HTMLElement, end: HTMLElement, path: SVGPathElement | null) {
  const a = start.getBoundingClientRect(), b = end.getBoundingClientRect()
  const dx = a.left + a.width / 2 - b.left - b.width / 2
  const dy = a.top + a.height / 2 - b.top - b.height / 2
  const matrix = path?.getScreenCTM()
  const length = path?.getTotalLength() ?? 0
  const hops = start === end ? 2 : path ? 3 : 5
  const frames: Keyframe[] = []
  for (let i = 0; i <= hops * 16; i++) {
    const t = i / (hops * 16)
    const phase = i % 16 / 16
    const lift = 4 * phase * (1 - phase)
    const p = path && matrix ? path.getPointAtLength(length * t).matrixTransform(matrix) : null
    const x = p ? p.x - b.left - b.width / 2 : dx * (1 - t) + 32 * Math.sin(Math.PI * t)
    const y = p ? p.y - b.top - b.height / 2 : dy * (1 - t)
    const tilt = Math.sin(t * hops * Math.PI) * 8
    frames.push({ transform: `translate(${x}px,${y - 32 * lift}px) rotate(${tilt}deg)` })
  }
  return { frames, hops, duration: hops * 410 }
}

export function useCourseJourney(home: boolean, journey: Journey | undefined, current: number | undefined, arrive: () => void) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const map = root.current
    if (!home || !map) return
    const find = (n: number) => map.querySelector<HTMLElement>(`[data-level="${n}"] .${styles.coin}`)
    if (!journey) {
      if (current && current > 2) find(current)?.scrollIntoView({ block: 'center' })
      return
    }
    const start = find(journey.from), end = find(journey.to)
    const crossing = start?.closest('section') !== end?.closest('section')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const focus = crossing && !reduced ? start : end
    focus?.scrollIntoView({ block: 'center', behavior: 'instant' })
    const player = end?.querySelector<HTMLElement>('.' + styles.traveller)
    if (!start || !end || !player || reduced || !player.animate) {
      arrive()
      return
    }
    const path = start.closest('li')?.querySelector<SVGPathElement>('svg[data-road] path') ?? null
    const { frames, hops, duration } = steps(start, end, path)
    const motion = player.animate(frames, { duration, delay: 210, fill: 'backwards' })
    if (crossing) end.scrollIntoView({ block: 'center', behavior: 'smooth' })
    // Follow the animation clock so a delayed frame never queues extra footsteps.
    let landed = 0
    let frame = 0
    const listen = () => {
      const progress = motion.effect?.getComputedTiming().progress ?? 0
      const step = Math.floor(progress * hops)
      if (step > landed && step < hops) {
        landed = step
        if (!document.hidden) sfx('hop', step)
      }
      frame = requestAnimationFrame(listen)
    }
    frame = requestAnimationFrame(listen)
    motion.onfinish = () => {
      cancelAnimationFrame(frame)
      if (!document.hidden) sfx('hop', hops)
      arrive()
    }
    return () => {
      cancelAnimationFrame(frame)
      motion.onfinish = null
      motion.cancel()
    }
  }, [home, journey, current, arrive])
  return root
}
