import { gameStorage } from '../../lib/gameStorage'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { chaptersIn, examText, gradeExam, makeExam, required } from '../../lib/avanti/exam'
import { FiBarChart2, FiRepeat, FiVolume2, FiSquare, FiMap, FiAward, FiArrowRight, FiX, FiSettings, FiMenu, FiLock, FiCheck, FiBookOpen, FiEdit3, FiInfo, FiStar, FiZap, FiMusic, FiVolumeX, FiCloud, FiCloudOff, FiRefreshCw, FiCopy } from 'react-icons/fi'
import { Listen, useVoice } from './Listen'
import { sentence } from '../../lib/avanti/voice'
import { buildText, builds, sameWords, tiles, type Build } from '../../lib/avanti/build'
import { canReview, clearMisses, loadMisses, makeReview, noteAnswer, reviewText, type ReviewItem } from '../../lib/avanti/ripasso'
import { PAIRS, review, situations } from '../../lib/avanti/practice'
import { CHAPTERS } from '../../lib/avanti/lessons'
import {
  LANGS, UI, UNITS, chapterSteps, isItem, lessonCards, shuffled, starsFor, tx, unitOf,
  type Block, type Card, type Cell, type Chapter, type Lang, type Question, type Step, type Txt,
} from '../../lib/avanti/course'
import {
  addXp, chapterDone, chapterStars, currentChapter, finishLesson, finishSet, isUnlocked, loadProgress, mergeProgress, resetProgress, sameProgress, saveProgress, stepsDone, streak, touch,
  type Progress,
} from '../../lib/avanti/progress'
import { hasBackend, parseCode, playerCode, pullCrowd, pullProgress, pushProgress, setPlayerCode, showCode, type Neighbour, type SyncStatus } from '../../lib/avanti/sync'
import type { AvatarSpec } from '../../lib/avanti/avatar'
import type { Pose } from '../../lib/avanti/avatar3d'
import { buzz, setMusic, setScene, setSfx, sfx, unlockAudio } from '../../lib/avanti/audio'
import { Avatar3D, AvatarMaker, Portrait, Welcome, type AdoptResult } from './Avatar'
import { panelSrc, Scenery } from './Scenery'
import { Piazza, Traveller, mySpot, type Person, type Script } from './Crowd'
import { Title } from './Title'
import { Leaders } from './Leaders'
import { Confetti } from './Confetti'
import { CAT, WHY, WORDS, forms } from '../../lib/avanti/machine'
import { LOCALS } from '../../lib/avanti/locals'
import styles from './Avanti.module.css'

const byN = (n: number) => CHAPTERS[n - 1]
const BY_ID = new Map(CHAPTERS.map(c => [c.id, c]))
const html = (s: string) => ({ __html: s })
/** Unit numbers the Roman way, as on a plaque */
const ROMAN: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
const roman = (n: number) => { let s = '', left = n; for (const [v, r] of ROMAN) while (left >= v) { s += r; left -= v } return s }
const unitVars = (n: number) => ({ ['--unit' as string]: unitOf(n).color, ['--unitShade' as string]: unitOf(n).shade, ['--view' as string]: `url(/avanti/avanti-${unitOf(n).scene}.webp)` })

type Sheet = { kind: 'cities' | 'exam' | 'leaders'; n: number } | { kind: 'chapter'; n: number } | { kind: 'locked'; n: number } | { kind: 'settings' } | null
type Screen = { name: 'map' } | { name: 'play'; n: number; step: Step; exam?: ReturnType<typeof makeExam>; deck?: ReviewItem[]; key: number } | { name: 'avatar' }
let keySeq = 0

/* ------------------------------------------------------------------ text pieces */

/** An Italian line: tap it to show the translation under it (or always, with "show translations") */
function Line({ it, tr, lang, always }: { it: Txt; tr?: Txt; lang: Lang; always: boolean }) {
  const [open, setOpen] = useState(false)
  const t = tx(tr, lang)
  if (!t) return <span dangerouslySetInnerHTML={html(tx(it, lang))} />
  const shown = always || open
  return (
    <span className={styles.spoken}>
      <button type="button" className={styles.line} data-open={shown || undefined} aria-expanded={shown} onClick={() => { sfx('tap'); setOpen(o => !o) }}>
        <span className={styles.lineIt} dangerouslySetInnerHTML={html(tx(it, lang))} />
        {shown && <span className={styles.lineTr} dangerouslySetInnerHTML={html(t)} />}
      </button>
      {typeof it === 'string' && <Listen text={it} lang={lang} />}
    </span>
  )
}

function CellView({ c, lang }: { c: Cell; lang: Lang }) {
  if (isItem(c)) return <><span dangerouslySetInnerHTML={html(tx(c.it, lang))} />{c.tr && <small className={styles.cellTr} dangerouslySetInnerHTML={html(tx(c.tr, lang))} />}</>
  return <span dangerouslySetInnerHTML={html(tx(c, lang))} />
}

function Machine({ lang }: { lang: Lang }) {
  const [i, setI] = useState(0)
  const [s, , g, tr] = WORDS[i]
  return (
    <div className={styles.machine}>
      <p className={styles.kicker}>{UI[lang].machine}</p>
      <div className={styles.chips}>
        {WORDS.map((w, k) => <button key={w[0]} type="button" className={styles.chip} aria-pressed={k === i} onClick={() => { sfx('select'); setI(k) }}>{w[0]}</button>)}
      </div>
      <div className={styles.machineOut}>
        {forms(WORDS[i]).map(([label, w], k) => (
          <div key={k}><small>{label}</small><span className={styles.machineWord}><b key={w}>{w}</b><Listen text={w} lang={lang} /></span></div>
        ))}
      </div>
      <p className={styles.dim}><b>{s}</b> = {tr[lang]} · {WHY[CAT(s, g)][lang]}</p>
    </div>
  )
}

function BlockView({ b, lang, always, pronunciation }: { pronunciation: boolean; b: Block; lang: Lang; always: boolean }) {
  switch (b.k) {
    case 'p': return <p className={styles.para}><Line it={b.it} tr={b.tr} lang={lang} always={always} /></p>
    case 'h': return <h3 className={styles.cardTitle}><Line it={b.it} tr={b.tr} lang={lang} always={always} /></h3>
    case 'ex': return (
      <div className={styles.examples}>
        <p className={styles.kicker}>Esempi</p>
        {b.items.map((x, i) => <Line key={i} it={x.it} tr={x.tr} lang={lang} always={always} />)}
      </div>
    )
    case 'nb': return (
      <div className={styles.nb}>
        <p className={styles.kicker}>Nota bene</p>
        <ul>{b.items.map((x, i) => <li key={i}><Line it={x.it} tr={x.tr} lang={lang} always={always} /></li>)}</ul>
      </div>
    )
    case 'tip': return <div className={styles.tip}><FiInfo aria-hidden="true" /><p dangerouslySetInnerHTML={html(tx(b.tr, lang))} /></div>
    case 'tab': return (
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr>{b.head.map((h, i) => <th key={i}><CellView c={h} lang={lang} /></th>)}</tr></thead>
          <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><CellView c={c} lang={lang} />
            {pronunciation && j > 0 && <Listen text={tx(isItem(c) ? c.it : c, lang)} lang={lang} />}
          </td>)}</tr>)}</tbody>
        </table>
      </div>
    )
    case 'machine': return <Machine lang={lang} />
  }
}

/* ------------------------------------------------------------------ the player */

type Item = { t: 'card'; card: Card; idx: number; total: number } | { t: 'q'; q: Question; key: string; source?: number; prompt?: Txt; quick?: boolean; retry?: boolean }
  | { t: 'build'; b: Build; key: string; source?: number; quick?: boolean; retry?: boolean }

