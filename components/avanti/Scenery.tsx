import type { ReactNode } from 'react'
import type { Unit } from '../../lib/avanti/course'
import styles from './Avanti.module.css'

/**
 * The map's scenery: every unit is a place in Italy, from Rome in the morning to Puglia under the stars.
 * Each unit gets a sky (a gradient that continues the previous unit's, so the change is gradual), rolling
 * hills along its bottom and two to four landmarks at the edges (more in the longer units), drawn as soft silhouettes (fill: currentColor,
 * lights in --lamp) so they set the mood without competing with the chapter tiles.
 */

const L = (d: string) => <path d={d} />
const lamp = (x: number, y: number, w = 6, h = 9) => <rect x={x} y={y} width={w} height={h} rx={w / 2} className={styles.lamp} />

/** Small things that recur: a cypress, an umbrella pine, an olive, a lemon tree */
const cypress = (x: number, base: number, h: number) => <path d={`M${x} ${base - h} C${x + 9} ${base - h * 0.6} ${x + 10} ${base - h * 0.2} ${x + 4} ${base} H${x - 4} C${x - 10} ${base - h * 0.2} ${x - 9} ${base - h * 0.6} ${x} ${base - h}Z`} />
const pine = (x: number, base: number) => (
  <g>{L(`M${x - 2} ${base} L${x - 1} ${base - 55} L${x + 2} ${base - 55} L${x + 3} ${base}Z`)}<ellipse cx={x} cy={base - 62} rx="34" ry="12" /><ellipse cx={x - 14} cy={base - 70} rx="20" ry="9" /><ellipse cx={x + 14} cy={base - 71} rx="18" ry="8" /></g>
)
const lemonTree = (x: number, base: number) => (
  <g>{L(`M${x - 3} ${base} Q${x - 4} ${base - 25} ${x} ${base - 40} Q${x + 4} ${base - 25} ${x + 3} ${base}Z`)}<circle cx={x} cy={base - 55} r="24" />
    {[[-10, -60], [8, -48], [12, -66], [-14, -45], [0, -72]].map(([dx, dy], i) => <circle key={i} cx={x + dx} cy={base + dy} r="3.5" className={styles.lemon} />)}</g>
)

