import Link from 'next/link'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { SignInButton, useUser } from '@clerk/nextjs'
import { useConvexAuth, useMutation, usePaginatedQuery, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { ConvexError } from 'convex/values'
import { api } from '../convex/_generated/api'
import type { Id } from '../convex/_generated/dataModel'
import { convex } from '../lib/convex'
import AvatarUpload from './AvatarUpload'
import s from './Comments.module.css'

const c = api.comments
type Comment = FunctionReturnType<typeof c.list>['page'][number]
type Sort = 'new' | 'old' | 'top'
const problem = (e: unknown) =>
  e instanceof ConvexError ? String(e.data) : 'Something went wrong. Please try again.'

class DiscussionBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <p role="status">Comments are temporarily unavailable.</p>
    ) : (
      this.props.children
    )
  }
}

export default function Comments({ term }: { term: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (!host.current || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '600px' },
    )
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])
  if (!convex || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return null
  return (
    <div id="comments" ref={host}>
      {visible && (
        <DiscussionBoundary>
          <Discussion post={term} />
        </DiscussionBoundary>
      )}
    </div>
  )
}

function Discussion({ post }: { post: string }) {
  const { user, isLoaded } = useUser()
  const { isAuthenticated } = useConvexAuth()
  const [sort, setSort] = useState<Sort>('new')
  return (
    <section className={s.comments} aria-labelledby="comments-heading">
      <div className={s.bar}>
        <h2 id="comments-heading">Comments</h2>
        <select aria-label="Sort comments" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="new">Newest first</option>
          <option value="top">Most upvoted</option>
          <option value="old">Oldest first</option>
        </select>
      </div>
      {!isLoaded ? null : !user ? (
        <div className={s.invite}>
          <span>Join the conversation</span>
          <SignInButton mode="modal">
            <button className={s.primary}>Sign in to comment</button>
          </SignInButton>
        </div>
      ) : isAuthenticated ? (
        <Composer key={user.id} post={post} done={() => setSort('new')} />
      ) : (
        <small>Connecting to comments…</small>
      )}
      <Thread key={user?.id ?? 'guest'} post={post} sort={sort} />
    </section>
  )
}

