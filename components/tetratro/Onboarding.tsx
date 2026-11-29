import React, { useState } from 'react'
import { CLEARS, KIND_INFO, RANK_NAME } from '../../lib/tetratro/content'
import type { ClearId } from '../../lib/tetratro/types'
import Worker, { PixelIcon } from './Worker'
import styles from './Tetratro.module.css'

/**
 * Onboarding: one-time tips from the Party Instructor at the moments they matter (first visit, first work order,
 * first shift, first payday, first Commissary, first Inspector), and the Handbook, which explains everything any time.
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

export type TipId = 'welcome' | 'order' | 'controls' | 'payday' | 'commissary' | 'inspector' | 'tool' | 'voucher' | 'poster' | 'launch' | 'paint'

function Formula() {
  return (
    <div className={styles.formula}>
      <span className={styles.fC}>Bricks</span><b>×</b><span className={styles.fM}>Zeal</span><b>=</b><span className={styles.fS}>Production</span>
    </div>
  )
}
function KindRow({ kind }: { kind: keyof typeof KIND_INFO }) {
  return <div className={styles.kindRow}><span className={`${styles.kindBadge} ${styles['kb_' + kind]}`}>{KIND_INFO[kind].name}</span><span>{KIND_INFO[kind].short}</span></div>
}

const TIPS: Record<TipId, { title: string; pages: React.ReactNode[] }> = {
  welcome: {
    title: 'Welcome to Tetrograd, comrade',
    pages: [
      <>
        <p>This is Tetris with a <b>quota</b>. Every shift gives you a fixed number of pieces. Clear lines to produce, and reach the target before the pieces run out.</p>
        <Formula />
        <p>Every clear produces <b className={styles.chipsTxt}>Bricks</b> (one per cleared cell, plus the clear&rsquo;s base) multiplied by <b className={styles.multTxt}>Zeal</b>. Bigger clears have much higher Zeal: a Tetris beats four Singles by a mile.</p>
      </>,
      <>
        <p>A run is <b>8 Plans</b>, each with three quotas: Small, Big, and an <b>Inspector</b> who changes a rule. Miss a quota, or top out, and the run is over.</p>
        <p>Between quotas you visit the <b>Commissary</b> and spend kopeki on:</p>
        <KindRow kind="comrade" /><KindRow kind="poster" /><KindRow kind="launch" /><KindRow kind="tool" />
        <p>Comrades are where the big multipliers come from. You already start with one.</p>
      </>,
      <>
        <p><b>No pause, ever.</b> Like real Tetris, gravity runs until the shift ends. Topping out ends the run, unless you still have an <b>Amnesty</b>: the ceiling rises 5 rows and you keep going.</p>
        <p>The board <b>carries over</b> through the three quotas of a Plan, so a messy finish is a debt you pay in the next shift.</p>
        <p className={styles.dim}>The little pixel workers in the panels are your crew: they cheer, sweat and panic with you. The Handbook (top right) explains everything again, and the start screen has a switch to turn these tips off.</p>
      </>,
    ],
  },
  order: {
    title: 'Your work order',
    pages: [<>
      <p>Before each shift you get a work order: the <b>target</b>, how many <b>pieces</b> you have, and the <b>gravity</b> level.</p>
      <p>Gravity = the Plan&rsquo;s base speed + the <b>Pace</b> of your comrades. Strong comrades make the game faster: speed is part of their price.</p>
      <p>You can also <b>skip the queue</b> on Small and Big quotas: no shift, no pay, no Commissary, but you get a free Ticket. The Inspector can&rsquo;t be skipped.</p>
    </>],
  },
  controls: {
    title: 'Controls',
    pages: [<>
      <div className={styles.keysGrid}>
        <span>← →</span><span>move</span>
        <span>↑ or X</span><span>rotate</span>
        <span>Z</span><span>rotate the other way</span>
        <span>↓</span><span>soft drop</span>
        <span>Space</span><span>hard drop</span>
        <span>C</span><span>hold a piece for later (once you buy the Hold Permit)</span>
        <span>B</span><span>Burn: throw the piece away without spending a piece</span>
        <span>1 2 3</span><span>use a Tool from your toolbelt</span>
      </div>
      <p className={styles.dim}>On a phone: drag to move, tap to rotate, flick down to drop, flick up to hold.</p>
      <p>Hit the target and the shift ends at once. Every 3 pieces you didn&rsquo;t need pay 1к. The countdown starts when you close this.</p>
    </>],
  },
  payday: {
    title: 'Payday',
    pages: [<>
      <p>Quota met. You get the quota&rsquo;s reward, 1к for every 3 spare pieces, and <b>interest</b>: 1к for every 5к you hold, up to 5к. Saving pays.</p>
      <p>Big plays pay twice: a Tetris, a T-Spin Triple or a perfect clear also drops a free <b>Tool</b>.</p>
    </>],
  },
  commissary: {
    title: 'The Commissary',
    pages: [<>
      <p>Spend your kopeki here. Every card says what kind it is:</p>
      <KindRow kind="comrade" /><KindRow kind="poster" /><KindRow kind="launch" /><KindRow kind="tool" /><KindRow kind="secret" /><KindRow kind="voucher" />
      <p>Reading a comrade card: <b>▲</b> is the boon, <b>▼</b> the bane, <b>Pace +N</b> is extra gravity while they work. Order matters: put <b className={styles.multTxt}>+Zeal</b> comrades before <b className={styles.multTxt}>×Zeal</b> ones (use the arrows).</p>
      <p>Ranks: {RANK_NAME.C}, {RANK_NAME.U}, {RANK_NAME.R}, {RANK_NAME.L}. Restock to see new cards. When you&rsquo;re ready, clock in.</p>
    </>],
  },
  tool: {
    title: 'Tools',
    pages: [<>
      <div className={styles.tipArt}><PixelIcon id="sickle" size={56} /><PixelIcon id="dynamite" size={56} /><PixelIcon id="crane" size={56} /></div>
      <p>A <b>Tool</b> is something you carry into the shift. It sits on your <b>toolbelt</b> (3 slots) and you use it mid-shift with <b>1</b>, <b>2</b> or <b>3</b>, or the buttons under the board on a phone.</p>
      <p>Tools fix a bad board instead of scoring: the <b>Sickle</b> harvests the bottom row, <b>Dynamite</b> turns your piece into a bomb, the <b>Crane</b> swaps your piece for a straight I. Big clears (Tetris, T-Spin Triple, perfect clear) also drop free Tools at payday.</p>
    </>],
  },
  voucher: {
    title: 'Vouchers',
    pages: [<>
      <div className={styles.tipArt}><PixelIcon id="hold" size={56} /><PixelIcon id="timecard" size={56} /><PixelIcon id="brigade" size={56} /></div>
      <p>A <b>Voucher</b> is a <b>permanent</b> upgrade for the rest of the run. There is one on the counter each visit, and they are the perforated ticket cards.</p>
      <p>Your first should usually be the <b>Hold Permit</b>: in Tetratro, holding a piece aside (C) is not free, you have to buy the right.</p>
    </>],
  },
  poster: {
    title: 'Posters',
    pages: [<>
      <div className={styles.tipArt}><PixelIcon id="redflag" size={56} /></div>
      <p>A <b>Poster</b> is used once, the moment you buy it, and changes a <b>shape</b> for the rest of the run. You choose which shapes.</p>
      <p>Some <b>upgrade</b> a shape (Gold pays kopeki, Glass multiplies Zeal, Steel works while it sits on the board), some change how <b>often</b> it appears, and some <b>paint</b> it.</p>
    </>],
  },
  paint: {
    title: 'What painting does',
    pages: [<>
      <p>Normally every shape has its own colour, so a cleared row is a mix. A <b>Mono Line</b> is a cleared row where every cell is the <b>same colour</b>, and it scores <b>35 × 4</b> instead of a Single&rsquo;s 10 × 1.</p>
      <p>Painting two shapes red makes both of them red. Fill a row only with red pieces and you get a Mono Line. Paint more shapes the same colour and Mono Lines become routine. Painted pieces show their new colour on the board and in the Supply Plan.</p>
    </>],
  },
  launch: {
    title: 'Launches',
    pages: [<>
      <div className={styles.tipArt}><PixelIcon id="rocket" size={56} /></div>
      <p>A <b>Launch</b> levels up one clear type for good: every Mir launch makes all your future Tetrises worth more Bricks and Zeal. Launch the clear you make most.</p>
    </>],
  },
  inspector: {
    title: 'The Inspector',
    pages: [<>
      <p>The third quota of every Plan is an inspection: a higher target and one hostile rule, shown on the work order. You can see who&rsquo;s coming from the start of the Plan, so shop with them in mind.</p>
      <p>Beat the Inspector of Plan 8 and the Plan is fulfilled.</p>
    </>],
  },
}

export function TipCard({ id, onClose }: { id: TipId; onClose: (skipped?: boolean) => void }) {
  const tip = TIPS[id]
  const [page, setPage] = useState(0)
  const last = page === tip.pages.length - 1
  const close = () => { markTip(id); onClose() }
  return (
    <div className={styles.modalBack}>
      <div className={`${styles.modal} ${styles.tip}`} role="dialog" aria-label={tip.title}>
        <div className={styles.tipHead}>
          <Worker role="stamp" pose="work" animate speed={340} hat="peak" shirt="#4b4f7a" size={48} />
          <div>
            <div className={styles.kicker}>Party Instructor{tip.pages.length > 1 ? ` · ${page + 1}/${tip.pages.length}` : ''}</div>
            <h3>{tip.title}</h3>
          </div>
        </div>
        <div className={styles.tipBody}>{tip.pages[page]}</div>
        <div className={styles.modalFoot}>
          <button className={styles.linkBtn} onClick={() => { skipAllTips(); onClose(true) }}>Skip all tips</button>
          {page > 0 && <button className={styles.btnGhost} onClick={() => setPage(p => p - 1)}>Back</button>}
          <button className={styles.btnBig} onClick={() => (last ? close() : setPage(p => p + 1))} autoFocus>{last ? 'Got it' : 'Next'}</button>
        </div>
      </div>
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
          <p>Meet every quota of 8 Plans. Each shift (quota) gives you a piece budget; reach the Production target before it runs out. Missing a quota or topping out ends the run. One <b>Amnesty</b> saves you from a top-out (+5 rows); comrades and Vouchers can give more.</p>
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
          <h3>Comrades in detail</h3>
          <p><b>▲ Boon</b>: what they do for you. <b>▼ Bane</b>: what they cost you in play. <b>Pace +N</b>: extra gravity levels while they work (the part of the boon the bane doesn&rsquo;t pay for). Ranks from cheapest: {RANK_NAME.C}, {RANK_NAME.U}, {RANK_NAME.R}, {RANK_NAME.L}. Firing a comrade pays half their price as severance. They trigger left to right, so +Zeal before ×Zeal.</p>
        </section>
        <section>
          <h3>The rest</h3>
          <p><b>Supply Plan</b>: how often each shape appears. <b>Burns</b>: throw away a piece without spending budget. <b>Tickets</b>: rewards for skipping a Small or Big quota. <b>Inspectors</b>: the third quota of each Plan changes one rule. <b>Kopeki</b>: money; interest pays 1к per 5к held at payday (max 5к). The little pixel workers in the panels are your crew&rsquo;s mascots; the comrades you hire are the cards.</p>
        </section>
        <div className={styles.modalFoot}>
          <button className={styles.btnGhost} onClick={() => { resetTips(); onClose() }}>Replay the tutorial tips</button>
        </div>
      </div>
    </div>
  )
}
