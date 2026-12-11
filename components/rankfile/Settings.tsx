import { useEffect, useState } from 'react'
import type { Settings as S } from '../../lib/rankfile/storage'
import { prettyCode } from '../../lib/rankfile/storage'
import Backdrop, { BACKDROPS } from './Backdrop'
import { THEMES } from '../../lib/rankfile/themes'
import Icon, { type IconName } from './Icons'
import styles from './RankFile.module.css'

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={styles.switch} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
}

function Line({ icon, title, desc, children }: { icon: IconName; title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className={styles.setting}>
      <Icon name={icon} />
      <div><b>{title}</b>{desc && <small>{desc}</small>}</div>
      {children}
    </div>
  )
}

/** Sound, music, vibration, leaderboard visibility, and starting over */
export default function Settings({ settings, code, onChange, onClose, onReset, onPreview }: {
  settings: S
  code: string
  onChange: (s: S) => void
  onClose: () => void
  onReset: () => void
  /** play a sample so volume changes can be heard */
  onPreview: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  const set = (patch: Partial<S>) => onChange({ ...settings, ...patch })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator

  return (
    <div className={styles.modalWrap} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Settings">
        <div className={styles.cardHead}><h2>Settings</h2><button className={styles.iconBtn} onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        <h3 className={styles.settingsHead}>Theme</h3>
        <div className={styles.scenes} role="radiogroup" aria-label="Theme">
          {BACKDROPS.map(b => (
            <button key={b.id} className={styles.scene} role="radio" aria-checked={settings.bg === b.id} data-on={settings.bg === b.id ? '1' : undefined} onClick={() => set({ bg: b.id })}>
              <span className={styles.sceneThumb} style={THEMES[b.id].vars as React.CSSProperties}>
                <Backdrop id={b.id} still />
                <span className={styles.thumbUi}><i /><b /><span><u /><u /><u /></span></span>
              </span>
              <small>{b.name}</small>
            </button>
          ))}
        </div>
        <div>
          <Line icon={settings.music ? 'music' : 'musicOff'} title="Music" desc="A calm tune in the background">
            <Toggle on={settings.music} onChange={v => set({ music: v })} label="Music" />
            {settings.music && <input type="range" min={0} max={1} step={0.05} value={settings.musicVol} aria-label="Music volume" onChange={e => set({ musicVol: +e.target.value })} />}
          </Line>
          <Line icon={settings.sound ? 'sound' : 'mute'} title="Sound effects">
            <Toggle on={settings.sound} onChange={v => set({ sound: v })} label="Sound effects" />
            {settings.sound && <input type="range" min={0} max={1} step={0.05} value={settings.sfxVol} aria-label="Sound effects volume" onChange={e => set({ sfxVol: +e.target.value })} onPointerUp={onPreview} onKeyUp={onPreview} />}
          </Line>
          {canVibrate && (
            <Line icon="hand" title="Vibration" desc="A buzz for right and wrong answers (phones)">
              <Toggle on={settings.haptics} onChange={v => set({ haptics: v })} label="Vibration" />
            </Line>
          )}
          <Line icon="globe" title="Public leaderboards" desc={settings.listed ? 'Your name and avatar can appear on the league and score boards' : 'Only your friends see you on boards'}>
            <Toggle on={settings.listed} onChange={v => set({ listed: v })} label="Public leaderboards" />
          </Line>
          <Line icon="cloud" title="Device code" desc={`${prettyCode(code)}: type it on another device (Progress page) to continue there`} />
        </div>
        {!confirm ? (
          <button className={`${styles.linkBtn} ${styles.danger}`} onClick={() => setConfirm(true)}>Start over on this device…</button>
        ) : (
          <div className={styles.tip}>
            <b>Start over?</b>
            <p className={styles.dim}>This device gets a new code and a blank player. Your old progress stays online under {prettyCode(code)}: write it down if you might want it back.</p>
            <div className={styles.row}>
              <button className={`${styles.btn} ${styles.btnDanger}`} onClick={onReset}>Start over</button>
              <button className={styles.btnGhost} onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
