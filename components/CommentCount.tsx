import { useQuery } from 'convex/react'
import { FiMessageCircle } from 'react-icons/fi'
import { api } from '../convex/_generated/api'
import { convex } from '../lib/convex'

export default function CommentCount(props: { post: string; header?: boolean }) {
  return convex && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? <Count {...props} /> : null
}

function Count({ post, header }: { post: string; header?: boolean }) {
  // Identical subscriptions across the shelves share one Convex query.
  const totals = useQuery(api.comments.counts, {})
  if (!totals) return null
  const n = totals.find((t) => t.post === post)?.count ?? 0
  const label = n + ' ' + (n === 1 ? 'comment' : 'comments')
  const badge = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} aria-label={label}>
      <FiMessageCircle aria-hidden />
      {n}
    </span>
  )
  return header ? (
    <a href="#comments" aria-label={label} style={{ color: 'inherit' }}>
      {' '}
      {badge}
    </a>
  ) : (
    <span> · {badge}</span>
  )
}
