import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Board, Ranked } from '../../lib/rankfile/sync'
import { addFriend, fetchInbox, fetchWorld, fetchFriends, fetchLeague, fetchScores, hasBackend, removeFriend, type BoardRow, type Card, type Challenge, type Inbox, type League } from '../../lib/rankfile/sync'
import { inviteLink, share, dailyNumber } from '../../lib/rankfile/share'
import { roman } from './Crest'
import PlayerPortrait from './PlayerPortrait'
import { cleanAvatar } from '../../lib/rankfile/profile'
import { levelById } from '../../lib/rankfile/levels'
import Icon, { type IconName } from './Icons'
import styles from './RankFile.module.css'

export type SocialTab = 'world' | 'league' | 'friends' | 'daily' | 'blitz'
const TABS: { id: SocialTab; label: string; icon: IconName }[] = [
  { id: 'world', label: 'World', icon: 'globe' },
  { id: 'league', label: 'League', icon: 'trophy' },
  { id: 'friends', label: 'Friends', icon: 'users' },
  { id: 'daily', label: 'Daily', icon: 'calendar' },
  { id: 'blitz', label: 'Blitz', icon: 'timer' },
]

const fmtMs = (ms: number) => `${(ms / 1000).toFixed(1)}s`

/** One line of a board: place, avatar, name, and whatever the board counts */
function Row({ rank, card, me, children }: { rank: number; card: Ranked['card']; me: boolean; children: React.ReactNode }) {
  const avatar = useMemo(() => cleanAvatar(card.avatar), [card.avatar])
  return (
    <li className={styles.rankRow} data-me={me ? '1' : undefined} data-top={rank <= 3 ? String(rank) : undefined}>
      <b>{rank}</b>
      <PlayerPortrait spec={avatar} size={44} prestige={card.prestige} lazy />
      <span className={styles.rankName}>
        <span>{card.name}{me ? ' (you)' : ''}</span>
        <small>{card.prestige ? `Prestige ${roman(card.prestige)} · ` : ''}{card.streak} day streak</small>
      </span>
      {children}
    </li>
  )
}

function World({ publicId }: { publicId: string | null }) {
  const [cards, setCards] = useState<Ranked['card'][]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [state, setState] = useState<'loading' | 'more' | 'done' | 'error'>('loading')
  useEffect(() => {
    if (state !== 'loading') return
    let cancelled = false
    void fetchWorld(cursor).then(result => {
      if (cancelled) return
      if (!result) return setState('error')
      setCards(prev => {
        const seen = new Set(prev.map(c => c.publicId))
        return [...prev, ...result.cards.filter(c => !seen.has(c.publicId))]
      })
      setCursor(result.cursor)
      setState(result.cursor ? 'more' : 'done')
    })
    return () => { cancelled = true }
  }, [cursor, state])
  return (
    <section className={styles.card}>
      <div className={styles.boardHead}><h3>World leaderboard</h3><span className={styles.dim}>All players · lifetime XP</span></div>
      <ol className={styles.board2}>
        {cards.map((card, i) => (
          <Row key={card.publicId} rank={i + 1} card={card} me={card.publicId === publicId}>
            <span className={styles.rankScore}>{card.xp.toLocaleString('en-GB')}<small>XP</small></span>
          </Row>
        ))}
      </ol>
      {state === 'done' && !cards.length && <p>No public players yet.</p>}
      {state === 'loading' && <p role="status">Loading…</p>}
      {state === 'error' && <p role="alert">Couldn’t load the standings.</p>}
      {(state === 'more' || state === 'error') && <button className={styles.btnGhost} onClick={() => setState('loading')}>{state === 'more' ? 'Show more players' : 'Retry'}</button>}
    </section>
  )
}

