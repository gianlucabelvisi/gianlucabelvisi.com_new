/**
 * Rank & File: sharing. The phone's share sheet when there is one, else the clipboard. Links go to
 * /rank-and-file/friend/<public id> (an invite) or /rank-and-file/c/<code> (a challenge): small pages that carry the
 * preview card and hand over to the game as ?friend= or ?c= (pages/rank-and-file/[kind]/[id].tsx).
 */
export type Shared = 'shared' | 'copied' | 'failed'

export async function share(text: string, url?: string): Promise<Shared> {
  const nav = typeof navigator !== 'undefined' ? navigator : null
  if (nav?.share && matchMedia('(hover: none)').matches) {
    try { await nav.share({ text, url }); return 'shared' } catch (e) { if ((e as Error).name === 'AbortError') return 'failed' }
  }
  try { await nav?.clipboard.writeText(url ? `${text}\n${url}` : text); return 'copied' } catch { return 'failed' }
}

const base = () => `${window.location.origin}/rank-and-file`
export const inviteLink = (publicId: string) => `${base()}/friend/${publicId}`
export const challengeLink = (code: string) => `${base()}/c/${code}`
export const gameLink = () => base()

/** The day's number, counted from the Daily's first day */
export const DAILY_EPOCH = '2026-12-01'
export function dailyNumber(day: string): number {
  return Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${DAILY_EPOCH}T12:00:00Z`)) / 86_400_000) + 1
}

/** A row of green and red squares, one per answer, for messages (the board in Wordle-style shares) */
export const gridText = (grid: string) => [...grid].map(c => (c === '1' ? '🟩' : '🟥')).join('')