const LANDMARKS: Record<string, [ReactNode, ReactNode]> = {
  roma: [
    <g key="colosseo">
      {L('M8 196 V82 Q70 58 128 62 L140 72 L152 64 L192 92 V196Z')}
      {[100, 128, 156].flatMap(y => Array.from({ length: 8 }, (_, i) => lamp(18 + i * 21, y, 11, 18)))}
    </g>,
    <g key="pini">{pine(60, 196)}{pine(140, 196)}</g>,
  ],
  firenze: [
    <g key="duomo">
      {L('M40 196 V128 H130 V196Z')}{L('M44 128 Q85 40 126 128Z')}{L('M80 58 H90 V44 H80Z')}<circle cx="85" cy="40" r="5" />
      {L('M150 196 V70 L160 60 L170 70 V196Z')}{lamp(56, 150)}{lamp(80, 150)}{lamp(104, 150)}{lamp(157, 100)}{lamp(157, 140)}
    </g>,
    <g key="cipressi">{cypress(60, 196, 120)}{cypress(95, 196, 90)}{cypress(130, 196, 140)}</g>,
  ],
  venezia: [
    <g key="palazzo">
      {L('M20 196 V90 H180 V196Z')}{L('M20 90 L100 70 L180 90Z')}
      {[110, 145].flatMap(y => Array.from({ length: 6 }, (_, i) => <path key={`${y}-${i}`} className={styles.lamp} d={`M${34 + i * 25} ${y + 22} V${y + 8} Q${40 + i * 25} ${y} ${46 + i * 25} ${y + 8} V${y + 22}Z`} />))}
    </g>,
    <g key="gondola">
      {L('M10 168 Q100 190 186 150 L190 146 Q100 178 12 160Z')}{L('M180 152 L186 134 L192 136 L188 150Z')}
      {L('M120 166 L122 118 L128 118 L127 166Z')}<circle cx="125" cy="110" r="7" />{L('M100 172 L150 100 L152 102 L104 174Z')}
      {L('M30 196 V140 H34 V196Z')}{L('M44 196 V146 H48 V196Z')}
    </g>,
  ],
  pisa: [
    <g key="torre" transform="rotate(5 100 196)">
      {L('M66 196 V46 H134 V196Z')}{L('M72 46 V30 H128 V46Z')}
      {[60, 80, 100, 120, 140, 160, 180].map(y => <rect key={y} x="64" y={y} width="72" height="3" className={styles.lamp} opacity="0.5" />)}
    </g>,
    <g key="battistero">{L('M40 196 V140 H160 V196Z')}{L('M48 140 Q100 70 152 140Z')}<circle cx="100" cy="92" r="5" />{cypress(178, 196, 80)}</g>,
  ],
  napoli: [
    <g key="vesuvio">
      {L('M0 196 L70 92 L92 104 L116 84 L200 196Z')}
      <circle cx="96" cy="64" r="12" className={styles.smoke} /><circle cx="110" cy="50" r="16" className={styles.smoke} /><circle cx="128" cy="34" r="20" className={styles.smoke} />
    </g>,
    <g key="golfo">{pine(50, 196)}{L('M90 196 V150 H120 V196Z')}{L('M124 196 V138 H156 V196Z')}{L('M160 196 V160 H190 V196Z')}{lamp(100, 160)}{lamp(134, 150)}{lamp(168, 172)}</g>,
  ],
  milano: [
    <g key="duomo-mi">
      {L('M20 196 V112 H180 V196Z')}
      {[24, 44, 64, 84, 116, 136, 156, 176].map(x => L(`M${x - 5} 112 L${x} ${x === 84 || x === 116 ? 70 : 84} L${x + 5} 112Z`))}
      {L('M94 112 L100 30 L106 112Z')}<circle cx="100" cy="26" r="4" className={styles.lemon} />
      {Array.from({ length: 5 }, (_, i) => lamp(42 + i * 28, 140, 10, 22))}
    </g>,
    <g key="galleria">{L('M30 196 V120 H170 V196Z')}{L('M70 120 Q100 70 130 120Z')}{lamp(92, 150, 16, 30)}</g>,
  ],
  sicilia: [
    <g key="tempio">
      {L('M20 196 V180 H180 V196Z')}{L('M26 180 V112 H174 V180Z')}{L('M20 112 L100 80 L180 112Z')}
      {Array.from({ length: 6 }, (_, i) => <rect key={i} x={36 + i * 24} y="118" width="10" height="62" className={styles.lamp} opacity="0.35" />)}
    </g>,
    <g key="limoni">{lemonTree(60, 196)}{lemonTree(140, 196)}</g>,
  ],
  cinqueterre: [
    <g key="case">
      {L('M0 196 L0 120 Q40 100 60 120 L200 90 V196Z')}
      {[[20, 120, 30, 40], [52, 104, 26, 52], [80, 96, 34, 60], [116, 88, 28, 68], [146, 100, 30, 56], [176, 92, 24, 64]].map(([x, y, w, h], i) => (
        <g key={i}><rect x={x} y={y} width={w} height={h} className={styles[`house${i % 4}` as keyof typeof styles]} />{lamp(x + 6, y + 10, 5, 8)}{lamp(x + w - 11, y + 10, 5, 8)}</g>
      ))}
    </g>,
    <g key="barca">{L('M30 176 Q100 196 170 172 L168 166 Q100 186 34 168Z')}{L('M98 170 V110 L140 160Z')}</g>,
  ],
  dolomiti: [
    <g key="cime">
      {L('M0 196 L30 110 L48 128 L70 60 L90 96 L112 40 L132 92 L150 70 L200 196Z')}
      <path className={styles.snow} d="M62 82 L70 60 L80 78 L74 74 Z M104 60 L112 40 L122 62 L114 56Z M144 84 L150 70 L158 86Z" />
    </g>,
    <g key="baita">{L('M50 196 V150 H130 V196Z')}{L('M40 152 L90 116 L140 152Z')}{lamp(66, 164, 12, 14)}{lamp(102, 164, 12, 14)}{cypress(160, 196, 70)}</g>,
  ],
  toscana: [
    <g key="colline">
      {L('M0 196 Q50 140 100 160 T200 140 V196Z')}
      {L('M110 160 V122 H150 V160Z')}{L('M140 122 V96 H150 V122Z')}{L('M106 124 L130 108 L154 124Z')}{lamp(118, 134)}{lamp(134, 134)}
    </g>,
    <g key="viale">{[30, 60, 90, 120, 150, 180].map((x, i) => <g key={x}>{cypress(x, 196, 70 + (i % 2) * 24)}</g>)}</g>,
  ],
  amalfi: [
    <g key="costa">
      {L('M200 196 L200 40 Q150 60 140 100 Q120 120 110 196Z')}
      {[[150, 80], [160, 104], [140, 128], [168, 140], [150, 160]].map(([x, y], i) => <g key={i}><rect x={x} y={y} width="22" height="18" />{lamp(x + 8, y + 5, 5, 7)}</g>)}
      {L('M170 70 Q180 52 190 70Z')}
    </g>,
    <g key="limoni-mare">{lemonTree(50, 196)}{L('M100 186 Q140 196 180 182 L178 176 Q140 188 102 180Z')}{L('M138 180 V140 L162 172Z')}</g>,
  ],
  torino: [
    <g key="mole">
      {L('M70 196 V120 H130 V196Z')}{L('M70 120 L100 58 L130 120Z')}{L('M96 60 V20 L100 4 L104 20 V60Z')}
      {lamp(84, 140, 8, 16)}{lamp(108, 140, 8, 16)}{lamp(97, 30, 6, 8)}
    </g>,
    <g key="alpi">{L('M0 196 L40 120 L70 150 L110 90 L150 140 L200 100 V196Z')}<path className={styles.snow} d="M100 104 L110 90 L120 104Z M34 130 L40 120 L48 132Z" /></g>,
  ],
  puglia: [
    <g key="trulli">
      {[[20, 140], [70, 130], [124, 144]].map(([x, y], i) => (
        <g key={i}>{L(`M${x} 196 V${y + 20} H${x + 50} V196Z`)}{L(`M${x - 2} ${y + 22} L${x + 25} ${y - 24} L${x + 52} ${y + 22}Z`)}<circle cx={x + 25} cy={y - 28} r="4" />{lamp(x + 21, y + 36, 8, 14)}</g>
      ))}
    </g>,
    <g key="ulivo">
      {L('M96 196 Q90 170 100 150 Q92 140 84 132 L90 128 Q100 138 104 146 Q112 132 124 126 L128 130 Q114 142 110 160 Q106 176 110 196Z')}
      <ellipse cx="84" cy="118" rx="30" ry="16" /><ellipse cx="122" cy="112" rx="32" ry="17" /><ellipse cx="104" cy="96" rx="30" ry="15" />
    </g>,
  ],
}