function Composer({
  post,
  parent,
  editing,
  done,
  cancel,
}: {
  post: string
  parent?: Id<'comments'>
  editing?: Comment
  done: () => void
  cancel?: () => void
}) {
  const { user } = useUser()
  const saved = useQuery(c.myName)
  const create = useMutation(c.create)
  const edit = useMutation(c.edit)
  const [name, setName] = useState('')
  const [text, setText] = useState(editing?.body ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const label = editing ? 'Save changes' : parent ? 'Post reply' : 'Post comment'
  return (
    <form
      className={s.form}
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy || !user) return
        setBusy(true)
        setError('')
        try {
          if (editing) await edit({ id: editing.id, text })
          else
            await create({
              post,
              parent,
              text,
              name: saved || name,
              avatar: user.hasImage ? user.imageUrl : undefined,
            })
          setText('')
          done()
        } catch (e) {
          setError(problem(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      {!editing && (
        <div className={s.identity}>
          <AvatarUpload />
          {saved ? (
            <strong>{saved}</strong>
          ) : (
            <input
              required
              maxLength={36}
              placeholder="Public display name"
              aria-label="Public display name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </div>
      )}
      <textarea
        aria-label={label}
        required
        maxLength={3000}
        rows={3}
        placeholder={parent ? 'Write a reply…' : 'What do you think?'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className={s.bar}>
        <small>
          {text.length > 2700
            ? 3000 - text.length + ' left'
            : !editing && 'Your name and photo will be public.'}
        </small>
        {cancel && (
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        )}
        <button
          className={s.primary}
          disabled={busy || !text.trim() || saved === undefined || (!editing && !saved && !name.trim())}
        >
          {label}
        </button>
      </div>
      {error && <small role="alert">{error}</small>}
    </form>
  )
}

function Thread({ post, parent, sort }: { post: string; parent?: Id<'comments'>; sort: Sort }) {
  const { results, status, loadMore } = usePaginatedQuery(
    c.list,
    { post, parent, sort },
    { initialNumItems: 12 },
  )
  if (status === 'LoadingFirstPage') return <small role="status">Loading comments…</small>
  return (
    <div className={parent ? s.replies : undefined}>
      {!parent && !results.length && <p className={s.empty}>No comments yet. Be the first to write one.</p>}
      {results.map((item) => (
        <Entry key={item.id} post={post} item={item} root={!parent} />
      ))}
      {status === 'CanLoadMore' && (
        <button className={s.more} onClick={() => loadMore(12)}>
          Show more {parent ? 'replies' : 'comments'}
        </button>
      )}
      {status === 'LoadingMore' && <small role="status">Loading…</small>}
    </div>
  )
}

function Entry({ post, item, root }: { post: string; item: Comment; root: boolean }) {
  const { isAuthenticated } = useConvexAuth()
  const [mode, setMode] = useState<'reply' | 'edit' | 'delete' | null>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const vote = useMutation(c.toggleVote)
  const remove = useMutation(c.remove)
  const close = () => setMode(null)
  const date = new Date(item.time)
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
      close()
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  function action(label: ReactNode, handler: () => void, pressed?: boolean) {
    const button = (
      <button
        type="button"
        disabled={busy}
        aria-pressed={pressed}
        onClick={isAuthenticated ? handler : undefined}
      >
        {label}
      </button>
    )
    return isAuthenticated ? button : <SignInButton mode="modal">{button}</SignInButton>
  }
  return (
    <div className={s.entry}>
      {!item.body ? (
        <small>Comment deleted</small>
      ) : (
        <>
          <div className={s.identity}>
            {item.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                alt=""
                src={item.avatar}
                width="36"
                height="36"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className={s.initial}>{Array.from(item.name)[0]}</span>
            )}
            <strong>{item.publicId ? <Link href={'/player?id='+item.publicId}>{item.name}</Link> : item.name}</strong>
            <time dateTime={date.toISOString()} title={date.toLocaleString()}>
              {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              {item.edited ? ' · edited' : ''}
            </time>
          </div>
          {mode !== 'edit' && <p className={s.body}>{item.body}</p>}
          <div className={s.actions}>
            {item.mine ? (
              <span>↑ {item.votes}</span>
            ) : (
              action(
                <span>↑ Upvote · {item.votes}</span>,
                () => void run(() => vote({ id: item.id })),
                item.voted,
              )
            )}
            {root && action('Reply', () => setMode('reply'))}
            {item.mine && <button onClick={() => setMode('edit')}>Edit</button>}
            {item.canRemove && <button onClick={() => setMode('delete')}>Delete</button>}
          </div>
          {mode === 'delete' && (
            <div className={s.actions}>
              Delete this comment? <button onClick={close}>Cancel</button>
              <button disabled={busy} onClick={() => void run(() => remove({ id: item.id }))}>
                Yes, delete
              </button>
            </div>
          )}
          {error && <small role="alert">{error}</small>}
          {isAuthenticated && (mode === 'reply' || mode === 'edit') && (
            <Composer
              key={mode}
              post={post}
              parent={mode === 'reply' ? item.id : undefined}
              editing={mode === 'edit' ? item : undefined}
              cancel={close}
              done={() => {
                if (mode === 'reply') setOpen(true)
                close()
              }}
            />
          )}
        </>
      )}
      {root && item.replies > 0 && (
        <>
          <button className={s.more} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'Show'} {item.replies} {item.replies === 1 ? 'reply' : 'replies'}
          </button>
          {open && <Thread post={post} parent={item.id} sort="old" />}
        </>
      )}
    </div>
  )
}
