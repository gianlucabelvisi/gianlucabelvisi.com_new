import { useEffect, useRef } from 'react'
import { Board3D } from '../../lib/rankfile/board3d'
import styles from './RankFile.module.css'

/**
 * Mounts a Board3D (lib/rankfile/board3d.ts) and hands it to the parent once it exists.
 * One WebGL canvas per mounted view; it is disposed on unmount.
 */
export default function BoardView({ pieces3D, onReady, onPick, idle, className }: {
  pieces3D?: boolean
  onReady?: (b: Board3D) => void
  onPick?: (sq: string) => void
  idle?: boolean
  className?: string
}) {
  const host = useRef<HTMLDivElement>(null)
  // the latest callbacks, so the board never needs rebuilding when they change
  const pick = useRef(onPick)
  const ready = useRef(onReady)
  useEffect(() => { pick.current = onPick; ready.current = onReady })

  useEffect(() => {
    if (!host.current) return
    let board: Board3D | null = null
    try {
      board = new Board3D(host.current, { pieces3D, onPick: sq => pick.current?.(sq), idle })
      ready.current?.(board)
    } catch (e) {
      console.warn('[rank-and-file] WebGL unavailable', e)
      host.current.dataset.nogl = '1'
    }
    return () => board?.dispose()
  }, [idle, pieces3D])

  return <div ref={host} className={`${styles.board} ${className ?? ''}`} />
}