export function Scenery({ unit, next }: { unit: Unit; next?: Unit }) {
  const [a, b] = LANDMARKS[unit.scene] ?? [null, null]
  const night = unit.id >= 11, sun = unit.id <= 2, moon = unit.id === 13
  return (
    <div className={styles.scenery} aria-hidden="true" style={{ background: `linear-gradient(180deg, ${unit.sky[0]}, ${next ? next.sky[0] : unit.sky[1]})` }}>
      {night && <div className={styles.stars} />}
      {sun && <div className={styles.sun} />}
      {moon && <div className={styles.moon} />}
      <svg className={`${styles.landmark} ${styles.landmarkA}`} viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet">{a}</svg>
      <svg className={`${styles.landmark} ${styles.landmarkB}`} viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet">{b}</svg>
      {unit.to - unit.from >= 4 && <svg className={`${styles.landmark} ${styles.landmarkD}`} viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet">{a}</svg>}
      {unit.to - unit.from >= 6 && <svg className={`${styles.landmark} ${styles.landmarkC}`} viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet">{b}</svg>}
      <svg className={styles.hills} viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M0 60 V34 Q60 8 120 28 T240 24 T400 30 V60Z" className={styles.hillFar} />
        <path d="M0 60 V44 Q80 26 160 42 T320 40 T400 46 V60Z" className={styles.hillNear} />
      </svg>
    </div>
  )
}
