import { useState } from 'react'
import { FAMOUS, fetchGames, fetchLichessGame, lichessId, readGame, type FamousGame, type OwnGame, type Site } from '../../lib/rankfile/games'
import { loadOwnGames, loadUsername, saveOwnGames, saveUsername } from '../../lib/rankfile/storage'
import { levelStat, type Profile } from '../../lib/rankfile/profile'
import { sfx } from '../../lib/rankfile/audio'
import Icon from './Icons'
import styles from './RankFile.module.css'

export type GamesTab = 'famous' | 'mine'
export const famousKey = (id: string) => `game:${id}`
export const OWN_KEY = 'game:mine'

/** One of the player's games: who played, and which side to practise */
function OwnRow({ game, onPlay, onForget }: { game: OwnGame; onPlay: (g: OwnGame) => void; onForget?: () => void }) {
  const [side, setSide] = useState(game.side)
  return (
    <li className={styles.gameRow}>
      <div className={styles.gameNames}>
        <b>{game.white} – {game.black}</b>
        <small>{[game.result, game.date, `${Math.ceil(game.moves.split(' ').length / 2)} moves`].filter(Boolean).join(' · ')}</small>
      </div>
      <div className={styles.sides} role="group" aria-label="Your side">
        <button data-on={side === 'w' ? '1' : undefined} aria-pressed={side === 'w'} onClick={() => setSide('w')}><i className={styles.sideDot} aria-hidden="true" />White</button>
        <button data-on={side === 'b' ? '1' : undefined} aria-pressed={side === 'b'} onClick={() => setSide('b')}><i className={styles.sideDot} data-dark="" aria-hidden="true" />Black</button>
      </div>
      <button className={`${styles.btn} ${styles.btnSmall}`} onClick={() => onPlay({ ...game, side })}>Practise</button>
      {onForget && <button className={styles.removeBtn} onClick={onForget} aria-label={`Remove ${game.white} – ${game.black}`}><Icon name="close" /></button>}
    </li>
  )
}

function Mine({ onPlay }: { onPlay: (g: OwnGame) => void }) {
  const [saved, setSaved] = useState(loadOwnGames)
  const [who, setWho] = useState(loadUsername)
  const [found, setFound] = useState<OwnGame[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ at: 'find' | 'paste'; text: string } | null>(null)

  const keep = (g: OwnGame) => {
    const next = [g, ...saved.filter(o => o.id !== g.id)].slice(0, 12)
    setSaved(next)
    saveOwnGames(next)
  }
  const start = (g: OwnGame) => { keep(g); onPlay(g) }
  const find = async () => {
    if (busy || !who.name.trim()) return
    setBusy(true); setProblem(null); setFound([])
    saveUsername(who)
    const r = await fetchGames(who.site, who.name)
    if (typeof r === 'string') setProblem({ at: 'find', text: r }); else setFound(r)
    setBusy(false)
  }
  const add = async () => {
    if (busy) return
    setBusy(true); setProblem(null)
    const link = lichessId(text)
    const r = /chess\.com\/\S*game/.test(text) && !text.includes('1.')
      ? 'Chess.com links can’t be opened from here. Use your username above, or paste the PGN from the game’s share menu.'
      : link ? await fetchLichessGame(link) : readGame(text, who.name)
    if (typeof r === 'string') setProblem({ at: 'paste', text: r })
    else { keep(r); setText(''); sfx('ok', 1) }
    setBusy(false)
  }
  const site = (id: Site, label: string) => (
    <button type="button" data-on={who.site === id ? '1' : undefined} aria-pressed={who.site === id} onClick={() => setWho({ ...who, site: id })}>{label}</button>
  )

  return (
    <>
      <section className={styles.card}>
        <h3>Find your latest games</h3>
        <form className={styles.findRow} onSubmit={e => { e.preventDefault(); void find() }}>
          <div className={styles.sides} role="group" aria-label="Site">{site('lichess', 'Lichess')}{site('chesscom', 'Chess.com')}</div>
          <input className={styles.input} value={who.name} onChange={e => setWho({ ...who, name: e.target.value })} placeholder="Your username there" aria-label="Username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <button className={styles.btnGhost} type="submit" disabled={busy || !who.name.trim()}>{busy ? 'Looking…' : 'Find games'}</button>
        </form>
        {problem?.at === 'find' && <p role="alert">{problem.text}</p>}
        {found.length > 0 && <ul className={styles.gameList}>{found.map(g => <OwnRow key={g.id} game={g} onPlay={start} />)}</ul>}
      </section>
      <section className={styles.card}>
        <h3>Or paste one</h3>
        <form className={styles.pasteForm} onSubmit={e => { e.preventDefault(); void add() }}>
          <textarea className={styles.input} rows={4} value={text} onChange={e => setText(e.target.value)} aria-label="Game to add" placeholder="A Lichess link, a PGN, or just the moves: 1. e4 e5 2. Nf3…" spellCheck={false} />
          <button className={styles.btnGhost} type="submit" disabled={busy || !text.trim()}>Add game</button>
        </form>
        {problem?.at === 'paste' && <p role="alert">{problem.text}</p>}
      </section>
      {saved.length > 0 && (
        <section className={styles.card}>
          <h3>Your games</h3>
          <ul className={styles.gameList}>
            {saved.map(g => <OwnRow key={g.id} game={g} onPlay={start} onForget={() => { const next = saved.filter(o => o.id !== g.id); setSaved(next); saveOwnGames(next) }} />)}
          </ul>
          <p className={styles.dim}>Kept in this browser. Each round picks twelve moves worth writing, leaning on the kinds you get wrong.</p>
        </section>
      )}
    </>
  )
}

