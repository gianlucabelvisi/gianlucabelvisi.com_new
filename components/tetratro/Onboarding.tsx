import React from 'react'
import { CLEARS, FX_INFO, KIND_INFO, RANK_NAME, TAG_INFO, type Tag } from '../../lib/tetratro/content'
import type { ClearId } from '../../lib/tetratro/types'
import styles from './Tetratro.module.css'

/**
 * Onboarding storage (which guided-tour steps were seen, and the on/off switch) and the Handbook,
 * which explains everything any time. The tour itself lives in Tour.tsx.
 */
const KEY = 'tetratro:tips'
function readSeen(): string[] {
  try { return JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as string[] } catch { return [] }
}
function writeSeen(ids: string[]) {
  try { window.localStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* private mode */ }
}
const KEY_ON = 'tetratro:tutorial'
/** The tutorial switch on the start screen (on by default) */
export function tutorialOn(): boolean {
  try { return window.localStorage.getItem(KEY_ON) !== 'off' } catch { return true }
}
export function setTutorial(on: boolean) {
  try { window.localStorage.setItem(KEY_ON, on ? 'on' : 'off') } catch { /* private mode */ }
}
export const tipSeen = (id: string) => !tutorialOn() || readSeen().includes('*') || readSeen().includes(id)
export const markTip = (id: string) => writeSeen([...new Set([...readSeen(), id])])
export const skipAllTips = () => writeSeen(['*'])
export const resetTips = () => writeSeen([])

function Formula() {
  return (
    <div className={styles.formula}>
      <span className={styles.fC}>Bricks</span><b>×</b><span className={styles.fM}>Zeal</span><b>=</b><span className={styles.fS}>Production</span>
    </div>
  )
}
const CLEAR_ORDER: ClearId[] = ['single', 'double', 'triple', 'tetris', 'tspin1', 'tspin2', 'tspin3', 'mono', 'rainbow', 'pentris', 'monotetris']

export function Handbook({ onClose }: { onClose: () => void }) {
  return (
    <div className={styles.modalBack} onClick={onClose}>
      <div className={`${styles.modal} ${styles.handbook}`} onClick={e => e.stopPropagation()} role="dialog" aria-label="Handbook">
        <div className={styles.rowHead}>
          <h2>Worker&rsquo;s Handbook · СПРАВОЧНИК</h2>
          <button className={styles.btnGhost} onClick={onClose}>Close</button>
        </div>
        <section>
          <h3>The goal</h3>
          <p>Meet every quota of 8 Plans. Each shift runs on a clock (90 seconds, 105 for the Inspector): reach the Production target before the whistle, and everything above it is overproduction, which pays up to 6к. Missing a quota or topping out ends the run. One <b>Amnesty</b> saves you from a top-out: the top 5 rows of your stack are pardoned; comrades and Vouchers can give more.</p>
        </section>
        <section>
          <h3>Production</h3>
          <Formula />
          <p>Each clear counts as its best qualifying type. Bricks = the type&rsquo;s base + 1 per cleared cell (2 for pentomino cells) + upgrades. Zeal = the type&rsquo;s base + combo + comrades. A combo (clearing with consecutive pieces) adds +1 Zeal per link. Two hard clears in a row (Tetris, T-Spin) give ×1.5; a perfect clear (empty board) gives ×3.</p>
          <div className={styles.clearTable}>
            {CLEAR_ORDER.map(c => <div key={c}><span>{CLEARS[c].name}{CLEARS[c].secret ? ' (secret)' : ''}</span><span className={styles.chipsTxt}>{CLEARS[c].chips}</span><span>×</span><span className={styles.multTxt}>{CLEARS[c].mult}</span></div>)}
          </div>
          <p className={styles.dim}>Mono Line: a cleared row in one colour. Rainbow Line: a row with all seven colours. Posters can repaint shapes to make these easier.</p>
        </section>
        <section>
          <h3>What&rsquo;s on sale</h3>
          {(['comrade', 'poster', 'launch', 'tool', 'secret', 'voucher'] as const).map(k => (
            <div key={k} className={styles.hbKind}><span className={`${styles.kindBadge} ${styles['kb_' + k]}`}>{KIND_INFO[k].name}</span><p>{KIND_INFO[k].long}</p></div>
          ))}
        </section>
        <section>
          <h3>Builds</h3>
          <p>Every card shows what it does to a clear (<b>{FX_INFO.bricks.name}</b>, <b>{FX_INFO.add.name}</b>, <b>{FX_INFO.mul.name}</b>, <b>{FX_INFO.money.name}</b> or <b>{FX_INFO.rule.name}</b>) and coloured tags for the play style it suits. Cards sharing a tag work together; in the Commissary they wear a ★ “Works with…” ribbon.</p>
          <div className={styles.tags}>{(Object.keys(TAG_INFO) as Tag[]).map(t => <span key={t} style={{ background: TAG_INFO[t].color }}>{TAG_INFO[t].name}</span>)}</div>
        </section>
        <section>
          <h3>Comrades in detail</h3>
          <p><b>▲ Boon</b>: what they do for you. <b>▼ Bane</b>: what they cost you in play. <b>Pace +N</b>: extra gravity levels while they work (the part of the boon the bane doesn&rsquo;t pay for). Ranks from cheapest: {RANK_NAME.C}, {RANK_NAME.U}, {RANK_NAME.R}, {RANK_NAME.L}. Firing a comrade pays half their price as severance. They trigger left to right, so +Zeal before ×Zeal: the Commissary warns you and fixes the order in one tap.</p>
        </section>
        <section>
          <h3>The rest</h3>
          <p><b>Supply Plan</b>: how often each shape appears. <b>Burns</b>: throw away the falling piece. <b>Tickets</b>: rewards for skipping a Small or Big quota. <b>Inspectors</b>: the third quota of each Plan changes one rule. <b>Kopeki</b>: money; interest pays 1к per 5к held at payday (max 5к).</p>
        </section>
        <div className={styles.modalFoot}>
          <button className={styles.btnGhost} onClick={() => { resetTips(); onClose() }}>Replay the guided tour</button>
        </div>
      </div>
    </div>
  )
}
