import { useState } from 'react'
import Link from 'next/link'
import { useUser, SignInButton } from '@clerk/nextjs'
import { useConvexAuth, useMutation, usePaginatedQuery, useQuery } from 'convex/react'
import { ConvexError } from 'convex/values'
import { api } from '../convex/_generated/api'
import { convex } from '../lib/convex'
import { getAllPostsSummary } from '../lib/posts'
import { clearReading } from '../lib/progress'
import { useProgress } from '../lib/useProgress'
import { games, clearGameCache, type Game } from '../lib/gameAccount'
import { PlayerStats, type ProfileData } from '../components/PlayerStats'
import AvatarUpload from '../components/AvatarUpload'
import SEO from '../components/SEO'
import s from '../styles/Profile.module.css'

export function getStaticProps() {
  return {
    props: { titles: Object.fromEntries(getAllPostsSummary().map((p) => [p.slug, p.frontmatter.title])) },
  }
}
type Props = { titles: Record<string, string> }
const problem = (error: unknown) =>
  error instanceof ConvexError ? String(error.data) : 'Something went wrong. Reload and try again.'
const options = {
  avanti: 'Avanti!',
  'rank-and-file': 'Rank & File',
  tetratro: 'Tetratro',
  tornante: 'Tornante best time',
  pantelleria: 'Pantelleria guide and rally',
  reading: 'Reading history',
  all: 'All progress',
}
type Target = keyof typeof options

function Settings({ data }: { data: ProfileData }) {
  const configure = useMutation(api.profiles.configure)
  const [name, setName] = useState(data.name)
  const [listed, setListed] = useState(data.listed)
  const [notifications, setNotifications] = useState(data.notifications)
  const [status, setStatus] = useState('')
  const url = '/player?id=' + data.id
  return (
    <form
      id="notifications"
      className={s.panel}
      onSubmit={async (e) => {
        e.preventDefault()
        setStatus('Saving…')
        try {
          await configure({ name, listed, notifications })
          setStatus('Saved.')
        } catch (err) {
          setStatus(problem(err))
        }
      }}
    >
      <h2>Sharing and emails</h2>
      <label>
        <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} /> Share my
        player profile
      </label>
      <small>
        Anyone with the link can see your player name, stats and achievements. Your comments will link to this
        page.
      </small>
      {listed && (
        <label>
          Player name{' '}
          <input type="text" maxLength={36} required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      {data.listed && data.id && (
        <div className={s.row}>
          <Link href={url}>View public page</Link>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + url)
                setStatus('Link copied.')
              } catch {
                setStatus('Open your public page to copy its address.')
              }
            }}
          >
            Copy link
          </button>
        </div>
      )}
      <label>
        <input
          type="checkbox"
          checked={notifications}
          disabled={!data.emailReady && !notifications}
          onChange={(e) => setNotifications(e.target.checked)}
        />{' '}
        Email me when someone replies to my comments
      </label>
      <small>
        {data.emailReady
          ? 'Sent to your verified account email. Turn this off here at any time.'
          : 'Delivery requires a configured sender and verified email.'}
      </small>
      <div className={s.row}>
        <button className={s.primary} disabled={status === 'Saving…'}>
          Save settings
        </button>
        <small role="status">{status}</small>
      </div>
    </form>
  )
}

function Conversation({ titles, moderate }: { titles: Props['titles']; moderate: boolean }) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.profiles.history,
    { moderate },
    { initialNumItems: 12 },
  )
  const remove = useMutation(api.comments.remove)
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  return (
    <>
      {status === 'Exhausted' && !results.length && <p>No comments yet.</p>}
      {results.map((item) => {
        const slug = item.post.slice(1)
        return (
          <div className={s.item} key={item.id}>
            <small>
              {item.reply ? 'Reply' : 'Comment'} · {new Date(item.time).toLocaleDateString()}
            </small>
            <p>{item.body}</p>
            <div className={s.row}>
              {Object.hasOwn(titles, slug) ? (
                <Link href={'/' + slug + '#comments'}>{titles[slug]}</Link>
              ) : (
                <span>Article unavailable</span>
              )}
              {confirm === item.id ? (
                <>
                  <button onClick={() => setConfirm('')}>Cancel</button>
                  <button
                    className={s.danger}
                    onClick={async () => {
                      try {
                        await remove({ id: item.id })
                        setConfirm('')
                      } catch (e) {
                        setError(problem(e))
                      }
                    }}
                  >
                    Confirm deletion
                  </button>
                </>
              ) : (
                <button onClick={() => setConfirm(item.id)}>Delete</button>
              )}
            </div>
          </div>
        )
      })}
      {error && <p role="alert">{error}</p>}
      {status === 'CanLoadMore' ? (
        <button onClick={() => loadMore(12)}>Show more</button>
      ) : (
        status !== 'Exhausted' && <small>Loading…</small>
      )}
    </>
  )
}