/** The Game room: famous games to replay move by move, and lessons from the player's own games */
export default function Games({ profile, initial = 'famous', onBack, onFamous, onOwn }: {
  profile: Profile
  initial?: GamesTab
  onBack: () => void
  onFamous: (g: FamousGame) => void
  onOwn: (g: OwnGame) => void
}) {
  const [tab, setTab] = useState<GamesTab>(initial)
  return (
    <div className={`${styles.social} ${styles.enter}`}>
      <div className={styles.statsHead}>
        <button className={styles.iconBtn} onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <h1>Game room</h1>
      </div>
      <div className={styles.tabs} data-n="2" role="tablist">
        <button role="tab" aria-selected={tab === 'famous'} data-on={tab === 'famous' ? '1' : undefined} onClick={() => setTab('famous')}><Icon name="book" /> Famous games</button>
        <button role="tab" aria-selected={tab === 'mine'} data-on={tab === 'mine' ? '1' : undefined} onClick={() => setTab('mine')}><Icon name="pawn" /> Your games</button>
      </div>
      {tab === 'mine' ? <Mine onPlay={onOwn} /> : (
        <>
          <p className={styles.roomIntro}>Take the winner’s side. Read a move and play it, or watch it and write it down.</p>
          <ul className={styles.famous}>
            {FAMOUS.map(g => {
              const { stars } = levelStat(profile, famousKey(g.id))
              return (
                <li key={g.id} className={styles.card}>
                  <p className={styles.kicker}>{g.place}, {g.year}</p>
                  <h3>{g.title}</h3>
                  <p className={styles.gamePlayers}><i className={styles.sideDot} role="img" aria-label="White" />{g.white}<br /><i className={styles.sideDot} data-dark="" role="img" aria-label="Black" />{g.black}</p>
                  <p>{g.blurb}</p>
                  <div className={styles.famousFoot}>
                    <span className={styles.levelStars} aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map(k => <Icon key={k} name="star" className={k <= stars ? styles.starOn : styles.starOff} />)}</span>
                    <button className={`${styles.btn} ${styles.btnSmall}`} onClick={() => onFamous(g)} aria-label={`${stars ? 'Replay' : 'Play'} ${g.title}`}>{stars ? 'Replay' : 'Play'}</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
