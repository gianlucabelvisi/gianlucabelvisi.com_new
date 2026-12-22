/**
 * Rank & File: what a shared link says about its sender, read on the server for the link page's meta tags
 * (pages/rank-and-file/[kind]/[id].tsx) and its picture (pages/api/rankfile-card.tsx).
 */
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../convex/_generated/api'
import { levelById } from './levels'
import { cleanAvatar, type AvatarSpec } from './profile'

export type LinkKind = 'c' | 'friend'
export interface LinkPreview {
  name: string
  avatar: AvatarSpec | null
  prestige: number
  /** a challenge: the score to beat, and on what */
  score?: number
  round?: string
}

export const isLink = (kind: unknown, id: unknown): kind is LinkKind =>
  (kind === 'c' || kind === 'friend') && typeof id === 'string' && /^[A-Za-z0-9]{4,16}$/.test(id)

/** Null when the link is unknown or the backend can't be reached in time: the page then shows the game's own card */
export async function linkPreview(kind: LinkKind, id: string): Promise<LinkPreview | null> {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL
  if (!url) return null
  const client = new ConvexHttpClient(url)
  const read = async (): Promise<LinkPreview | null> => {
    if (kind === 'friend') {
      const card = await client.query(api.rankfileSocial.card, { publicId: id })
      return card && { name: card.name, avatar: cleanAvatar(card.avatar), prestige: card.prestige }
    }
    const ch = await client.query(api.rankfileSocial.challenge, { code: id.toUpperCase() })
    return ch?.from
      ? {
          name: ch.from.name, avatar: cleanAvatar(ch.from.avatar), prestige: ch.from.prestige, score: ch.fromScore,
          round: ch.levelId === 'blitz' ? 'One minute of Blitz' : levelById(ch.levelId)?.title ?? 'Chess notation',
        }
      : null
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([read(), new Promise<null>(done => { timer = setTimeout(() => done(null), 3000) })])
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
