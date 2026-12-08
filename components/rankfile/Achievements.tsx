import { ACHIEVEMENTS, type Achievement } from '../../lib/rankfile/achievements'
import Icon, { type IconName } from './Icons'
import styles from './RankFile.module.css'

const GROUPS: Achievement['group'][] = ['Learning', 'Mastery', 'Speed', 'Habit', 'Modes', 'Social']

/** Every achievement, the earned ones lit, grouped */
export default function Achievements({ have }: { have: string[] }) {
  const got = new Set(have)
  const n = ACHIEVEMENTS.filter(a => got.has(a.id)).length
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3>Achievements</h3>
        <span className={styles.dim}>{n} of {ACHIEVEMENTS.length}</span>
      </div>
      <div className={styles.achBar}><div style={{ width: `${(n / ACHIEVEMENTS.length) * 100}%` }} /></div>
      {GROUPS.map(g => (
        <div key={g} className={styles.achGroup}>
          <h4>{g}</h4>
          <div className={styles.achGrid}>
            {ACHIEVEMENTS.filter(a => a.group === g).map(a => (
              <div key={a.id} className={styles.ach} data-on={got.has(a.id) ? '1' : undefined}>
                <span><Icon name={(got.has(a.id) ? a.icon : 'lock') as IconName} /></span>
                <div><b>{a.title}</b><small>{a.desc}</small></div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
