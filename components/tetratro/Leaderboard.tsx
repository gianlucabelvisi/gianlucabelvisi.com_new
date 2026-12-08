import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useMutation } from 'convex/react'
import type { FunctionReference } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { convex } from '../../lib/convex'
import { loadBest, loadName, playerId, saveName } from '../../lib/tetratro/storage'
import type { RunState } from '../../lib/tetratro/run'
import { encodeAvatar, loadAvatar, parseAvatar, type AvatarSpec } from '../../lib/tetratro/avatar'
import Worker from './Worker'
import styles from './Tetratro.module.css'

const fmt = (n: number) => n.toLocaleString('en-US')

/**
 * Like useQuery, but a server error comes back as `null` instead of being thrown, so a missing or broken
 * deployment can't trip the dev overlay or the game. undefined = loading.
 * Built on the client's watchQuery + useSyncExternalStore; the snapshot is a JSON string, so it is stable
 * between renders and React never sees a "new" value that isn't (that is what caused the render loop).
 */
function useSafeQuery<Q extends FunctionReference<'query'>>(query: Q, args: Q['_args']): Q['_returnType'] | null | undefined {
  const key = JSON.stringify(args)
  const watch = useMemo(() => convex!.watchQuery(query, ...([JSON.parse(key)] as [Q['_args']])), [query, key])
  const subscribe = useCallback((cb: () => void) => watch.onUpdate(cb), [watch])
  const snapshot = useCallback(() => {
    try {
      const v = watch.localQueryResult()
      return v === undefined ? 'loading' : JSON.stringify(v)
    } catch {
      return 'error'
    }
  }, [watch])
  const snap = useSyncExternalStore(subscribe, snapshot, () => 'loading')
  return useMemo(() => (snap === 'loading' ? undefined : snap === 'error' ? null : (JSON.parse(snap) as Q['_returnType'])), [snap])
}

/** Keeps a failing Convex query (e.g. functions not deployed yet) from taking the whole game down */
class ConvexBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.warn('[tetratro] Convex unavailable, using local scores only', error) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
const OFFLINE_BOARD = <p className={styles.dim}>The Honour Board is unreachable right now.</p>

function LocalRecord() {
  const r = loadBest()
  if (!r.runs) return null
  return <p className={styles.dim}>Your record: {r.runs} run{r.runs === 1 ? '' : 's'}, {r.wins} won, best Plan {r.bestPlan}, best Production {fmt(r.bestProduction)}.</p>
}

/**
 * The high-score table and the submit form. Live parts use Convex hooks; the wrappers check `convex` first
 * so the game still works without a backend (local record only).
 */
function LiveBoard({ limit = 10 }: { limit?: number }) {
  const rows = useSafeQuery(api.tetratro.top, { limit })
  if (rows === null) return OFFLINE_BOARD
  if (!rows) return <p className={styles.dim}>Loading the Honour Board…</p>
  if (!rows.length) return <p className={styles.dim}>Nobody has finished a run yet. Be the first name on the board.</p>
  return (
    <ol className={styles.board}>
      {rows.map((r, i) => (
        <li key={i}><span className={styles.boardPos}>{i + 1}</span><span className={styles.boardFace}>{(() => { const a = parseAvatar(r.avatar); return a ? <Worker role={a.item} avatar={a} pose="idle" t={0} size={24} /> : null })()}</span><span className={styles.boardName}>{r.name}</span><span>{r.won ? '★ ' : ''}Plan {r.plan}</span><span className={styles.mono}>{fmt(r.production)}</span></li>
      ))}
    </ol>
  )
}

export function Leaderboard(props: { limit?: number }) {
  if (!convex) return <p className={styles.dim}>The Honour Board appears when the site&rsquo;s backend is connected.</p>
  return <ConvexBoundary fallback={OFFLINE_BOARD}><LiveBoard {...props} /></ConvexBoundary>
}