function ResetControls({
  user,
  reset,
}: {
  user?: string
  reset?: (target: Game | 'all') => Promise<unknown>
}) {
  const [target, select] = useState<Target>('avanti')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const synced = target === 'all' || games.includes(target as Game)
  async function erase() {
    setBusy(true)
    setError('')
    try {
      if (synced) {
        if (reset) await reset(target as Game | 'all')
        for (const game of games) if (target === 'all' || target === game) clearGameCache(game, user)
      }
      if (target === 'reading' || target === 'all') clearReading()
      if (target === 'tornante' || target === 'all') localStorage.removeItem('tornante.costaBrava.best')
      if (target === 'pantelleria' || target === 'all') {
        for (const key of Object.keys(localStorage))
          if (
            [
              'pan.guide1',
              'pan.visit1',
              'pan.tutorial',
              'pan.seen',
              'pan.postcards',
              'pan.rally',
              'pan.rallySplits',
            ].includes(key) ||
            key.startsWith('pan.ghost1.')
          )
            localStorage.removeItem(key)
      }
      location.replace('/profile?reset=' + target + '#progress')
    } catch (e) {
      setError(problem(e))
      setBusy(false)
    }
  }
  return (
    <section id="progress" className={s.panel}>
      <h2>Reset progress</h2>
      <p>
        Choose one activity or start over everywhere. Your account, comments and email settings stay intact.
      </p>
      <select
        aria-label="Progress to delete"
        disabled={busy}
        value={target}
        onChange={(e) => {
          select(e.target.value as Target)
          setConfirm(false)
          setError('')
        }}
      >
        {Object.entries(options).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <p>
        {synced && user
          ? 'Deletes the selected synced game saves, scores and game profiles across devices. Rank & File resets also remove your friend list. Separate guest saves are kept.'
          : synced
            ? 'Clears this browser’s guest saves only. Server records linked to guest codes are not erased.'
            : ''}
        {(!synced || target === 'all') &&
          ' Reading history, Tornante and Pantelleria progress are local to this browser.'}
      </p>
      {confirm ? (
        <>
          <strong>Delete {options[target]} progress? This cannot be undone.</strong>
          <div className={s.row}>
            <button disabled={busy} onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button className={s.danger} disabled={busy} onClick={erase}>
              {busy ? 'Deleting…' : 'Yes, delete progress'}
            </button>
          </div>
        </>
      ) : (
        <button className={s.danger} onClick={() => setConfirm(true)}>
          Review deletion
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function Reading({ titles }: Props) {
  const history = useProgress()
  return (
    <section>
      <h2>Reading history</h2>
      <small>Only on this browser, including guest visits.</small>
      {!Object.keys(history).length && <p>No articles opened yet.</p>}
      {Object.entries(history)
        .sort((a, b) => b[1].t - a[1].t)
        .map(([slug, entry]) => (
          <div key={slug} className={s.row}>
            {Object.hasOwn(titles, slug) ? (
              <Link href={'/' + slug}>{titles[slug]}</Link>
            ) : (
              <span>Unlisted article</span>
            )}
            <small>{Math.round(entry.p * 100)}% read</small>
            <button
              aria-label={'Remove ' + (titles[slug] || 'article') + ' from history'}
              onClick={() => clearReading(slug)}
            >
              Remove
            </button>
          </div>
        ))}
    </section>
  )
}

function SignedIn({ titles, user }: { titles: Props['titles']; user: string }) {
  const data = useQuery(api.profiles.mine)
  const reset = useMutation(api.profiles.reset)
  const [moderate, setModerate] = useState(false)
  if (!data) return <p role="status">Loading your profile…</p>
  return (
    <>
      <div className={s.row}>
        <AvatarUpload />
        <h1>{data.name || 'My profile'}</h1>
      </div>
      <PlayerStats stats={data.stats} />
      <Settings data={data} />
      <h2>{moderate ? 'Moderation' : 'My comments'}</h2>
      {data.moderator && (
        <button aria-pressed={moderate} onClick={() => setModerate(!moderate)}>
          {moderate ? 'Show my comments' : 'Moderate all comments'}
        </button>
      )}
      <Conversation key={String(moderate)} titles={titles} moderate={moderate} />
      <Reading titles={titles} />
      <ResetControls user={user} reset={(target) => reset({ target })} />
    </>
  )
}

function Guest({ titles }: Props) {
  return (
    <>
      <h1>My progress</h1>
      <Reading titles={titles} />
      <ResetControls />
    </>
  )
}
function Account({ titles }: Props) {
  const { user, isLoaded } = useUser()
  const auth = useConvexAuth()
  if (!isLoaded) return <p>Loading…</p>
  if (!user)
    return (
      <>
        <SignInButton mode="modal">
          <button className={s.primary}>Sign in to see synced games and comments</button>
        </SignInButton>
        <Guest titles={titles} />
      </>
    )
  if (!auth.isAuthenticated) return <p role="status">Connecting to your account…</p>
  return <SignedIn key={user.id} user={user.id} titles={titles} />
}
export default function Profile({ titles }: Props) {
  return (
    <div className={s.page}>
      <SEO title="My profile" path="/profile" noindex />
      <div className={s.row}>
        <span className={s.label}>Personal library</span>
        <a href="#progress">Manage progress</a>
      </div>
      {convex && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? (
        <Account titles={titles} />
      ) : (
        <Guest titles={titles} />
      )}
    </div>
  )
}
