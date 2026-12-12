import { useEffect, useMemo, useRef, useState } from 'react'
import { FiShuffle } from 'react-icons/fi'
import {
  ACCESSORIES, EYES, HAIRS, HAIR_COLORS, MOUTHS, OUTFITS, OUTFIT_COLORS, OUTFIT_CULTURE, SKINS, SLOTS, randomAvatar,
  type AvatarSpec, type Culture, type Slot,
} from '../../lib/avanti/avatar'
import { AvatarStage, avatarPortrait, type Pose } from '../../lib/avanti/avatar3d'
import { LANGS, UI, type Lang } from '../../lib/avanti/course'
import { sfx } from '../../lib/avanti/audio'
import styles from './Avanti.module.css'

/** The 3D character on its own canvas. `cheer` is a counter: every change throws confetti. */
export function Avatar3D({ spec, pose = 'idle', cheer = 0, interactive = false, turntable = false, framing = 'full', className }: {
  spec: AvatarSpec; pose?: Pose; cheer?: number; interactive?: boolean; turntable?: boolean; framing?: 'full' | 'bust'; className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const stage = useRef<AvatarStage | null>(null)

  useEffect(() => {
    if (!ref.current) return
    let s: AvatarStage | null = null
    try { s = new AvatarStage(ref.current, { interactive, framing, turntable }); s.setSpec(spec) } catch { /* no WebGL: the canvas stays empty */ }
    stage.current = s
    return () => { s?.dispose(); stage.current = null }
    // the look is applied by the effect below; a new stage only for a new kind of stage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, framing, turntable])
  useEffect(() => { stage.current?.setSpec(spec) }, [spec])
  useEffect(() => { stage.current?.setPose(pose) }, [pose])
  useEffect(() => { if (cheer) stage.current?.celebrate() }, [cheer])

  return <canvas ref={ref} className={`${styles.avatarCanvas} ${className ?? ''}`} />
}

/** A still portrait for small places (top bar, settings) */
export function Portrait({ spec, size = 40 }: { spec: AvatarSpec; size?: number }) {
  const src = useMemo(() => { try { return avatarPortrait(spec, 160) } catch { return '' } }, [spec])
  // a generated data URL: nothing for next/image to optimise
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" width={size} height={size} className={styles.portrait} /> : <span className={styles.portrait} style={{ width: size, height: size }} />
}

type Tab = 'look' | 'outfit' | 'italia' | 'native'

/** Swatches and chips for every part of the character; Italian names, with the translation underneath */
export function AvatarMaker({ spec, onChange, lang }: { spec: AvatarSpec; onChange: (s: AvatarSpec) => void; lang: Lang }) {
  const t = UI[lang]
  const [tab, setTab] = useState<Tab>('look')
  const body = useRef<HTMLDivElement>(null)
  // a fixed-height panel that scrolls inside: a new tab starts at its top without moving anything else
  useEffect(() => { if (body.current) body.current.scrollTop = 0 }, [tab])
  const set = (patch: Partial<AvatarSpec>) => { sfx('select'); onChange({ ...spec, ...patch }) }
  const native = LANGS.find(l => l.id === lang)!

  const swatches = (label: string, list: string[], key: 'skin' | 'hairColor' | 'outfitColor', off = false) => (
    <div className={styles.makerGroup} data-off={off || undefined}>
      <p className={styles.kicker}>{label}</p>
      <div className={styles.swatches}>
        {list.map(c => <button key={c} type="button" className={styles.swatch} style={{ background: c }} disabled={off} aria-pressed={!off && spec[key] === c} aria-label={c} onClick={() => set({ [key]: c })} />)}
      </div>
    </div>
  )
  const chips = <K extends 'hair' | 'eyes' | 'mouth' | 'outfit'>(label: string, list: { id: string; it: string; tr: Record<Lang, string> }[], key: K) => (
    <div className={styles.makerGroup}>
      <p className={styles.kicker}>{label}</p>
      <div className={styles.chips}>
        {list.map(o => <button key={o.id} type="button" className={styles.chip} aria-pressed={spec[key] === o.id} onClick={() => set({ [key]: o.id } as Partial<AvatarSpec>)}>{o.it}<small>{o.tr[lang]}</small></button>)}
      </div>
    </div>
  )
  const culture = (c: Culture) => SLOTS.map(slot => {
    const items = ACCESSORIES.filter(a => a.slot === slot.id && (a.culture === c || (c === 'it' && a.id.startsWith('all-'))))
    if (!items.length) return null
    return (
      <div key={slot.id} className={styles.makerGroup}>
        <p className={styles.kicker}>{slot.it} · {slot.tr[lang]}</p>
        <div className={styles.chips}>
          {items.map(a => (
            <button key={a.id} type="button" className={styles.chip} aria-pressed={spec[slot.id] === a.id}
              onClick={() => set({ [slot.id]: spec[slot.id] === a.id ? 'none' : a.id } as Partial<AvatarSpec>)}>
              {a.it}<small>{a.tr[lang]}</small>
            </button>
          ))}
          {/* always there, so choosing something doesn't push the rows around */}
          <button type="button" className={`${styles.chip} ${styles.chipNone}`} aria-pressed={!items.some(a => a.id === spec[slot.id])}
            onClick={() => set({ [slot.id]: 'none' } as Partial<Record<Slot, string>>)}>{t.nothing}</button>
        </div>
      </div>
    )
  })

  return (
    <div className={styles.maker}>
      <div className={styles.tabs} role="tablist">
        {([['look', t.look], ['outfit', t.outfit], ['italia', `🇮🇹 ${t.italia}`], ['native', `${t.native} · ${native.name}`]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={styles.tab} onClick={() => { sfx('tap'); setTab(id) }}>{label}</button>
        ))}
        <button type="button" className={`${styles.tab} ${styles.tabIcon}`} onClick={() => { sfx('unlock'); onChange(randomAvatar(lang)) }} aria-label={t.random} title={t.random}><FiShuffle /></button>
      </div>
      <div className={styles.makerBody} ref={body}>
        {tab === 'look' && <>{swatches(t.skin, SKINS, 'skin')}{chips(t.hair, HAIRS, 'hair')}{swatches(t.hairColor, HAIR_COLORS, 'hairColor')}{chips(t.eyes, EYES, 'eyes')}{chips(t.mouth, MOUTHS, 'mouth')}</>}
        {tab === 'outfit' && <>{chips(t.pattern, OUTFITS.filter(o => ['all', 'it', lang].includes(OUTFIT_CULTURE[o.id])), 'outfit')}{swatches(t.colour, OUTFIT_COLORS, 'outfitColor', spec.outfit !== 'plain')}</>}
        {tab === 'italia' && culture('it')}
        {tab === 'native' && culture(lang)}
      </div>
    </div>
  )
}

/** First visit: choose the language, then a name and a character. Called once; everything is saved with the profile. */
export type AdoptResult = 'ok' | 'bad' | 'missing' | 'error'

export function Welcome({ initial, onDone, onLang, onAdopt }: {
  initial: { lang: Lang; name: string; avatar: AvatarSpec }
  onDone: (p: { lang: Lang; name: string; avatar: AvatarSpec }) => void
  onLang: (l: Lang) => void
  /** Continue with another device's code; absent when there is no backend */
  onAdopt?: (code: string) => Promise<AdoptResult>
}) {
  const [step, setStep] = useState<'lang' | 'you'>('lang')
  const [lang, setLang] = useState<Lang>(initial.lang)
  const [name, setName] = useState(initial.name)
  const [avatar, setAvatar] = useState<AvatarSpec>(initial.avatar)
  const [cheer, setCheer] = useState(0)
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState('')
  const [codeMsg, setCodeMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const t = UI[lang]
  const adopt = async () => {
    if (!onAdopt) return
    setBusy(true); setCodeMsg('')
    const r = await onAdopt(code)
    setBusy(false)
    if (r === 'ok') sfx('complete')
    else { sfx('bad'); setCodeMsg(r === 'bad' ? t.codeBad : r === 'missing' ? t.codeNotFound : t.offline) }
  }
  const ok = name.trim().length >= 2

  if (step === 'lang') {
    return (
      <div className={styles.welcome}>
        <div className={styles.welcomeInner}>
          <p className={styles.logoBig}>Avanti<em>!</em></p>
          <h1 className={styles.welcomeTitle}>{t.chooseLang}</h1>
          <p className={styles.dim}>{t.chooseLangSub}</p>
          <div className={styles.langCards}>
            {LANGS.map(l => (
              <button key={l.id} type="button" className={styles.langCard} aria-pressed={lang === l.id} onClick={() => { sfx('select'); setLang(l.id); onLang(l.id) }}>
                <b>{l.name}</b><span>{l.hello}</span>
              </button>
            ))}
          </div>
          <button type="button" className={styles.btn} onClick={() => { sfx('open'); setStep('you') }}>{t.next}</button>
          {onAdopt && !codeOpen && <button type="button" className={styles.linkBtn} onClick={() => { sfx('tap'); setCodeOpen(true) }}>{t.haveCode}</button>}
          {onAdopt && codeOpen && (
            <form className={styles.codeForm} onSubmit={e => { e.preventDefault(); void adopt() }}>
              <label className={styles.field}>
                <span className={styles.kicker}>{t.yourCode}</span>
                <input value={code} onChange={e => setCode(e.target.value)} placeholder={t.codePh} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
              </label>
              {codeMsg && <p className={styles.codeMsg}>{codeMsg}</p>}
              <button type="submit" className={`${styles.btn} ${styles.btnGhost}`} disabled={busy || code.trim().length < 10}>{t.useIt}</button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={styles.welcome}>
      <div className={styles.welcomeYou}>
        <div className={styles.welcomeStage}>
          <Avatar3D spec={avatar} interactive cheer={cheer} />
          <p className={styles.stageHint}>{t.drag}</p>
        </div>
        <div className={styles.welcomeForm}>
          <h1 className={styles.welcomeTitle}>{t.whoAreYou}</h1>
          <label className={styles.field}>
            <span className={styles.kicker}>{t.nameLabel}</span>
            <input value={name} maxLength={18} placeholder={t.namePh} onChange={e => setName(e.target.value)} autoComplete="nickname" />
          </label>
          <p className={styles.kicker}>{t.makeAvatar}</p>
          <AvatarMaker spec={avatar} onChange={setAvatar} lang={lang} />
          <div className={styles.rowBtns}>
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setStep('lang')}>{t.back}</button>
            <button type="button" className={styles.btn} disabled={!ok} onClick={() => { sfx('complete'); setCheer(c => c + 1); setTimeout(() => onDone({ lang, name: name.trim(), avatar }), 900) }}>{t.letsGo}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
