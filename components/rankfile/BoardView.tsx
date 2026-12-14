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
  const instance = useRef<Board3D | null>(null)
  const initialStyle = useRef(pieces3D)
  const pick = useRef(onPick)
  const ready = useRef(onReady)
  useEffect(() => { pick.current = onPick; ready.current = onReady })

  useEffect(() => {
    if (!host.current) return
    let board: Board3D | null = null
    try {
      board = new Board3D(host.current, { pieces3D: initialStyle.current, onPick: sq => pick.current?.(sq), idle })
      instance.current = board
      ready.current?.(board)
    } catch (e) {
      console.warn('[rank-and-file] WebGL unavailable', e)
      host.current.dataset.nogl = '1'
    }
    return () => { instance.current = null; board?.dispose() }
  }, [idle])

  useEffect(() => { instance.current?.setPieces3D(!!pieces3D) }, [idle, pieces3D])

  return <div ref={host} className={`${styles.board} ${className ?? ''}`} />
}
