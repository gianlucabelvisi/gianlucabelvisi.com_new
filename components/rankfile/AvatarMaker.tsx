import Figurine from './Figurine'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cleanName, MAX_NAME, type AvatarSpec, type Profile } from '../../lib/rankfile/profile'
import { lockedBy } from '../../lib/rankfile/rewards'
import { bossOf } from './bosses'
import { createNamePicker, nameExample } from '../../lib/rankfile/playerNames'
import { badName } from '../../lib/rankfile/names'
import { sfx } from '../../lib/rankfile/audio'
import Crest from './Crest'
import {
  AV_BG_PATTERNS, AV_BGS, AV_BODIES, AV_BROWS, AV_EYES, AV_EYEWEAR, AV_FACE, AV_MOUTHS, AV_NECK, AV_PATTERNS, AV_PIECES, AV_TRIMS,
  DEFAULT_AVATAR, Detail, randomAvatar,
} from './Avatar'
import Icon, { type IconName } from './Icons'
import styles from './RankFile.module.css'

type Key = keyof AvatarSpec
type Tab = 'body' | 'face' | 'style' | 'scene'
const TABS: [Tab, string][] = [['body', 'Body'], ['face', 'Face'], ['style', 'Extras'], ['scene', 'Backdrop']]

function OptionRow({ label, names, current, choose, render, lock }: {
  label: string
  names: string[]
  current: number
  choose: (index: number) => void
  render: (index: number) => ReactNode
  /** how to win this option, while it is locked */
  lock?: (index: number) => string | undefined
}) {
  const [hint, setHint] = useState<string>()
  const pick = (index: number) => { const how = lock?.(index); setHint(how); if (!how) choose(index) }
  const track = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })
  useLayoutEffect(() => {
    const el = track.current!
    const measure = () => {
      const start = el.scrollLeft < 1
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
      setEdges(prev => prev.start === start && prev.end === end ? prev : { start, end })
    }
    const reveal = () => {
      const item = el.children[current] as HTMLElement
      if (!item) return
      const left = item.offsetLeft - el.scrollLeft
      if (left < 0 || left + item.offsetWidth > el.clientWidth) {
        el.scrollTo({ left: item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2, behavior: 'instant' })
      }
      measure()
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(el)
    el.addEventListener('scroll', measure)
    return () => { observer.disconnect(); el.removeEventListener('scroll', measure) }
  }, [current])
  const page = (direction: number) => {
    const el = track.current!
    el.scrollBy({ left: direction * el.clientWidth })
  }
  return (
    <section className={styles.makerRow}>
      <h3>{label} <span role="status">{hint ?? names[current]}</span></h3>
      <div className={styles.optionRail}>
        <button aria-label={`Previous ${label} options`} disabled={edges.start} onClick={() => page(-1)}><Icon name="back" /></button>
        <div ref={track} className={styles.makerOptions} role="radiogroup" aria-label={label}>
          {names.map((name, i) => (
            <button key={name} role="radio" aria-checked={current === i} aria-label={lock?.(i) ? `${name}, locked` : name} title={name} data-locked={lock?.(i) ? '1' : undefined}
              className={styles.makerOption} tabIndex={current === i ? 0 : -1}
              onClick={() => pick(i)} onKeyDown={event => {
                const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: names.length - 1 }[event.key]
                if (next === undefined) return
                event.preventDefault()
                const index = (next + names.length) % names.length
                pick(index)
                ;(track.current!.children[index] as HTMLElement).focus({ preventScroll: true })
              }}>
              {render(i)}
              {lock?.(i) && <Icon name="lock" />}
            </button>
          ))}
        </div>
        <button aria-label={`Next ${label} options`} disabled={edges.end} onClick={() => page(1)}><Icon name="back" /></button>
      </div>
    </section>
  )
}

