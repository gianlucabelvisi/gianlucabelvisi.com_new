import { useState } from 'react'
import { cleanName, MAX_NAME, type AvatarSpec } from '../../lib/rankfile/profile'
import { sfx } from '../../lib/rankfile/audio'
import Avatar, { AV_BGS, AV_BODIES, AV_EXTRAS, AV_EYES, AV_MOUTHS, AV_PIECES, DEFAULT_AVATAR, randomAvatar } from './Avatar'
import Icon from './Icons'
import styles from './RankFile.module.css'

const NAME_A = ['Sir', 'Lady', 'Captain', 'Doctor', 'Little', 'Grand', 'Sneaky', 'Brave', 'Quiet', 'Lucky', 'Rapid', 'Sleepy']
const NAME_B = ['Pawnsworth', 'Knightly', 'Rookie', 'Bishopp', 'Gambit', 'Fianchetto', 'Zugzwang', 'En Passant', 'Castle', 'Checkers', 'Endgame', 'Tempo']
const randomName = () => `${NAME_A[Math.floor(Math.random() * NAME_A.length)]} ${NAME_B[Math.floor(Math.random() * NAME_B.length)]}`.slice(0, MAX_NAME)

type Key = keyof AvatarSpec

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
  const [a, setA] = useState<AvatarSpec>(initial ?? DEFAULT_AVATAR)
  const [name, setName] = useState(initialName)
  const [bump, setBump] = useState(0)
  const set = (k: Key, v: number) => { sfx('tap'); setA(x => ({ ...x, [k]: v })); setBump(b => b + 1) }

  const row = (k: Key, label: string, names: string[]) => (
    <section className={styles.makerRow}>
      <h3>{label}</h3>
      <div className={styles.makerOptions} role="radiogroup" aria-label={label}>
        {names.map((n, i) => (
          <button key={n} role="radio" aria-checked={a[k] === i} aria-label={n} title={n} className={styles.makerOption} data-on={a[k] === i ? '1' : undefined} onClick={() => set(k, i)}>
            <Avatar spec={{ ...a, [k]: i }} size={58} title={n} />
          </button>
        ))}
      </div>
    </section>
  )
  const swatches = (k: Key, label: string, colors: { name: string; fill: string }[]) => (
    <section className={styles.makerRow}>
      <h3>{label}</h3>
      <div className={styles.makerOptions} role="radiogroup" aria-label={label}>
        {colors.map((c, i) => (
          <button key={c.name} role="radio" aria-checked={a[k] === i} aria-label={c.name} title={c.name} className={styles.swatch} data-on={a[k] === i ? '1' : undefined}
            style={{ background: c.fill }} onClick={() => set(k, i)} />
        ))}
      </div>
    </section>
  )

  const clean = cleanName(name)
  return (
    <div className={styles.maker}>
      <div className={styles.makerHead}>
        {!first && <button className={styles.iconBtn} onClick={onCancel} aria-label="Back"><Icon name="back" /></button>}
        <h1>{first ? 'Create your player' : 'Edit your player'}</h1>
      </div>
      <div className={styles.makerBody}>
        <div className={styles.makerPreview}>
          <div key={bump} className={styles.makerBounce}><Avatar spec={a} size={190} prestige={prestige} /></div>
          <label className={styles.makerName}>
            <span className={styles.kicker}>Your name</span>
            <span className={styles.codeRow}>
              <input className={styles.input} value={name} maxLength={MAX_NAME} onChange={e => setName(e.target.value)} placeholder="e.g. Sir Pawnsworth" />
              <button className={styles.iconBtn} type="button" onClick={() => { sfx('tap'); setName(randomName()) }} aria-label="Random name" title="Random name"><Icon name="shuffle" /></button>
            </span>
          </label>
          <button className={styles.btnGhost} onClick={() => { sfx('tap'); setA(randomAvatar()); setBump(b => b + 1) }}><Icon name="shuffle" /> Surprise me</button>
          <button className={styles.btn} disabled={!clean} onClick={() => onSave(a, clean)}>{first ? 'That’s me!' : 'Save'}</button>
          {!clean && <p className={styles.dim}>Give your player a name to continue.</p>}
        </div>
        <div className={styles.makerPanel}>
          {row('p', 'Piece', AV_PIECES)}
          {swatches('c', 'Colour', AV_BODIES)}
          {row('e', 'Eyes', AV_EYES)}
          {row('m', 'Mouth', AV_MOUTHS)}
          {row('x', 'Extra', AV_EXTRAS)}
          {swatches('b', 'Background', AV_BGS.map((fill, i) => ({ name: `Background ${i + 1}`, fill })))}
        </div>
      </div>
    </div>
  )
}
