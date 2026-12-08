import React, { useState } from 'react'
import {
  EXTRAS, HAIRS, HAIR_COLORS, HATS, HAT_NAME, ITEMS, ITEM_NAME, PANTS, SHIRTS, SKINS, randomAvatar, type AvatarSpec,
} from '../../lib/tetratro/avatar'
import Worker from './Worker'
import styles from './Tetratro.module.css'

const PAL: Record<string, string> = { r: '#e2382f', B: '#2b4f9e' }
const swatch = (c: string) => PAL[c] ?? c

/** A tiny version of you wearing one option, so every choice is shown, not described */
function Option({ spec, on, label, onPick }: { spec: AvatarSpec; on: boolean; label: string; onPick: () => void }) {
  return (
    <button className={`${styles.amOpt} ${on ? styles.amOn : ''}`} onClick={onPick} title={label} aria-label={label} aria-pressed={on}>
      <Worker role={spec.item} avatar={spec} pose="idle" t={0} size={40} />
    </button>
  )
}

/**
 * Make your comrade: same pixel style as the brigade. Skin, hair, hat, clothes, extras and what you carry,
 * with your name. Saved on this device, and in the Honour Board's records when the backend is connected.
 */
export default function AvatarMaker({ name: name0, avatar: av0, onSave, onClose }: {
  name: string; avatar: AvatarSpec; onSave: (name: string, avatar: AvatarSpec) => void; onClose: () => void
}) {
  const [a, setA] = useState<AvatarSpec>(av0)
  const [name, setName] = useState(name0)
  const set = (patch: Partial<AvatarSpec>) => setA(cur => ({ ...cur, ...patch }))
  const toggle = (e: string) => setA(cur => ({ ...cur, extras: cur.extras.includes(e) ? cur.extras.filter(x => x !== e) : [...cur.extras, e].slice(-6) }))
  return (
    <div className={styles.modalBack} onClick={onClose}>
      <div className={`${styles.modal} ${styles.am}`} onClick={e => e.stopPropagation()} role="dialog" aria-label="Your comrade">
        <div className={styles.amHead}>
          <div className={styles.amPreview}>
            <Worker role={a.item} avatar={a} pose="idle" animate speed={320} size={112} />
            <Worker role={a.item} avatar={a} pose="up" animate speed={260} size={56} />
            <Worker role={a.item} avatar={a} pose="work" animate speed={220} size={56} />
          </div>
          <div className={styles.amName}>
            <div className={styles.kicker}>Your comrade · ТОВАРИЩ</div>
            <input value={name} maxLength={24} placeholder="Your name, comrade" onChange={e => setName(e.target.value)} aria-label="Your name" />
            <button className={styles.btnGhost} onClick={() => setA(randomAvatar())}>Surprise me</button>
          </div>
        </div>

        <div className={styles.amBody}>
          <section>
            <h4>Skin</h4>
            <div className={styles.amRow}>{SKINS.map((c, i) => <button key={c} className={`${styles.amSw} ${a.skin === i ? styles.amOn : ''}`} style={{ background: c }} onClick={() => set({ skin: i })} aria-label={`Skin ${i + 1}`} />)}</div>
          </section>
          <section>
            <h4>Hair</h4>
            <div className={styles.amRow}>{HAIRS.map(h => <Option key={h} spec={{ ...a, hair: h, hat: 'none' }} on={a.hair === h} label={h} onPick={() => set({ hair: h })} />)}</div>
            <div className={styles.amRow}>{HAIR_COLORS.map((c, i) => <button key={c} className={`${styles.amSw} ${a.hairColor === i ? styles.amOn : ''}`} style={{ background: c }} onClick={() => set({ hairColor: i })} aria-label={`Hair colour ${i + 1}`} />)}</div>
          </section>
          <section>
            <h4>Hat</h4>
            <div className={styles.amRow}>{HATS.map(h => <Option key={h} spec={{ ...a, hat: h }} on={a.hat === h} label={HAT_NAME[h]} onPick={() => set({ hat: h })} />)}</div>
          </section>
          <section>
            <h4>Shirt</h4>
            <div className={styles.amRow}>{SHIRTS.map(c => <button key={c} className={`${styles.amSw} ${a.shirt === c ? styles.amOn : ''}`} style={{ background: swatch(c) }} onClick={() => set({ shirt: c })} aria-label={`Shirt ${c}`} />)}</div>
            <h4>Trousers</h4>
            <div className={styles.amRow}>
              {PANTS.map(c => <button key={c} className={`${styles.amSw} ${a.pants === c ? styles.amOn : ''}`} style={{ background: swatch(c) }} onClick={() => set({ pants: c })} aria-label={`Trousers ${c}`} />)}
              <button className={`${styles.toggle} ${a.bib ? styles.toggleOn : ''}`} onClick={() => set({ bib: !a.bib })} aria-pressed={a.bib}><i />Overalls</button>
            </div>
          </section>
          <section>
            <h4>Extras <small>up to 6</small></h4>
            <div className={styles.amRow}>{EXTRAS.map(e => <Option key={e} spec={{ ...a, extras: a.extras.includes(e) ? a.extras : [...a.extras, e] }} on={a.extras.includes(e)} label={e} onPick={() => toggle(e)} />)}</div>
          </section>
          <section>
            <h4>In your hands</h4>
            <div className={styles.amRow}>{ITEMS.map(it => <Option key={it} spec={{ ...a, item: it }} on={a.item === it} label={ITEM_NAME[it]} onPick={() => set({ item: it })} />)}</div>
          </section>
        </div>

        <div className={styles.modalFoot}>
          <button className={styles.btnGhost} onClick={onClose}>Cancel</button>
          <button className={styles.btnBig} onClick={() => onSave(name.trim(), a)}>Report for duty</button>
        </div>
      </div>
    </div>
  )
}