export default function AvatarMaker({ profile, heading, initial, initialName, prestige, first, onSave, onCancel }: {
  /** decides which boss prizes can be worn */
  profile: Profile
  heading?: string
  initial: AvatarSpec | null
  initialName: string
  prestige: number
  /** the first time: no Cancel, and a friendlier heading */
  first: boolean
  onSave: (a: AvatarSpec, name: string) => void
  onCancel: () => void
}) {
  const [a, setA] = useState<AvatarSpec>({ ...DEFAULT_AVATAR, ...(initial ?? { p:3, c:8, g:1, n:9, m:6, w:1 }) })
  const [name, setName] = useState(initialName)
  const [tab, setTab] = useState<Tab>('body')
  const [randomName] = useState(createNamePicker)
  const generated = useRef(false)
  const updateAvatar = (next: AvatarSpec) => {
    sfx('tap')
    if (generated.current && next.p !== a.p) setName(randomName(AV_PIECES[next.p], name))
    setA(next)
  }
  const set = (k: Key, v: number) => updateAvatar({ ...a, [k]: v })

  const row = (k: Exclude<Key, 'c' | 'b' | 'r' | 'x'>, label: string, names: string[]) => (
    <OptionRow key={k} label={label} names={names} current={a[k]} choose={i => set(k, i)}
      lock={i => { const prize = lockedBy(profile, k, i); return prize && `Beat ${bossOf(prize.unit).name} to win this` }}
      render={i => k === 'p' ? <Icon name={names[i].toLowerCase() as IconName} size={38} />
        : <Detail part={k} kind={i} spec={a} />} />
  )
  const swatches = (k: Key, label: string, colors: { name: string; fill: string }[]) => (
    <OptionRow key={k} label={label} names={colors.map(c => c.name)} current={a[k]} choose={i => set(k, i)}
      render={i => <span className={styles.swatch} style={{ background: colors[i].fill }} />} />
  )

  const clean = cleanName(name)
  const rude = !!clean && badName(clean)
  return (
    <div className={styles.maker}>
      <div className={styles.makerHead}>
        {!first && <button className={styles.iconBtn} onClick={onCancel} aria-label="Back"><Icon name="back" /></button>}
        <h1>{heading ?? (first ? 'Create your player' : 'Edit your player')}</h1>
      </div>
      <div className={styles.makerBody}>
        <div className={styles.makerPreview}>
          <div className={styles.makerBounce}>
            {tab === 'scene' && <Detail part="k" kind={a.k} spec={a} />}
            <Figurine spec={a} interactive />
            {prestige > 0 && <div className={styles.makerBadge}><Crest prestige={prestige} size={44} /></div>}
          </div>
          <small className={styles.turnHint}>↔ Drag to rotate</small>
          <label className={styles.makerName}>
            <span className={styles.kicker}>Your name</span>
            <span className={styles.codeRow}>
              <input className={styles.input} aria-label="Player name" value={name} maxLength={MAX_NAME} onChange={e => { generated.current = false; setName(e.target.value) }} placeholder={`e.g. ${nameExample(AV_PIECES[a.p])}`} />
              <button className={styles.iconBtn} type="button" onClick={() => { sfx('tap'); generated.current = true; setName(randomName(AV_PIECES[a.p], name)) }} aria-label="Random name" title="Random name"><Icon name="shuffle" /></button>
            </span>
          </label>
          <button className={styles.btnGhost} onClick={() => updateAvatar(randomAvatar())}><Icon name="shuffle" /> Shuffle</button>
          <button className={styles.btn} disabled={!clean || rude} onClick={() => onSave(a, clean)}>{first ? 'That’s me!' : 'Save'}</button>
          {!clean && <p className={styles.dim}>Give your player a name to continue.</p>}
          {rude && <p className={styles.danger}>Friends and strangers see this name on the leaderboards: please pick another.</p>}
        </div>
        <div className={styles.makerPanel}>
          <div className={styles.makerTabs} role="tablist" aria-label="Avatar parts">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} data-on={tab === id ? '1' : undefined} onClick={() => { sfx('tap'); setTab(id) }}>{label}</button>
            ))}
          </div>
          <div className={styles.optionRows} key={tab} role="tabpanel" aria-label={TABS.find(([id]) => id === tab)?.[1]}>
            {tab === 'body' && <>
              {row('p', 'Piece', AV_PIECES)}
              {swatches('c', 'Colour', AV_BODIES)}
              {row('t', 'Base pattern', AV_PATTERNS)}
              {swatches('r', 'Trim', AV_TRIMS)}
            </>}
            {tab === 'face' && <>
              {row('e', 'Eyes', AV_EYES)}
              {row('w', 'Eyebrows', AV_BROWS)}
              {row('m', 'Mouth', AV_MOUTHS)}
              {row('f', 'Face', AV_FACE)}
            </>}
            {tab === 'style' && <>
              {row('g', 'Eyewear', AV_EYEWEAR)}
              {row('n', 'Neck', AV_NECK)}
            </>}
            {tab === 'scene' && <>
              {swatches('b', 'Colour', AV_BGS.map((fill, i) => ({ name: `Background ${i + 1}`, fill })))}
              {row('k', 'Pattern', AV_BG_PATTERNS)}
            </>}
          </div>
        </div>
      </div>
    </div>
  )
}
