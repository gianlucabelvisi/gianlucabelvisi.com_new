import { useRouter } from 'next/router'
import { useQuery } from 'convex/react'
import SEO from '../components/SEO'
import { PlayerStats } from '../components/PlayerStats'
import { convex } from '../lib/convex'
import { api } from '../convex/_generated/api'
import s from '../styles/Profile.module.css'

function PublicPlayer({ id }: { id: string }) {
  const player = useQuery(api.profiles.publicPage, { id })
  if (!player)
    return (
      <p role="status">
        {player === undefined ? 'Loading player…' : 'This player page is private or unavailable.'}
      </p>
    )
  return (
    <>
      <p className={s.label}>Player profile</p>
      <h1>{player.name}</h1>
      <PlayerStats stats={player.stats} />
    </>
  )
}
export default function Player() {
  const { query, isReady } = useRouter()
  return (
    <div className={s.page}>
      <SEO title="Player" path="/player" noindex />
      {isReady &&
        (convex && typeof query.id === 'string' ? (
          <PublicPlayer id={query.id} />
        ) : (
          <p>Player unavailable.</p>
        ))}
    </div>
  )
}