/** The lesson: its cards, with something to do after every second card and at the end: a quick check from the chapter's exercises or a sentence to build by ear */
function lessonItems(c: Chapter): Item[] {
  const cards = lessonCards(c)
  const pool = c.sets.flatMap((s, si) => s.q.map((q, qi) => ({ q, key: `${c.id}-${si}-${qi}` })))
  const out: Item[] = []
  let k = 0
  const quick = () => { if (!pool.length) return; const pick = pool[(k * 5 + 1) % pool.length]; k++; out.push({ t: 'q', q: pick.q, key: pick.key, quick: true }) }
  const byEar = builds(c)
  let heard = 0
  const listen = () => { const b = byEar[heard++]; if (b) out.push({ t: 'build', b, key: `${c.id}-b${heard}`, quick: true }); return !!b }
  cards.forEach((card, i) => {
    out.push({ t: 'card', card, idx: i, total: cards.length })
    if (i % 2 === 1 && i < cards.length - 1 && !(i % 4 === 3 && listen())) quick()
  })
  quick()
  listen()
  const unit = unitOf(c.n)
  const situation = situations[unit.scene]
  if (unit.from === c.n && situation) out.push({ t: 'q', ...situation, key: unit.scene, quick: true })
  return out
}

/** Hear a sentence and put it together from word tiles. The clip plays by itself when the card opens. */
function Builder({ b, lang, picked, onPick, checked, ok }: { b: Build; lang: Lang; picked: number[]; onPick: (p: number[]) => void; checked: boolean; ok: boolean }) {
  const all = useMemo(() => tiles(b), [b])
  const x = buildText[lang]
  const voice = useVoice(b.it)
  const first = useRef(voice.toggle)
  useEffect(() => { const timer = setTimeout(() => first.current(), 350); return () => clearTimeout(timer) }, [])
  return (
    <div className={styles.builder}>
      <div className={styles.hear}>
        <button type="button" className={styles.hearBtn} aria-pressed={voice.playing} onClick={voice.toggle} aria-label={x.title}>
          {voice.playing ? <FiSquare /> : <FiVolume2 />}{voice.slowNext && !voice.playing && <small aria-hidden="true">🐢</small>}
        </button>
        {b.tr && <p>{tx(b.tr, lang).replace(/<[^>]*>/g, '')}</p>}
      </div>
      <div className={styles.built} role="group" aria-label={x.clear} data-state={checked ? (ok ? 'ok' : 'bad') : undefined}>
        {picked.map((k, i) => (
          <button key={k} type="button" className={styles.tile} disabled={checked} onClick={() => { sfx('tap'); onPick(picked.filter((_, j) => j !== i)) }}>{all[k]}</button>
        ))}
      </div>
      <div className={styles.tiles}>
        {all.map((w, k) => (
          <button key={k} type="button" className={styles.tile} disabled={checked || picked.includes(k)} data-used={picked.includes(k) || undefined}
            onClick={() => { sfx('select'); onPick([...picked, k]) }}>{w}</button>
        ))}
      </div>
    </div>
  )
}

interface Result { kind: 'lesson' | 'set'; first: number; total: number; xp: number }

