import Link from 'next/link'
import type { FunctionReturnType } from 'convex/server'
import type { api } from '../convex/_generated/api'
import { FiBookOpen, FiGrid, FiLayers, FiAward } from 'react-icons/fi'
import styles from '../styles/Profile.module.css'

export type ProfileData = FunctionReturnType<typeof api.profiles.mine>
export function PlayerStats({ stats }: { stats: ProfileData['stats'] }) {
  const { avanti: a, chess: c, blocks: t } = stats
  const played = [a?.xp, c?.xp, t?.runs].filter((n) => n && n > 0).length
  const awards = [
    ['Double act', 'Earn XP or finish a run in two games', played >= 2],
    ['All-rounder', 'Make progress in all three games', played === 3],
    ['Study break', 'Earn 100 XP each in Italian and chess', (a?.xp ?? 0) >= 100 && (c?.xp ?? 0) >= 100],
    ['Triple threat', 'Earn Italian XP, a chess star and a Tetratro win', !!(a?.xp && c?.stars && t?.wins)],
  ] as const
  const games = [
    {
      name: 'Avanti!',
      href: '/avanti',
      icon: FiBookOpen,
      score: a?.xp,
      unit: 'XP',
      detail: a ? a.days + ' active days' : 'Learn Italian',
    },
    {
      name: 'Rank & File',
      href: '/rank-and-file',
      icon: FiGrid,
      score: c?.stars,
      unit: 'stars',
      detail: c ? c.xp + ' XP' : 'Practise chess',
    },
    {
      name: 'Tetratro',
      href: '/tetratro',
      icon: FiLayers,
      score: t?.runs,
      unit: 'runs',
      detail: t
        ? t.wins + ' wins · ' + t.best.toLocaleString() + ' best production'
        : 'Plan a production run',
    },
  ]
  return (
    <>
      <div className={styles.grid}>
        {games.map(({ name, href, icon: Icon, score, unit, detail }) => (
          <Link key={href} href={href} className={styles.tile}>
            <Icon size={22} aria-hidden />
            <strong>{name}</strong>
            <span>
              {score === undefined ? '—' : score.toLocaleString()} <small>{unit}</small>
            </span>
            <small>{detail}</small>
          </Link>
        ))}
      </div>
      <h2>
        Achievements{' '}
        <small>
          {awards.filter((a) => a[2]).length} / {awards.length}
        </small>
      </h2>
      <div className={styles.awards}>
        {awards.map(([name, detail, earned]) => (
          <div key={name} className={earned ? styles.earned : styles.locked}>
            <FiAward size={26} aria-hidden />
            <div>
              <strong>{name}</strong>
              <small>
                {earned ? 'Earned' : 'Locked'} · {detail}
              </small>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