function LiveRecord() {
  const [pid] = useState(playerId) // stable even if storage is blocked and a fresh id is made each call
  const rec = useSafeQuery(api.tetratro.player, { player: pid })
  const local = loadBest()
  const r = rec ?? local
  if (!r.runs) return null
  return <p className={styles.dim}>Your record: {r.runs} run{r.runs === 1 ? '' : 's'}, {r.wins} won, best Plan {r.bestPlan}, best Production {fmt(r.bestProduction)}.</p>
}
export function PlayerRecord() {
  if (!convex) return <LocalRecord />
  return <ConvexBoundary fallback={<LocalRecord />}><LiveRecord /></ConvexBoundary>
}

function LiveSubmit({ run }: { run: RunState }) {
  const submit = useMutation(api.tetratro.submit)
  const [name, setName] = useState(loadName)
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [position, setPosition] = useState<number | null>(null)
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setState('sending')
    saveName(name)
    try {
      const res = await submit({
        player: playerId(), name, plan: run.plan, production: run.totalProduction, bestClear: run.bestClear,
        won: run.plan > 8, ministry: run.ministry, tetrises: run.tetrises, avatar: (() => { const a = loadAvatar(); return a ? encodeAvatar(a) : undefined })(),
      })
      setPosition(res.position)
      setState('done')
    } catch {
      setState('error')
    }
  }
  if (state === 'done') return <p className={styles.note}>Filed with the Ministry. You are number {position} on the Honour Board.</p>
  return (
    <form className={styles.submit} onSubmit={send}>
      <label htmlFor="tt-name" className={styles.kicker}>Your name for the Honour Board</label>
      <div>
        <input id="tt-name" value={name} maxLength={24} placeholder="Comrade…" onChange={e => setName(e.target.value)} />
        <button className={styles.btnBig} disabled={state === 'sending'}>{state === 'sending' ? 'Filing…' : 'File the report'}</button>
      </div>
      {state === 'error' && <p className={styles.red}>The report got lost in the post. Try again.</p>}
    </form>
  )
}
export function SubmitRun({ run }: { run: RunState }) {
  if (!convex) return <p className={styles.dim}>Scores are saved on this device only until the backend is connected.</p>
  return <ConvexBoundary fallback={<p className={styles.dim}>The Honour Board is unreachable, so this run is saved on this device only.</p>}><LiveSubmit run={run} /></ConvexBoundary>
}

/** Push your name and avatar to the backend once (after you save them in the maker) */
function LiveProfileUpload({ name, avatar, onDone }: { name: string; avatar: AvatarSpec; onDone: () => void }) {
  const save = useMutation(api.tetratro.saveProfile)
  const sent = useRef(false)
  useEffect(() => {
    if (sent.current) return
    sent.current = true
    save({ player: playerId(), name, avatar: encodeAvatar(avatar) }).catch(() => { /* stays on this device */ }).finally(onDone)
  }, [save, name, avatar, onDone])
  return null
}
export function ProfileUpload(props: { name: string; avatar: AvatarSpec; onDone: () => void }) {
  if (!convex) return null
  return <ConvexBoundary fallback={null}><LiveProfileUpload {...props} /></ConvexBoundary>
}

/** On a new device: fetch the name and avatar you saved before (only when this device has none) */
function LiveProfilePull({ onLoad }: { onLoad: (name: string, avatar: AvatarSpec) => void }) {
  const [pid] = useState(playerId)
  const p = useSafeQuery(api.tetratro.profile, { player: pid })
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !p) return
    const a = parseAvatar(p.avatar)
    if (a) { done.current = true; onLoad(p.name ?? '', a) }
  }, [p, onLoad])
  return null
}
export function ProfilePull(props: { onLoad: (name: string, avatar: AvatarSpec) => void }) {
  if (!convex) return null
  return <ConvexBoundary fallback={null}><LiveProfilePull {...props} /></ConvexBoundary>
}