const when = (at: number) => { const d = Math.floor((Date.now() - at) / 864e5); return d < 1 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago` }
const roundName = (id: string) => (id === 'blitz' ? 'Blitz' : levelById(id)?.title ?? 'A lesson')

/** Rounds friends have sent, and how the ones you sent went */
function Rounds({ inbox, onPlay, onDuel }: { inbox: Inbox; onPlay: (c: Challenge) => void; onDuel: (to: Card, levelId: string) => void }) {
  if (!inbox.waiting.length && !inbox.sent.length) return null
  return (
    <section className={styles.card}>
      <h3>Rounds between friends</h3>
      <ul className={styles.gameList}>
        {inbox.waiting.map(c => (
          <li key={c.code} className={styles.gameRow} data-new="">
            <PlayerPortrait spec={cleanAvatar(c.from.avatar)} size={40} prestige={c.from.prestige} lazy />
            <div className={styles.gameNames}><b>{c.from.name} scored {c.fromScore.toLocaleString('en-GB')}</b><small>{roundName(c.levelId)} · {when(c.at)}</small></div>
            <button className={`${styles.btn} ${styles.btnSmall}`} onClick={() => onPlay(c)}>Play</button>
          </li>
        ))}
        {inbox.sent.map(c => (
          <li key={c.code} className={styles.gameRow}>
            <PlayerPortrait spec={cleanAvatar(c.to.avatar)} size={40} prestige={c.to.prestige} lazy />
            <div className={styles.gameNames}>
              <b>{c.theirs === null ? `Waiting for ${c.to.name}` : c.mine > c.theirs ? `You beat ${c.to.name}` : c.mine < c.theirs ? `${c.to.name} beat you` : `A draw with ${c.to.name}`}</b>
              <small>{roundName(c.levelId)} · {c.mine.toLocaleString('en-GB')}{c.theirs !== null && ` to ${c.theirs.toLocaleString('en-GB')}`} · {when(c.at)}</small>
            </div>
            {c.theirs !== null && <button className={styles.btnGhost} onClick={() => onDuel(c.to, c.levelId)}>Rematch</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Grid({ grid }: { grid: string }) {
  return <span className={styles.grid10} aria-hidden="true">{[...grid.slice(0, 10)].map((c, k) => <i key={k} data-ok={c === '1' ? '1' : undefined} />)}</span>
}

/**
 * Friends and leaderboards: this week's XP league, your friends (and the invite link), today's Daily
 * and this week's Blitz boards. Everything is read once per visit; the boards are not live.
 */
export default function Social({ player, publicId, week, today, initial = 'league', onBack, onPlayDaily, onPlayBlitz, onPlayRound, onDuel, dailyPlayed }: {
  player: string
  publicId: string | null
  week: string
  today: string
  initial?: SocialTab
  onBack: () => void
  onPlayDaily: () => void
  onPlayBlitz: () => void
  /** play a round a friend sent */
  onPlayRound: (c: Challenge) => void
  /** play a new round to send to this friend */
  onDuel: (to: Card, levelId: string) => void
  dailyPlayed: boolean
}) {
  const [tab, setTab] = useState<SocialTab>(initial)
  const [friendsOnly, setFriendsOnly] = useState(false)
  const [league, setLeague] = useState<League | null | 'loading'>('loading')
  const [friends, setFriends] = useState<Ranked[] | null | 'loading'>('loading')
  const [board, setBoard] = useState<Board | null | 'loading'>('loading')
  const [shared, setShared] = useState<string | null>(null)
  const online = hasBackend()
  const [code, setCode] = useState('')
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')

  const [inbox, setInbox] = useState<Inbox | null>(null)
  const loadFriends = useCallback(() => Promise.all([
    fetchFriends(player, week).then(setFriends),
    fetchInbox(player).then(setInbox),
  ]), [player, week])
  // each fetch resolves into its own state; 'loading' is set by whatever changed the tab or filter
  useEffect(() => {
    if (tab === 'league') void fetchLeague(week, player).then(setLeague)
    if (tab === 'friends') void loadFriends()
    if (tab === 'daily' || tab === 'blitz') void fetchScores(tab, tab === 'daily' ? today : week, player, friendsOnly).then(setBoard)
  }, [tab, week, today, player, friendsOnly, loadFriends])
  const pickTab = (t: SocialTab) => { if (t === tab) return; setBoard('loading'); setTab(t) }
  const pickFilter = (f: boolean) => { if (f === friendsOnly) return; setBoard('loading'); setFriendsOnly(f) }

  const invite = async () => {
    if (!publicId) return
    const r = await share('Learn to read chess notation with me on Rank & File. Add me as a friend:', inviteLink(publicId))
    setShared(r === 'copied' ? 'Link copied. Send it to a friend!' : r === 'shared' ? 'Sent!' : 'Couldn’t share: copy the link instead.')
    setTimeout(() => setShared(null), 2500)
  }
  const unfriend = async (id: string) => {
    await removeFriend(player, id)
    await loadFriends()
  }

  const loading = <p className={styles.empty}>Loading…</p>
  const offline = (
    <div className={styles.empty}><Icon name="cloudOff" /><span>Leaderboards need the online backend, and it can’t be reached right now.</span></div>
  )

  const scoreBoard = (b: Board | null | 'loading', unit: string) => {
    if (b === 'loading') return loading
    if (!b) return offline
    if (!b.top.length) return <div className={styles.empty}><Icon name="trophy" /><span>No scores yet{friendsOnly ? ' among your friends' : ''}. Be the first!</span></div>
    const rows: BoardRow[] = b.me && !b.top.some(r => r.me) ? [...b.top, b.me] : b.top
    return (
      <ol className={styles.board2}>
        {rows.map(r => (
          <Row key={r.card.publicId} rank={r.rank} card={r.card} me={r.me}>
            <span className={styles.rankScore}>{r.score.toLocaleString('en-GB')}<small>{tab === 'daily' ? <Grid grid={r.grid} /> : `${r.ok} right`} · {fmtMs(r.ms)}</small></span>
          </Row>
        ))}
        <p className={styles.dim} style={{ textAlign: 'center' }}>{b.total} {unit}</p>
      </ol>
    )
  }

  return (
    <div className={`${styles.social} ${styles.enter}`}>
      <div className={styles.statsHead}>
        <button className={styles.iconBtn} onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <h1>Friends &amp; leaderboards</h1>
      </div>
      <div className={styles.tabs} role="tablist">
        {TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} data-on={tab === t.id ? '1' : undefined} onClick={event => {
              event.currentTarget.closest('.' + styles.game)?.scrollTo(0, 0)
              pickTab(t.id)
            }}><Icon name={t.icon} /> {t.label}</button>)}
      </div>

      {!online ? offline : tab === 'world' ? <World publicId={publicId} /> : tab === 'league' ? (
        <section className={styles.card}>
          <div className={styles.boardHead}>
            <h3>This week’s league</h3>
            <span className={styles.dim}>XP earned since Monday · {week.replace('-W', ', week ')}</span>
          </div>
          {league === 'loading' ? loading : !league ? offline : !league.top.length
            ? <div className={styles.empty}><Icon name="trophy" /><span>Nobody has earned XP this week yet.</span></div>
            : (
              <ol className={styles.board2}>
                {(league.me && !league.top.some(r => r.me) ? [...league.top, league.me] : league.top).map(r => (
                  <Row key={r.card.publicId} rank={r.rank} card={r.card} me={r.me}>
                    <span className={styles.rankScore}>{r.card.weekXp.toLocaleString('en-GB')}<small>XP</small></span>
                  </Row>
                ))}
                <p className={styles.dim} style={{ textAlign: 'center' }}>{league.players} player{league.players === 1 ? '' : 's'} this week</p>
              </ol>
            )}
        </section>
      ) : tab === 'friends' ? (
        <>
          {inbox && <Rounds inbox={inbox} onPlay={onPlayRound} onDuel={onDuel} />}
          <section className={styles.invite}>
            <h3><Icon name="userPlus" /> Invite a friend</h3>
            <p className={styles.dim}>Send them your link. When they open it you become friends, and you can race each other on the Daily, in Blitz and with challenges.</p>
            {publicId ? (
              <div className={styles.codeRow}>
                <span className={styles.linkBox}>{inviteLink(publicId)}</span>
                <button className={`${styles.btn} ${styles.btnSmall}`} style={{ ['--unit' as string]: 'var(--rf-sky)', ['--unitShade' as string]: 'var(--rf-skyShade)' }} onClick={invite}><Icon name="share" /> Share</button>
              </div>
            ) : <p className={styles.dim}>Your invite link appears once your progress has synced.</p>}
            {publicId && <p>Your friend code · <code>{publicId}</code></p>}
            <form className={styles.codeRow} onSubmit={async e => {
              e.preventDefault()
              if (adding || !/^[A-Z0-9]{8}$/.test(code)) return
              setAdding(true)
              const result = await addFriend(player, code)
              if (result?.ok) {
                setNotice(`You and ${result.card?.name ?? 'this player'} are friends.`)
                setCode('')
                await loadFriends()
              } else setNotice(result?.reason ?? 'Couldn’t connect. Try again.')
              setAdding(false)
            }}>
              <input aria-label="Friend code" className={styles.input} placeholder="8-character friend code" value={code}
                onChange={e => setCode(e.target.value.trim().toUpperCase())} />
              <button className={styles.btnGhost} disabled={adding || !/^[A-Z0-9]{8}$/.test(code)}>Add friend</button>
            </form>
            <span role="status">{notice}</span>
            {shared && <p className={styles.goalHit}>{shared}</p>}
          </section>
          <section className={styles.card}>
            <div className={styles.boardHead}><h3>Your friends this week</h3><span className={styles.dim}>by XP since Monday</span></div>
            {friends === 'loading' ? loading : !friends ? offline : friends.length <= 1
              ? <div className={styles.empty}><Icon name="users" /><span>No friends yet. Share your link: it’s more fun with a rival.</span></div>
              : (
                <ol className={styles.board2}>
                  {friends.map(r => (
                    <Row key={r.card.publicId} rank={r.rank} card={r.card} me={r.me}>
                      <span className={styles.rankEnd}>
                        {!r.me && <button className={styles.duelBtn} onClick={() => onDuel(r.card, 'blitz')} aria-label={`Challenge ${r.card.name} to a Blitz`}><Icon name="swords" /></button>}
                        <span className={styles.rankScore}>
                        {r.card.weekXp.toLocaleString('en-GB')}<small>XP{!r.me && <> · <button className={styles.removeBtn} onClick={() => unfriend(r.card.publicId)} aria-label={`Remove ${r.card.name}`}>remove</button></>}</small>
                      </span>
                      </span>
                    </Row>
                  ))}
                </ol>
              )}
          </section>
        </>
      ) : (
        <section className={styles.card}>
          <div className={styles.boardHead}>
            <h3>{tab === 'daily' ? `Daily #${dailyNumber(today)}` : `Blitz · week ${week.slice(6)}`}</h3>
            <div className={styles.seg}>
              <button data-on={!friendsOnly ? '1' : undefined} onClick={() => pickFilter(false)}><Icon name="globe" /> Everyone</button>
              <button data-on={friendsOnly ? '1' : undefined} onClick={() => pickFilter(true)}><Icon name="users" /> Friends</button>
            </div>
          </div>
          <p className={styles.dim}>
            {tab === 'daily'
              ? 'The same ten prompts for everyone today. Only your first go counts.'
              : 'One minute, as many as you can. Your best score this week counts.'}
          </p>
          {tab === 'daily' && !dailyPlayed && <button className={`${styles.btn}`} style={{ ['--unit' as string]: 'var(--rf-sun)', ['--unitShade' as string]: 'var(--rf-sunShade)' }} onClick={onPlayDaily}>Play today’s Daily</button>}
          {tab === 'blitz' && <button className={styles.btn} style={{ ['--unit' as string]: 'var(--rf-pink)', ['--unitShade' as string]: 'var(--rf-pinkShade)' }} onClick={onPlayBlitz}>Play Blitz</button>}
          {scoreBoard(board, tab === 'daily' ? 'players today' : 'players this week')}
        </section>
      )}
    </div>
  )
}
