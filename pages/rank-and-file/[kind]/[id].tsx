import { useEffect } from 'react'
import type { GetServerSideProps } from 'next'
import SEO from '../../../components/SEO'
import { isLink, linkPreview, type LinkKind } from '../../../lib/rankfile/linkPreview'

interface Props { title: string; description: string; image: string; path: string; to: string }

/**
 * Where shared Rank & File links land: /rank-and-file/friend/<public id> and /rank-and-file/c/<code>. The page
 * exists for its meta tags, so a chat shows who sent the link and the score to beat; then it opens the game.
 */
export default function RankFileLink({ to, ...meta }: Props) {
  useEffect(() => { window.location.replace(to) }, [to])
  return (
    <main style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: '#fbf1de' }}>
      <SEO {...meta} noindex />
      <a href={to} style={{ color: '#432518', font: '700 1.1rem system-ui, sans-serif' }}>{meta.title}</a>
    </main>
  )
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  const kind = params?.kind, id = params?.id
  if (!isLink(kind, id)) return { notFound: true }
  const p = await linkPreview(kind as LinkKind, id as string)
  if (p) res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400')
  const challenge = p?.score !== undefined
  return {
    props: {
      title: challenge ? `${p.name} scored ${p.score!.toLocaleString('en-GB')}. Can you beat it?` : p ? `${p.name} invites you to Rank & File` : 'Rank & File',
      description: challenge
        ? `${p.round}: the same chess notation prompts, ten seconds each. No account needed.`
        : 'Learn to read chess on a 3D board, then race each other in the Daily, Blitz and the league.',
      image: p ? `/api/rankfile-card?kind=${kind}&id=${id}` : '/rankfile/og.jpg',
      path: `/rank-and-file/${kind}/${id}`,
      to: `/rank-and-file?${kind}=${id}`,
    },
  }
}