function Player({ exam, deck, chapter, step, lang, always, avatar, name, onQuit, onFinish, onNext, hasNext, nextLabel }: {
  exam?: ReturnType<typeof makeExam>; deck?: ReviewItem[]; chapter: Chapter; step: Step; lang: Lang; always: boolean; avatar: AvatarSpec; name: string
  onQuit: (passed?: boolean) => void; onFinish: (r: Result) => void; onNext: (failed: boolean) => void; hasNext: boolean
  /** The next button's label when it leads on to the map (the chapter is finished) */
  nextLabel?: string
}) {
  const t = UI[lang]
  const x = examText[lang]
  const [missed, setMissed] = useState<number[]>([])
  const initial = useMemo<Item[]>(() => exam ? exam.map(q => ({ ...q, t: 'q' })) : deck ? deck.map(i => ('b' in i ? { ...i, t: 'build' } : { ...i, t: 'q' })) : step.kind === 'lesson'
    ? lessonItems(chapter)
    : chapter.sets[step.i].q.map((q, qi) => ({ t: 'q', q, key: `${chapter.id}-${step.i}-${qi}` })), [chapter, step, exam, deck])
  const [items, setItems] = useState<Item[]>(initial)
  const [pos, setPos] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [built, setBuilt] = useState<number[]>([])
  const [checked, setChecked] = useState(false)
  const [first, setFirst] = useState(0)
  const [combo, setCombo] = useState(0)
  const [pose, setPose] = useState<Pose>('idle')
  const [result, setResult] = useState<Result | null>(null)
  const [cheer, setCheer] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  const item = items[pos]
  const total = exam ? exam.length : deck ? deck.length : step.kind === 'set' ? chapter.sets[step.i].q.length : 0

  useEffect(() => { body.current?.scrollTo({ top: 0 }) }, [pos])

  const opts = useMemo(() => (item && item.t === 'q' ? shuffled(item.q.o, item.key + item.q.s) : []), [item])
  const right = item?.t === 'q' ? item.q.o[0] : item?.t === 'build' ? item.b.it.replace(/<[^>]*>/g, '') : ''
  /** The answer given so far is the right one */
  const matches = useMemo(() => {
    if (item?.t !== 'build') return picked !== null && picked === right
    const all = tiles(item.b)
    return sameWords(built.map(k => all[k]), item.b.words)
  }, [item, picked, right, built])
  const answered = item?.t === 'build' ? built.length > 0 : picked !== null
  const ok = checked && matches

  const finish = useCallback((firstOk: number) => {
    const r: Result = step.kind === 'lesson' ? { kind: 'lesson', first: firstOk, total: 0, xp: 10 } : { kind: 'set', first: firstOk, total, xp: 5 + firstOk * 2 }
    if (exam && firstOk < required(total)) {
      setResult({ ...r, xp: 0 })
      return
    }
    setResult(r)
    onFinish(r)
    sfx('complete')
    setCheer(c => c + 1)
  }, [step, total, onFinish, exam])

  useEffect(() => {
    if (result?.kind !== 'set' || !result.xp) return
    const timers = Array.from({ length: starsFor(result.first / result.total) }, (_, k) =>
      setTimeout(() => sfx('star', k), 700 + k * 260))
    return () => timers.forEach(timer => clearTimeout(timer))
  }, [result])

  const check = useCallback(() => {
    if (!item || item.t === 'card' || !answered) return
    setChecked(true)
    if (item.t === 'q' && !item.retry) noteAnswer(item.q, matches)
    if (matches) { sfx('ok', combo); setCombo(c => c + 1); setPose('cheer'); buzz(15) }
    else { sfx('bad'); setCombo(0); setPose('sad'); buzz([40, 40, 40]) }
  }, [item, answered, matches, combo])

  const advance = useCallback(() => {
    let nextItems = items, firstOk = first
    if (item.t !== 'card' && checked) {
      if (matches) { if (!item.retry && !item.quick) firstOk++ }
      else if (exam && item.source) setMissed(old => [...new Set([...old, item.source!])])
      else if (item.t === 'build') { if (!item.retry) nextItems = [...items, { ...item, key: item.key + '-review', retry: true }] }
      else if (!item.retry) {
        const used = new Set(items.flatMap(i => i.t === 'q' && (i.quick || i.retry) ? [i.q] : []))
        used.add(item.q)
        const q = review(item.source ? byN(item.source) : chapter, item.q, used)
        nextItems = [...items, { ...item, q, key: item.key + '-review', retry: true }]
      }
    }
    setFirst(firstOk); setItems(nextItems); setPicked(null); setBuilt([]); setChecked(false); setPose('idle')
    if (pos + 1 >= nextItems.length) finish(firstOk)
    else { setPos(pos + 1); if (item.t === 'card') sfx('page') }
  }, [chapter, items, first, item, checked, matches, pos, finish, exam])

  const primary = () => {
    if (!item || result) return
    if (item.t === 'card') advance()
    else if (!checked) check()
    else advance()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (result || leaving) return
      if (e.key === 'Enter' && !e.isComposing) {
        // A clicked option retains focus. Enter should check it, not click it again. So does a used word tile, which is disabled.
        if (e.target instanceof HTMLButtonElement && !e.target.disabled && !(e.target.hasAttribute('data-answer') && picked)) return
        e.preventDefault()
        if (!e.repeat) primary()
      }
      if (item?.t === 'q' && !checked && /^[1-9]$/.test(e.key)) { const o = opts[+e.key - 1]; if (o) { sfx('select'); setPicked(o) } }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const progress = result ? 1 : pos / items.length

  if (result) {
    const failed = !!exam && result.first < required(result.total)
    const score = result.total ? result.first / result.total : 1
    const stars = result.kind === 'set' ? starsFor(score) : 0
    return (
      <div className={styles.player} style={unitVars(chapter.n)}>
        <div className={styles.result}>
          <div className={styles.resultStage}><Avatar3D spec={avatar} pose={failed ? 'idle' : 'cheer'} cheer={cheer} /></div>
          <p className={styles.kicker}>{exam || deck ? unitOf(chapter.n).place : t.chapter + ' ' + chapter.n} · {exam ? x.exam : deck ? reviewText[lang].title : step.kind === 'lesson' ? t.lesson : `${t.exercise} ${step.i + 1}`}</p>
          <h2>{exam ? failed ? x.retry : x.pass : stars === 3 || result.kind === 'lesson' ? `Fantastico, ${name}!` : stars === 2 ? `Ottimo lavoro, ${name}!` : `Avanti così, ${name}!`}</h2>
          <p className={styles.dim}>{exam ? x.need + ' · ' + required(total) + '/' + total : deck ? reviewText[lang].done : result.kind === 'lesson' ? t.lessonDone : t.setDone}</p>
          {!!missed.length && <p>{x.missed} · {missed.map(n => byN(n).it).join(', ')}</p>}
          {!failed && result.kind === 'set' && <div className={styles.bigStars} aria-label={`${stars}/3`}>{[1, 2, 3].map(s => <FiStar key={s} data-on={s <= stars || undefined} />)}</div>}
          <div className={styles.resultStats}>
            {result.kind === 'set' && <div><b>{result.first}/{result.total}</b><span>{t.firstTry}</span></div>}
            <div><b>+{result.xp}</b><span>{t.xp}</span></div>
          </div>
          <div className={styles.resultBtns}>
            {(hasNext || failed) && <button type="button" className={styles.btn} onClick={() => { sfx('open'); onNext(failed) }} autoFocus>{failed ? x.retry : nextLabel ?? t.nextStep}</button>}
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => { sfx('tap'); onQuit(!!exam && !failed) }}>{t.toMap}</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.player} style={unitVars(chapter.n)}>
      <div className={styles.playerTop}>
        <button type="button" className={styles.iconBtn} onClick={() => { sfx('tap'); setLeaving(true) }} aria-label={t.quit}><FiX /></button>
        <div className={styles.bar}><i style={{ width: `${progress * 100}%` }} /></div>
        <strong className={styles.count}>{pos + 1}/{items.length}</strong>
        {combo >= 2 && <span className={styles.combo} key={combo}><FiZap />{combo} {t.inARow}</span>}
      </div>
      <div className={styles.playerBody} ref={body}>
        <div className={styles.playerInner} key={pos}>
          <div className={styles.postmark}><FiMap /> {unitOf(item.t !== 'card' && item.source || chapter.n).place} · {t.chapter} {item.t !== 'card' && item.source || chapter.n}</div>
          {item.t === 'card' ? (
            <>
              <p className={styles.kicker}>{t.chapter} {chapter.n} · {t.lesson} · {item.idx + 1}/{item.total}</p>
              {item.idx === 0 && <h2 className={styles.lessonTitle}><Line it={chapter.it} tr={chapter.tr} lang={lang} always /></h2>}
              {item.card.title && <h3 className={styles.cardTitle}><Line it={item.card.title.it} tr={item.card.title.tr} lang={lang} always={always} /></h3>}
              {item.card.blocks.map((b, i) => <BlockView pronunciation={chapter.id === 'n1'} key={i} b={b} lang={lang} always={always} />)}
              {chapter.id === 'n1' && item.idx === item.total - 1 && (
                <div className={styles.pairs}>
                  {PAIRS.map(pair => (
                    <span key={pair}><Listen text={pair} lang={lang} />{pair.replace(', ', ' / ')}</span>
                  ))}
                </div>
              )}
              {item.idx === 0 && !always && <p className={styles.hint}>{t.tapHint}</p>}
            </>
          ) : item.t === 'build' ? (
            <>
              <div className={styles.qHead}>
                <div className={styles.qStage}><Avatar3D spec={avatar} pose={pose} framing="bust" /></div>
                <div>
                  <p className={styles.kicker}>Ascolta e componi{item.retry ? ` · ${t.retry}` : ''}</p>
                  <p className={styles.instr}>{buildText[lang].title}</p>
                </div>
              </div>
              <Builder b={item.b} lang={lang} picked={built} onPick={setBuilt} checked={checked} ok={ok} />
              {!checked && !built.length && <p className={styles.hint}>{buildText[lang].hint}</p>}
            </>
          ) : (
            <>
              <div className={styles.qHead}>
                <div className={styles.qStage}><Avatar3D spec={avatar} pose={pose} framing="bust" /></div>
                <div>
                  <p className={styles.kicker}>{exam ? x.exam + ' · ' + unitOf(chapter.n).place : deck ? reviewText[lang].title : item.prompt ? unitOf(chapter.n).place : item.quick ? t.quickCheck : `${t.exercise} ${step.kind === 'set' ? step.i + 1 : ''}`}{item.retry ? ` · ${t.retry}` : ''}</p>
                  {item.prompt && <p className={styles.instr}>{tx(item.prompt, lang)}</p>}
                  {!exam && !deck && step.kind === 'set' && <p className={styles.instr}>{tx(chapter.sets[step.i].tr, lang)}</p>}
                </div>
              </div>
              <p className={styles.sentence}>
                {item.q.s.split('___').map((part, i, all) => (
                  <span key={i}>{part}{i < all.length - 1 && <span className={styles.gap} data-state={checked ? 'ok' : picked ? 'set' : undefined}>{checked ? right : picked ?? ' '}</span>}</span>
                ))}
                {checked && <Listen text={sentence(item.q.s, right)} lang={lang} />}
              </p>
              <div className={styles.options}>
                {opts.map((o, i) => (
                  <button key={o} type="button" data-answer className={styles.option} disabled={checked} aria-pressed={picked === o}
                    data-result={checked ? (o === right ? 'right' : o === picked ? 'wrong' : undefined) : undefined}
                    onClick={() => { sfx('select'); setPicked(o) }}>
                    <kbd>{i + 1}</kbd>{o}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div className={styles.footer} data-state={checked ? (ok ? 'ok' : 'bad') : undefined}>
        <div className={styles.footerInner}>
          {checked && item.t !== 'card' && (
            <div className={styles.feedback} role="status">
              <span className={styles.feedbackIcon}>{ok ? <FiCheck /> : <FiX />}</span>
              <div>
                <b>{ok ? (combo >= 3 ? 'Perfetto!' : 'Giusto!') : 'Quasi!'}</b>
                {!ok && <p>{t.right}: <strong>{right}</strong></p>}
                {!exam && item.t === 'q' && item.q.why && <p dangerouslySetInnerHTML={html(tx(item.q.why, lang))} />}
              </div>
            </div>
          )}
          <button type="button" className={`${styles.btn} ${styles.advance}`} disabled={item.t !== 'card' && !checked && !answered} onClick={primary}>
            {item.t !== 'card' && !checked ? <>{t.check} <FiCheck /></> : <>Avanti! <FiArrowRight /></>}
          </button>
        </div>
      </div>
      {leaving && (
        <div className={styles.scrim} onClick={() => setLeaving(false)}>
          <div className={styles.sheet} role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <h2 className={styles.sheetTitle}>{t.quitSure}</h2>
            <div className={styles.rowBtns}>
              <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => { sfx('tap'); onQuit() }}>{t.quitYes}</button>
              <button type="button" className={styles.btn} onClick={() => { sfx('tap'); setLeaving(false) }} autoFocus>{t.stay}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ the game */

const OFFSETS = [0, 1, 1.5, 1, 0, -1, -1.5, -1]

/** The chapter a learner is on: the first one open and not finished */
const currentOf = (p: Progress) => BY_ID.get(currentChapter(p, id => chapterDone(p, BY_ID.get(id)!)))!.n

export default function AvantiGame() {
  // client-only component (dynamic import with ssr: false), so localStorage can be read right away
  const [p, setP] = useState<Progress>(loadProgress)
  const [route, setRoute] = useState(() => {
    try { return BY_ID.get(gameStorage.getItem('avanti-route') ?? '')?.n }
    catch { return undefined }
  })
  const current = route ?? currentOf(p)
  const navigate = (n: number) => {
    setRoute(n)
    try { gameStorage.setItem('avanti-route', byN(n).id) } catch { /* session only */ }
  }
  const [screen, setScreen] = useState<Screen>({ name: 'map' })
  const [sheet, setSheet] = useState<Sheet>(null)
  const [sure, setSure] = useState(false)
  const [draft, setDraft] = useState<AvatarSpec | null>(null)
  const scrolled = useRef(false)
  /** The title screen comes first every time the game opens */
  const [intro, setIntro] = useState<'title' | 'opening' | 'done'>('title')
  const title = intro !== 'done'
  const [code, setCode] = useState(playerCode)
  const [status, setStatus] = useState<SyncStatus>(hasBackend() ? 'syncing' : 'local')
  const [codeInput, setCodeInput] = useState('')
  const [codeMsg, setCodeMsg] = useState('')
  const [copied, setCopied] = useState(false)

  const update = useCallback((f: (p: Progress) => Progress) => setP(old => { const n = f(old); saveProgress(n); return n }), [])
  /** A profile or settings change: stamped, so it wins over older copies on other devices */
  const updateProfile = useCallback((f: (p: Progress) => Progress) => update(o => touch(f(o))), [update])

  // ---- sync with Convex (lib/avanti/sync.ts): read when the game opens and when the tab comes back, write a moment after each change
  const absorb = useCallback((remote: Progress) => setP(cur => {
    const m = mergeProgress(cur, remote)
    if (sameProgress(m, cur)) return cur
    saveProgress(m)
    return m
  }), [])
  useEffect(() => {
    if (!hasBackend()) return
    let alive = true
    const pull = () => pullProgress(code).then(r => {
      if (!alive) return
      if (r === 'error') { setStatus('offline'); return }
      if (r) absorb(r)
      setStatus('synced')
    })
    void pull()
    const onVis = () => { if (document.visibilityState === 'visible') void pull() }
    document.addEventListener('visibilitychange', onVis)
    return () => { alive = false; document.removeEventListener('visibilitychange', onVis) }
  }, [code, absorb])
  useEffect(() => {
    if (!hasBackend() || (!p.ready && !p.resetAt)) return
    const timer = setTimeout(() => {
      setStatus('syncing')
      void pushProgress(code, p, byN(current).id).then(r => {
        if (r === 'error') { setStatus('offline'); return }
        absorb(r)
        setStatus('synced')
      })
    }, p.ready ? 1200 : 0)
    return () => clearTimeout(timer)
  }, [p, code, absorb, current])

  /** Continue with another device's code: its progress and profile, plus anything done here */
  const adopt = useCallback(async (typed: string): Promise<AdoptResult> => {
    const c = parseCode(typed)
    if (!c) return 'bad'
    const r = await pullProgress(c)
    if (r === 'error') return 'error'
    if (!r || !r.ready) return 'missing'
    setPlayerCode(c)
    setRoute(undefined)
    try { gameStorage.removeItem('avanti-route') } catch { /* session only */ }
    setCode(c)
    update(cur => {
      // A local reset belongs to the old player code, not the one being adopted.
      const m = cur.ready ? mergeProgress({ ...cur, resetAt: r.resetAt }, r) : r
      return { ...m, name: r.name, avatar: r.avatar, lang: r.lang, showTr: r.showTr, music: r.music, sfx: r.sfx, ready: true, updatedAt: Math.max(m.updatedAt, r.updatedAt) }
    })
    return 'ok'
  }, [update])
  const copyCode = () => {
    try { void navigator.clipboard.writeText(showCode(code)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }) } catch { /* clipboard blocked: the code is on screen */ }
  }
  const lang = p.lang
  const t = UI[lang]
  const onboarded = p.ready

  // sound follows the saved switches; the first tap anywhere starts it (browsers need one)
  useEffect(() => () => { setMusic(false); setSfx(false) }, [])
  useEffect(() => { setMusic(p.music); setSfx(p.sfx) }, [p.music, p.sfx])
  useEffect(() => { setScene(screen.name === 'play' ? 'lesson' : sheet || screen.name !== 'map' ? 'menu' : 'map') }, [screen, sheet])



  // ---- the other learners on the map (convex/avanti.ts crowd): fetched on the map, again every minute and when the tab comes back
  const [others, setOthers] = useState<Neighbour[]>([])
  const onMap = onboarded && screen.name === 'map'
  useEffect(() => {
    if (!hasBackend() || !onMap) return
    let alive = true
    const pull = () => { if (document.visibilityState === 'visible') void pullCrowd(code).then(r => { if (alive && r) setOthers(r.filter(n => !n.me)) }) }
    pull()
    const timer = setInterval(pull, 60000)
    document.addEventListener('visibilitychange', pull)
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', pull) }
  }, [code, onMap])
  // ---- moving on: when the chapter you're on changes, your character walks there on the map. 'avanti-at' remembers
  // where the map last showed you; coming back to the map somewhere further on starts a trip: goodbyes at the old
  // chapter, the walk, welcomes at the new one.
  // A finished chapter adds a celebration first ('party': the tile pops and the region's confetti flies) and, when the
  // learner pressed "next", ends by going straight into the new chapter.
  const [trip, setTrip] = useState<{ from: number; to: number; stage: 'party' | 'bye' | 'walk' | 'hello'; start?: { x: number; y: number }; enter?: boolean; lapEnd?: number } | null>(null)
  /** Set when leaving a lesson: the chapter just finished, and whether to carry on into the next one after the walk */
  const finished = useRef<{ n: number; enter: boolean } | null>(null)
  /** Opens a chapter at its first step not done yet; kept current below, for the end of a trip */
  const enterNext = useRef<(n: number) => void>(() => {})
  const pathRef = useRef<HTMLDivElement>(null)
  const shownAt = () => { try { return gameStorage.getItem('avanti-at') } catch { return null } }
  const markAt = (id: string) => { try { gameStorage.setItem('avanti-at', id) } catch { /* the walk just won't be shown */ } }
  const tripFrom = (): number | null => { const c = BY_ID.get(shownAt() ?? ''); return c && c.n !== current ? c.n : null }
  const onMapNow = onMap && !title
  useEffect(() => {
    if (!onMapNow || trip) return
    const done = finished.current

    // you were at the chapter you just played; otherwise wherever the map last showed you
    const from = done ? done.n : tripFrom()
    if (from == null || (from === current && !done)) { markAt(byN(current).id); return }
    const party = !!done && done.n === from
    const timer = setTimeout(() => { finished.current = null; setTrip({ from, to: current, stage: party ? 'party' : 'bye', enter: done?.enter && from !== current }) }, 50)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tripFrom reads `current` and storage
  }, [onMapNow, current, trip])
  useEffect(() => {
    if (!trip) return
    if (trip.lapEnd && trip.stage === 'party') {
      // Start on the first tile even if the player came from a distant city.
      if (trip.from === unitOf(trip.from).from) {
        pathRef.current?.querySelector(`[data-node="${trip.from}"]`)?.scrollIntoView({ block: 'center', behavior: 'instant' })
      }
      sfx('star', (trip.from - unitOf(trip.from).from) % 3)
      const timer = setTimeout(() => {
        if (trip.from === trip.to) setTrip({ ...trip, stage: 'hello' })
        else setTrip({ ...trip, stage: 'bye' })
      }, trip.from === unitOf(trip.from).from ? 850 : 480)
      return () => clearTimeout(timer)
    }
    if (trip.stage === 'party') {
      document.querySelector(`[data-node="${trip.from}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      const t1 = setTimeout(() => sfx('complete'), 250)
      const t2 = setTimeout(() => {
        if (trip.from === trip.to) { markAt(byN(trip.to).id); setTrip(null) } else setTrip(t => t && { ...t, stage: 'bye' })
      }, 800)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }
    if (trip.stage === 'bye') {
      if (!trip.lapEnd) document.querySelector(`[data-node="${trip.from}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      // set off from where your figure stands (or, if it isn't drawn yet, from just under the chapter's tile)
      const timer = setTimeout(() => {
        const path = pathRef.current
        let start = path ? mySpot(path) : null
        if (!start && path) {
          const p0 = path.getBoundingClientRect(), tile = path.querySelector(`[data-node="${trip.from}"] [data-tile]`)?.getBoundingClientRect()
          if (tile) start = { x: tile.right - p0.left + 34, y: tile.bottom - p0.top }
        }
        setTrip(t => t && (start ? { ...t, stage: 'walk', start } : { ...t, stage: 'hello' }))
      }, trip.lapEnd ? 0 : 600)
      return () => clearTimeout(timer)
    }
    if (trip.stage === 'hello') {
      sfx('star')
      const timer = setTimeout(() => {
        markAt(byN(trip.to).id); setTrip(null)
        // carry on: into the new chapter, at its first step not done yet
        if (trip.enter) enterNext.current(trip.to)
      }, 650)
      return () => clearTimeout(timer)
    }
  }, [trip])
  const arrive = useCallback(() => setTrip(t => {
    if (!t) return null
    if (t.lapEnd && t.to <= t.lapEnd) {
      return { ...t, from: t.to, to: Math.min(t.to + 1, CHAPTERS.length), stage: 'party', start: undefined }
    }
    return { ...t, stage: 'hello' }
  }), [])

  /** Who stands at each chapter: the others where their devices last saved, and you where you are now (or were) */
  const crowd = useMemo(() => {
    const m = new Map<number, Person[]>()
    const add = (n: number, who: Person) => m.set(n, [...(m.get(n) ?? []), who])
    for (const o of others) { const c = BY_ID.get(o.at); if (c) add(c.n, o) }
    for (const l of LOCALS) { const c = BY_ID.get(l.at); if (c) add(c.n, { id: l.id, name: l.name, avatar: l.avatar, local: true }) }
    if (p.ready) add(trip?.stage === 'bye' || trip?.stage === 'party' ? trip.from : trip?.to ?? current, { id: 'me', name: p.name, avatar: p.avatar, me: true, ghost: trip?.stage === 'walk' })
    return m
  }, [others, current, p.ready, p.name, p.avatar, trip])
  /** What everyone says during a trip: goodbyes where you leave, welcomes where you arrive */
  const script = useMemo<Script | undefined>(() => {
    if (trip?.lapEnd) {
      const cheers = ['Che grinta!', 'Evviva!', 'Grandioso!', 'Olè!', 'Che spettacolo!', 'Che classe!', 'Un applauso!', 'Vai così!', 'Che talento!', 'Sei un mito!', 'Bis!', 'Alla grande!']
      const out: Script = { me: trip.stage === 'hello' ? 'Grazie!' : 'Andiamo!' }
      for (const [n, people] of crowd) {
        if (n < unitOf(trip.lapEnd).from || n > trip.lapEnd + 1) continue
        people.forEach((person, i) => { if (!person.me) out[person.id] = cheers[(n + i) % cheers.length] })
      }
      return out
    }
    if (!trip || trip.stage === 'walk' || trip.stage === 'party') return undefined
    const here = (crowd.get(trip.stage === 'bye' ? trip.from : trip.to) ?? []).filter(x => !x.me)
    const lines = trip.stage === 'bye' ? ['A presto!', 'Scrivici!', 'Buon viaggio!', 'Torna presto!', 'Ci vediamo!', 'Alla prossima!', 'Fatti sentire!'] : [`Ciao, ${p.name}!`, 'Eccoti!', 'Che piacere!', 'Finalmente!', 'Che sorpresa!', 'Vieni, siediti!', 'Ti aspettavamo!']
    const out: Script = { me: trip.stage === 'bye' ? (here.length ? 'Ciao a tutti!' : 'Avanti!') : here.length ? 'Eccomi!' : 'Ci sono!' }
    here.forEach((x, i) => { out[x.id] = lines[(trip.from + i) % lines.length] })
    return out
  }, [trip, crowd, p.name])
  const totalSteps = useMemo(() => CHAPTERS.reduce((a, c) => a + 1 + c.sets.length, 0), [])
  const doneSteps = useMemo(() => CHAPTERS.reduce((a, c) => a + stepsDone(p, c), 0), [p])

  // on the map, bring the current chapter into view once
  const currentRef = useCallback((el: HTMLLIElement | null) => {
    if (el && !scrolled.current) {
      scrolled.current = true
      // a trip about to start scrolls the map itself
      if (tripFrom() == null) el.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tripFrom reads `current` and storage
  }, [current])

  const nextStep = (n: number): Step | null => {
    const c = byN(n), cp = p.ch[c.id]
    return chapterSteps(c).find(s => (s.kind === 'lesson' ? !cp?.lesson : cp?.sets[s.i] == null)) ?? null
  }
  const startExam = (n: number) => {
    setSheet(null)
    setTrip(null)
    setScreen({ name: 'play', n, step: { kind: 'set', i: 0 }, exam: makeExam(unitOf(n), String(Date.now())), key: ++keySeq })
  }
  const startReview = () => {
    const seed = String(Date.now())
    sfx('open'); setSheet(null); setTrip(null)
    setScreen({ name: 'play', n: current, step: { kind: 'set', i: 0 }, deck: makeReview(p, seed), key: ++keySeq })
  }
  const play = (n: number, step: Step) => { navigate(n); markAt(byN(n).id); setTrip(null); setSheet(null); setScreen({ name: 'play', n, step, key: ++keySeq }) }
  useEffect(() => { enterNext.current = n => play(n, nextStep(n) ?? { kind: 'lesson' }) })
  const openNode = (n: number) => { setTrip(null); const open = isUnlocked(p, byN(n).id); sfx(open ? 'open' : 'tap'); setSheet(open ? { kind: 'chapter', n } : { kind: 'locked', n }) }
  const menu = () => window.postMessage({ type: 'project:menu' }, window.location.origin)
  const after = (n: number, step: Step): { n: number; step: Step } | null => {
    const steps = chapterSteps(byN(n))
    const i = steps.findIndex(s => s.kind === step.kind && (s.kind === 'lesson' || (step.kind === 'set' && s.i === step.i)))
    if (i + 1 < steps.length) return { n, step: steps[i + 1] }
    return n < CHAPTERS.length ? { n: n + 1, step: { kind: 'lesson' } } : null
  }
  const openLeaders = () => { sfx('open'); setTrip(null); setSheet({ kind: 'leaders', n: current }) }
  const closeSheet = () => { setSheet(null); setSure(false) }

  const x = examText[lang]
  const city = unitOf(current)
  // Warm the first map viewport while the title or exercise is still on screen.
  // An exam can be in a different city from the saved route.
  const focusCity = screen.name === 'play' ? unitOf(screen.n) : city
  useEffect(() => {
    for (const unit of UNITS) {
      if (Math.abs(unit.id - focusCity.id) > 1) continue
      const image = new Image()
      image.fetchPriority = unit === focusCity ? 'high' : 'auto'
      image.src = panelSrc(unit)
      void image.decode().catch(() => { /* The map can still load the image normally. */ })
    }
  }, [focusCity])
  // Keep the title in front until the actual map images in the viewport
  // have decoded. A preload alone can miss the first paint on a cold cache.
  useEffect(() => {
    if (intro !== 'opening') return
    const panels = Array.from(pathRef.current?.querySelectorAll<HTMLImageElement>(`.${styles.panel}`) ?? [])
    const visible = panels.filter(image => {
      const rect = image.getBoundingClientRect()
      return rect.top < window.innerHeight && rect.bottom > 0
    })
    let active = true
    const reveal = () => { if (active) setIntro('done') }
    const timeout = setTimeout(reveal, 4000)
    void Promise.allSettled(visible.map(image => {
      image.loading = 'eager'
      return image.decode()
    })).then(reveal)
    return () => { active = false; clearTimeout(timeout) }
  }, [intro, city])

  let content: ReactNode
  if (intro === 'title') {
    content = null
  } else if (!onboarded) {
    content = (
      <Welcome
        initial={{ lang: p.lang, name: p.name, avatar: p.avatar }}
        onLang={l => updateProfile(o => ({ ...o, lang: l }))}
        onDone={({ lang: l, name, avatar }) => updateProfile(o => ({ ...o, lang: l, name, avatar, ready: true }))}
        onAdopt={hasBackend() ? adopt : undefined}
      />
    )
  } else if (screen.name === 'play') {
    const c = byN(screen.n), { exam, deck, step } = screen
    const unit = unitOf(c.n)
    const nx = deck ? null : exam ? unit.to < CHAPTERS.length ? { n: unit.to + 1, step: { kind: 'lesson' as const } } : null : after(c.n, step)
    const destination = nx?.n ?? (exam ? unit.to : c.n)
    const victoryLap = (enter: boolean) => {
      scrolled.current = true
      setTrip({ from: unit.from, to: Math.min(unit.from + 1, destination), lapEnd: unit.to, stage: 'party', enter: enter && !!nx })
      setScreen({ name: 'map' })
    }
    content = (
      <Player
        key={screen.key} exam={exam} deck={deck} chapter={c} step={step} lang={lang} always={p.showTr} avatar={p.avatar} name={p.name}
        onQuit={passed => {
          if (passed) { victoryLap(false); return }
          if (!exam && !deck && (chapterDone(p, c) || current !== c.n)) finished.current = { n: c.n, enter: false }
          scrolled.current = false
          setScreen({ name: 'map' })
        }}
        onFinish={r => {
          if (deck) { update(old => addXp(old, r.xp)); return }
          update(old => {
            const progress = exam ? gradeExam(old, unit, r.first, r.total)
              : step.kind === 'lesson' ? finishLesson(old, c.id) : finishSet(old, c.id, step.i, r.first / r.total)
            return addXp(progress, r.xp)
          })
          if (exam || (step.kind === 'set' && step.i === c.sets.length - 1)) navigate(destination)
        }}
        hasNext={!!nx || !!exam || !!deck}
        nextLabel={deck ? reviewText[lang].again : exam || (nx && nx.n !== c.n) ? 'Avanti!' : undefined}
        onNext={failed => {
          if (deck) { startReview(); return }
          if (failed) { startExam(unit.from); return }
          if (exam) { victoryLap(true); return }
          if (!nx) return
          if (nx.n === c.n) { play(nx.n, nx.step); return }
          // the chapter is done: back to the map for the celebration, the walk, the welcome, then on into the next one
          finished.current = { n: c.n, enter: true }; scrolled.current = false; setScreen({ name: 'map' })
        }}
      />
    )
  } else if (screen.name === 'avatar' && draft) {
    content = (
      <div className={styles.welcome}>
        <div className={styles.welcomeYou}>
          <div className={styles.welcomeStage}><Avatar3D spec={draft} interactive /><p className={styles.stageHint}>{t.drag}</p></div>
          <div className={styles.welcomeForm}>
            <h1 className={styles.welcomeTitle}>{t.editAvatar}</h1>
            <AvatarMaker spec={draft} onChange={setDraft} lang={lang} />
            <div className={styles.rowBtns}>
              <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setScreen({ name: 'map' })}>{t.cancel}</button>
              <button type="button" className={styles.btn} onClick={() => { sfx('complete'); updateProfile(o => ({ ...o, avatar: draft })); setScreen({ name: 'map' }) }}>{t.save}</button>
            </div>
          </div>
        </div>
      </div>
    )
  } else {
    const st = streak(p), misses = loadMisses().length
    content = (
      <>
        <header className={styles.topbar}>
          <button type="button" className={`${styles.iconBtn} ${styles.menuBtn}`} onClick={menu} aria-label={t.menu}><FiMenu /></button>
          <button type="button" className={styles.me} onClick={() => { sfx('open'); setTrip(null); setSheet({ kind: 'settings' }) }} aria-label={t.profile}>
            <Portrait spec={p.avatar} size={36} /><span>{p.name}</span>
          </button>
          <button type="button" className={styles.cities} onClick={() => { setTrip(null); setSheet({ kind: 'cities', n: current }) }}><FiMap />{x.cities}</button>
          {hasBackend() && <button type="button" className={`${styles.cities} ${styles.leadersBtn}`} onClick={openLeaders}><FiBarChart2 aria-hidden="true" />Classifica</button>}
          <span className={styles.spacer} />
          {status !== 'local' && (
            <span className={styles.syncIcon} data-status={status} title={status === 'synced' ? t.synced : status === 'offline' ? t.offline : t.syncing}>
              {status === 'synced' ? <FiCloud /> : status === 'offline' ? <FiCloudOff /> : <FiRefreshCw />}
            </span>
          )}
          <span className={styles.stat} data-kind="streak" title={t.streak}><FiZap />{st}</span>
          <span className={styles.stat} data-kind="xp" title={t.xp}><FiStar />{p.xp}</span>
          <button type="button" className={styles.iconBtn} onClick={() => updateProfile(o => ({ ...o, music: !o.music }))} aria-label={t.music} aria-pressed={p.music}>
            {p.music ? <FiMusic /> : <FiVolumeX />}
          </button>
          <button type="button" className={styles.iconBtn} onClick={() => { sfx('open'); setTrip(null); setSheet({ kind: 'settings' }) }} aria-label={t.settings}><FiSettings /></button>
        </header>

        <main className={styles.home}>
          <section className={styles.hero}>
            <div className={styles.heroStage} style={{ backgroundImage: `url(/avanti/avanti-${city.scene}.webp)` }}><Avatar3D spec={p.avatar} turntable /></div>
            <div className={styles.heroText}>
              <p className={styles.kicker}>Ciao, {p.name}!</p>
              <h1>{city.place}<em>!</em></h1>
              <p className={styles.heroSub}>{byN(current).it}</p>
              <div className={styles.heroBar}><i style={{ width: `${(doneSteps / totalSteps) * 100}%` }} /></div>
              <p className={styles.dim}>{doneSteps} {t.of} {totalSteps} {t.steps} · {st} {t.streak}</p>
              <button type="button" className={styles.btn} style={unitVars(current)} onClick={() => { const s = nextStep(current); if (s) { sfx('open'); play(current, s) } else openNode(current) }}>
                {doneSteps ? t.resume : t.begin} · {t.chapter} {current}
              </button>
              {canReview(p) && (
                <button type="button" className={`${styles.btn} ${styles.btnGhost} ${styles.ripasso}`} onClick={startReview} title={reviewText[lang].sub}>
                  <FiRepeat aria-hidden="true" /> Ripasso{misses > 0 && <small>{misses} {reviewText[lang].wrong}</small>}
                </button>
              )}
            </div>
          </section>

          <div className={styles.path} data-lap={trip?.lapEnd} ref={pathRef}>
            {UNITS.map(u => {
              const chs = CHAPTERS.filter(c => c.n >= u.from && c.n <= u.to)
              const done = chs.filter(c => chapterDone(p, c)).length
              return (
                <section key={u.id} data-scene={u.scene} className={styles.unit} style={{ ['--unit' as string]: u.color, ['--unitShade' as string]: u.shade }}>
                  <Scenery unit={u} nearby={Math.abs(u.id - city.id) <= 1} />
                  <div className={styles.unitBanner} data-sign>
                    <span className={styles.ribbon} aria-hidden="true" />
                    <div className={styles.plaque}>
                      <p className={styles.unitNum}>Unità {roman(u.id)}</p>
                      <p className={styles.unitPlace}>{u.place}</p>
                      <span className={styles.flourish} aria-hidden="true" />
                      <h2>{u.it}</h2>
                      <p className={styles.unitSub}>{u.tr[lang]} · {done}/{chs.length}</p>
                      <button type="button" className={styles.exam} onClick={() => { setTrip(null); setSheet({ kind: 'exam', n: u.from }) }}><FiAward />{x.exam}<FiArrowRight /></button>
                    </div>
                  </div>
                  <ol className={styles.nodes}>
                    {chs.map((c, k) => {
                      const open = isUnlocked(p, c.id), stars = chapterStars(p, c), started = stepsDone(p, c) > 0
                      const state = !open ? 'locked' : stars === 3 ? 'gold' : stars ? 'done' : started ? 'started' : 'open'
                      const isCur = c.n === current
                      return (
                        <li key={c.n} data-node={c.n} ref={isCur ? currentRef : undefined} className={styles.nodeWrap} style={{ ['--x' as string]: `${OFFSETS[k % 8]}` }}>
                          {trip?.stage === 'party' && trip.from === c.n && <Confetti scene={u.scene} />}
                          {isCur && <span className={styles.bubble}>{doneSteps ? 'Avanti!' : 'Inizia!'}</span>}
                          <button type="button" className={styles.node} data-tile data-state={state} data-current={isCur || undefined} data-party={(trip?.stage === 'party' && trip.from === c.n) || undefined} onClick={() => openNode(c.n)} aria-label={`${t.chapter} ${c.n}: ${c.it}`}>
                            <span className={styles.nodeFace}>{open ? (stars ? <FiCheck /> : c.n) : <FiLock />}</span>
                            {started && !stars && <svg className={styles.nodeRing} viewBox="0 0 80 80" aria-hidden="true"><rect x="3" y="3" width="74" height="74" rx="22" pathLength="1" strokeDasharray={`${stepsDone(p, c) / (1 + c.sets.length)} 1`} /></svg>}
                          </button>
                          <span className={styles.nodeLabel} data-label>
                            <span className={styles.nodeStars} aria-hidden="true">{[1, 2, 3].map(s => <FiStar key={s} data-on={s <= stars || undefined} />)}</span>
                            <b>{c.it}</b>
                            <small>{tx(c.tr, lang)}</small>
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                  <Piazza scene={u.scene} script={script} groups={chs.filter(c => crowd.has(c.n)).map(c => ({ n: c.n, people: crowd.get(c.n)! }))} />
                </section>
              )
            })}
            {trip?.stage === 'walk' && trip.start && <Traveller sprint={!!trip.lapEnd} who={{ id: 'me', name: p.name, avatar: p.avatar, me: true }} from={trip.start} toN={trip.to} onArrive={arrive} />}
            <p className={styles.pathEnd}>{t.end}</p>
          </div>
        </main>
        {!trip && (canReview(p) || hasBackend()) && (
          <div className={styles.dock}>
            {hasBackend() && <button type="button" onClick={openLeaders}><FiBarChart2 aria-hidden="true" /> Classifica</button>}
            {canReview(p) && <button type="button" data-main onClick={startReview}><FiRepeat aria-hidden="true" /> Ripasso{misses > 0 && <small>{misses}</small>}</button>}
          </div>
        )}
        {trip?.lapEnd && (
          <button type="button" className={styles.skipLap} onClick={() => {
            markAt(byN(current).id)
            setTrip(null)
            if (trip.enter) enterNext.current(current)
            else pathRef.current?.querySelector(`[data-node="${current}"]`)?.scrollIntoView({ block: 'center' })
          }}>{unitOf(trip.lapEnd).place} · {trip.from - unitOf(trip.lapEnd).from + 1}/{unitOf(trip.lapEnd).ids.length} <span>Avanti! »</span></button>
        )}
      </>
    )
  }

  return (
    <div className={styles.game} onPointerDown={unlockAudio} onKeyDown={unlockAudio}>
      {title && (
        <div className={styles.intro} aria-busy={intro === 'opening'}>
          <Title lang={lang} name={p.name} avatar={p.avatar} ready={onboarded} music={p.music}
            onMusic={() => updateProfile(o => ({ ...o, music: !o.music }))} onMenu={menu}
            onPlay={() => {
              if (intro !== 'title') return
              sfx('open')
              scrolled.current = false
              setIntro(onboarded ? 'opening' : 'done')
            }} />
        </div>
      )}
      {content}

      {sheet && onboarded && screen.name === 'map' && (
        <div className={styles.scrim} onClick={closeSheet}>
          <div className={styles.sheet} role="dialog" aria-modal="true" onClick={e => e.stopPropagation()} style={sheet.kind !== 'settings' ? unitVars(sheet.n) : undefined}>
            <button type="button" className={`${styles.iconBtn} ${styles.sheetClose}`} onClick={closeSheet} aria-label={t.close}><FiX /></button>

            {sheet.kind === 'cities' && <>
              <h2 className={styles.sheetTitle}>{x.cities}</h2>
              {UNITS.map(u => <button type="button" className={styles.city} key={u.id} onClick={() => {
                closeSheet()
                pathRef.current?.querySelector(`[data-scene="${u.scene}"] [data-sign]`)?.scrollIntoView({ block: 'start' })
              }}>
                <span style={{ backgroundImage: `url(/avanti/avanti-${u.scene}.webp)` }} />
                <div><b>{u.place} · {u.from}–{u.to}</b><small>{u.tr[lang]}</small></div>
                {chaptersIn(u).filter(c => chapterDone(p, c)).length}/{u.ids.length}
              </button>)}
            </>}
            {sheet.kind === 'leaders' && <Leaders code={code} lang={lang} />}
            {sheet.kind === 'exam' && (() => {
              const u = unitOf(sheet.n)
              const total = chaptersIn(u).reduce((sum, c) => sum + c.sets.length, 0)
              return <>
                <p className={styles.kicker}>{x.exam} · {u.from}–{u.to}</p>
                <h2 className={styles.sheetTitle}>{u.place}</h2>
                <p>{x.rules}</p>
                <p className={styles.dim}>{x.need} · {required(total)}/{total}</p>
                <button type="button" className={styles.btn} onClick={() => startExam(u.from)}>{t.begin} →</button>
              </>
            })()}
            {sheet.kind === 'chapter' && (() => {
              const c = byN(sheet.n), cp = p.ch[c.id], nx = nextStep(c.n)
              return (
                <>
                  <p className={styles.kicker}>{unitOf(c.n).place} · {t.chapter} {c.n}</p>
                  <h2 className={styles.sheetTitle}>{c.it}</h2>
                  <p className={styles.dim}>{tx(c.tr, lang)}</p>
                  <ol className={styles.steps}>
                    {chapterSteps(c).map((s, i) => {
                      const score = s.kind === 'set' ? cp?.sets[s.i] : undefined
                      const done = s.kind === 'lesson' ? !!cp?.lesson : score != null
                      const isNext = nx && nx.kind === s.kind && (s.kind === 'lesson' || (nx.kind === 'set' && nx.i === s.i))
                      return (
                        <li key={i}>
                          <button type="button" className={styles.stepBtn} data-done={done || undefined} data-next={isNext || undefined} onClick={() => { sfx('open'); play(c.n, s) }}>
                            <span className={styles.stepIcon}>{done ? <FiCheck /> : s.kind === 'lesson' ? <FiBookOpen /> : <FiEdit3 />}</span>
                            <span className={styles.stepText}>
                              <b>{s.kind === 'lesson' ? t.lesson : `${t.exercise} ${s.i + 1}`}</b>
                              <small>{s.kind === 'lesson' ? `${lessonCards(c).length} ${t.cards}` : tx(c.sets[s.i].tr, lang)}</small>
                            </span>
                            {score != null && <span className={styles.stepScore}>{[1, 2, 3].map(k => <FiStar key={k} data-on={k <= starsFor(score) || undefined} />)}</span>}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                  <button type="button" className={styles.btn} onClick={() => { sfx('open'); play(c.n, nx ?? { kind: 'lesson' }) }}>
                    {nx ? (nx.kind === 'lesson' ? t.start : `${t.exercise} ${nx.i + 1}`) : t.review}
                  </button>
                </>
              )
            })()}

            {sheet.kind === 'locked' && (
              <>
                <p className={styles.kicker}>{unitOf(sheet.n).place} · {t.chapter} {sheet.n}</p>
                <h2 className={styles.sheetTitle}>{byN(sheet.n).it}</h2>
                <p><FiLock /> {t.locked}</p>
                <p className={styles.dim}>{t.jump}</p>
                <div className={styles.rowBtns}>
                  <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={closeSheet}>{t.cancel}</button>
                  <button type="button" className={styles.btn} onClick={() => { sfx('unlock'); update(o => ({ ...o, opened: [...o.opened, byN(sheet.n).id] })); setSheet({ kind: 'chapter', n: sheet.n }) }}>{t.unlock}</button>
                </div>
              </>
            )}

            {sheet.kind === 'settings' && sure && <>
              <h2 className={styles.sheetTitle}>{t.reset}</h2>
              <p>{t.resetSure}</p>
              <div className={styles.rowBtns}>
                <button autoFocus type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setSure(false)}>{t.cancel}</button>
                <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => {
                  navigate(1)
                  markAt(byN(1).id)
                  clearMisses()
                  setDraft(null)
                  setTrip(null)
                  finished.current = null
                  setCodeInput('')
                  setCodeMsg('')
                  update(resetProgress)
                  closeSheet()
                  setIntro('title')
                }}>{t.yes}</button>
              </div>
            </>}
            {sheet.kind === 'settings' && !sure && (
              <>
                <h2 className={styles.sheetTitle}>{t.settings}</h2>
                <div className={styles.profileRow}>
                  <Portrait spec={p.avatar} size={64} />
                  <label className={styles.field}>
                    <span className={styles.kicker}>{t.nameLabel}</span>
                    <input value={p.name} maxLength={18} onChange={e => { const v = e.target.value; updateProfile(o => ({ ...o, name: v })) }} />
                  </label>
                </div>
                <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => { sfx('open'); setDraft(p.avatar); setSheet(null); setScreen({ name: 'avatar' }) }}>{t.editAvatar}</button>
                <p className={styles.kicker}>{t.language}</p>
                <div className={styles.langGrid}>
                  {LANGS.map(l => <button key={l.id} type="button" aria-pressed={lang === l.id} onClick={() => { sfx('select'); updateProfile(o => ({ ...o, lang: l.id })) }}>{l.name}</button>)}
                </div>
                <p className={styles.dim}>{t.langNote}</p>
                <label className={styles.toggle}><input type="checkbox" checked={p.music} onChange={e => { const v = e.target.checked; updateProfile(o => ({ ...o, music: v })) }} /><span>{t.music}</span></label>
                <label className={styles.toggle}><input type="checkbox" checked={p.sfx} onChange={e => { const v = e.target.checked; updateProfile(o => ({ ...o, sfx: v })) }} /><span>{t.sounds}</span></label>
                <label className={styles.toggle}><input type="checkbox" checked={p.showTr} onChange={e => { const v = e.target.checked; updateProfile(o => ({ ...o, showTr: v })) }} /><span>{t.showTr}</span></label>
                {hasBackend() && <label className={styles.toggle}><input type="checkbox" checked={p.onMap} onChange={e => { const v = e.target.checked; updateProfile(o => ({ ...o, onMap: v })) }} /><span>{t.onMap}</span></label>}
                {hasBackend() && (
                  <div className={styles.syncBox}>
                    <p className={styles.kicker}>{t.sync}</p>
                    <div className={styles.codeRow}>
                      <span className={styles.code}>{showCode(code)}</span>
                      <button type="button" className={`${styles.btn} ${styles.btnGhost} ${styles.btnSmall}`} onClick={() => { sfx('tap'); copyCode() }}><FiCopy /> {copied ? t.copied : t.copy}</button>
                    </div>
                    <p className={styles.dim}>{t.codeHelp}</p>
                    <form className={styles.codeForm} onSubmit={e => {
                      e.preventDefault()
                      setCodeMsg('')
                      void adopt(codeInput).then(r => {
                        if (r === 'ok') { sfx('complete'); setCodeInput(''); setCodeMsg(t.codeOk) }
                        else { sfx('bad'); setCodeMsg(r === 'bad' ? t.codeBad : r === 'missing' ? t.codeNotFound : t.offline) }
                      })
                    }}>
                      <label className={styles.field}>
                        <span className={styles.kicker}>{t.useCode}</span>
                        <input value={codeInput} onChange={e => setCodeInput(e.target.value)} placeholder={t.codePh} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
                      </label>
                      {codeMsg && <p className={styles.codeMsg}>{codeMsg}</p>}
                      <button type="submit" className={`${styles.btn} ${styles.btnGhost}`} disabled={codeInput.trim().length < 10}>{t.useIt}</button>
                    </form>
                  </div>
                )}
                <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setSure(true)}>{t.reset}</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
