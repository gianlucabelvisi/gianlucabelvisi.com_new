import Figurine from './Figurine'
import { useState } from 'react'
import { cleanName, MAX_NAME, type AvatarSpec } from '../../lib/rankfile/profile'
import { badName } from '../../lib/rankfile/names'
import { sfx } from '../../lib/rankfile/audio'
import Avatar, {
  AV_BG_PATTERNS, AV_BGS, AV_BODIES, AV_BROWS, AV_EYES, AV_EYEWEAR, AV_FACE, AV_MOUTHS, AV_NECK, AV_PATTERNS, AV_PIECES, AV_TRIMS,
  DEFAULT_AVATAR, randomAvatar,
} from './Avatar'
import Icon, { type IconName } from './Icons'
import styles from './RankFile.module.css'

const NAME_A = ['Sir', 'Lady', 'Captain', 'Doctor', 'Little', 'Grand', 'Sneaky', 'Brave', 'Quiet', 'Lucky', 'Rapid', 'Sleepy']
const NAME_B = ['Pawnsworth', 'Knightly', 'Rookie', 'Bishopp', 'Gambit', 'Fianchetto', 'Zugzwang', 'En Passant', 'Castle', 'Checkers', 'Endgame', 'Tempo']
const randomName = () => `${NAME_A[Math.floor(Math.random() * NAME_A.length)]} ${NAME_B[Math.floor(Math.random() * NAME_B.length)]}`.slice(0, MAX_NAME)

type Key = keyof AvatarSpec
type Tab = 'body' | 'face' | 'style' | 'scene'
const TABS: [Tab, string][] = [['body', 'Body'], ['face', 'Face'], ['style', 'Extras'], ['scene', 'Backdrop']]

/**
 * Build your player: pick a piece, colours, eyes, mouth and an extra. Every option is shown as the avatar
 * would look with it, so choosing is just looking.
 */
export default function AvatarMaker({ initial, initialName, prestige, first, onSave, onCancel }: {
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
  const set = (k: Key, v: number) => { sfx('tap'); setA(x => ({ ...x, [k]: v })) }

  const row = (k: Key, label: string, names: string[]) => (
    <section className={styles.makerRow}>
      <h3>{label} · {names[a[k]]}</h3>
      <div className={styles.makerOptions} role="radiogroup" aria-label={label}>
        {names.map((n, i) => (
          <button key={n} role="radio" aria-checked={a[k] === i} aria-label={n} title={n} className={styles.makerOption} data-kind={k} data-on={a[k] === i ? '1' : undefined} onClick={() => set(k, i)}>
             {k === 'p' ? <Icon name={n.toLowerCase() as IconName} size={36} />
              : k === 't' ? <span className={styles.sample} data-pattern={i}>{['','','','','★','♥','ϟ'][i]}</span>
              : <Avatar spec={{ ...a, [k]: i }} size={58} title={n} />}
          </button>
        ))}
      </div>
    </section>
  )
  const swatches = (k: Key, label: string, colors: { name: string; fill: string }[]) => (
    <section className={styles.makerRow}>
      <h3>{label} · {colors[a[k]]?.name}</h3>
      <div className={styles.makerOptions} role="radiogroup" aria-label={label}>
        {colors.map((c, i) => (
          <button key={c.name} role="radio" aria-checked={a[k] === i} aria-label={c.name} title={c.name} className={styles.swatch} data-on={a[k] === i ? '1' : undefined}
            style={{ background: c.fill }} onClick={() => set(k, i)} />
        ))}
      </div>
    </section>
  )

  const clean = cleanName(name)
  const rude = !!clean && badName(clean)
  return (
    <div className={styles.maker}>
      <div className={styles.makerHead}>
        {!first && <button className={styles.iconBtn} onClick={onCancel} aria-label="Back"><Icon name="back" /></button>}
        <h1>{first ? 'Create your player' : 'Edit your player'}</h1>
      </div>
      <div className={styles.makerBody}>
        <div className={styles.makerPreview}>
          <div className={styles.makerBounce}>
            {tab === 'scene' ? <Avatar spec={a} size={190} prestige={prestige} /> : <Figurine spec={a} interactive />}
          </div>
          {tab !== 'scene' && <small className={styles.turnHint}>↔ Drag to rotate</small>}
          <label className={styles.makerName}>
            <span className={styles.kicker}>Your name</span>
            <span className={styles.codeRow}>
              <input className={styles.input} aria-label="Player name" value={name} maxLength={MAX_NAME} onChange={e => setName(e.target.value)} placeholder="e.g. Sir Pawnsworth" />
              <button className={styles.iconBtn} type="button" onClick={() => { sfx('tap'); setName(randomName()) }} aria-label="Random name" title="Random name"><Icon name="shuffle" /></button>
            </span>
          </label>
          <button className={styles.btnGhost} onClick={() => { sfx('tap'); setA(randomAvatar()) }}><Icon name="shuffle" /> Shuffle</button>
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
          {tab === 'body' && <>
            {row('p', 'Piece', AV_PIECES)}
            {swatches('c', 'Colour', AV_BODIES)}
            {row('t', 'Pattern', AV_PATTERNS)}
            {swatches('r', 'Trim (crowns, medals, chains)', AV_TRIMS)}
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
  )
}
