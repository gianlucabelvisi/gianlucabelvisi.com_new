import { useEffect, useState } from 'react'
import { FiRefreshCw, FiStar } from 'react-icons/fi'
import { CHAPTERS } from '../../lib/avanti/lessons'
import { POS, UI, unitOf, type Lang } from '../../lib/avanti/course'
import { pullLeaders, type Leader } from '../../lib/avanti/sync'
import { Portrait } from './Avatar'
import styles from './Avanti.module.css'

/** Classifica: every real learner by XP, with their character, city and chapters done (convex/avanti.ts `leaderboard`) */
const TEXT: Record<Lang, { sub: string; chapters: string; you: string; empty: string; failed: string; again: string }> = {
  en: { sub: 'Everyone learning here, by XP', chapters: 'chapters', you: 'you', empty: 'Nobody here yet. Finish a lesson and you’re first!', failed: 'The leaderboard can’t be reached right now.', again: 'Try again' },
  ru: { sub: 'Все, кто здесь учится, по XP', chapters: 'глав', you: 'вы', empty: 'Пока никого. Пройдите урок и станьте первыми!', failed: 'Сейчас не удаётся загрузить таблицу.', again: 'Ещё раз' },
  es: { sub: 'Todos los que aprenden aquí, por XP', chapters: 'capítulos', you: 'tú', empty: 'Aún no hay nadie. ¡Termina una lección y serás el primero de la lista!', failed: 'Ahora no se puede cargar la clasificación.', again: 'Reintentar' },
  fr: { sub: 'Tous ceux qui apprennent ici, par XP', chapters: 'chapitres', you: 'vous', empty: 'Personne pour l’instant. Terminez une leçon et prenez la tête !', failed: 'Impossible de charger le classement pour le moment.', again: 'Réessayer' },
}

export function Leaders({ code, lang }: { code: string; lang: Lang }) {
  const x = TEXT[lang], t = UI[lang]
  /** undefined while loading, null when the backend can't be reached */
  const [list, setList] = useState<Leader[] | null | undefined>(undefined)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let alive = true
    void pullLeaders(code).then(r => { if (alive) setList(r) })
    return () => { alive = false }
  }, [code, tries])
  return (
    <>
      <h2 className={styles.sheetTitle}>Classifica</h2>
      <p className={styles.dim}>{x.sub}</p>
      {list === undefined && <p className={styles.leadersWait} role="status" aria-label="…"><FiRefreshCw aria-hidden="true" /></p>}
      {list === null && <>
        <p role="status">{x.failed}</p>
        <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => { setList(undefined); setTries(n => n + 1) }}>{x.again}</button>
      </>}
      {list?.length === 0 && <p>{x.empty}</p>}
      {!!list?.length && (
        <ol className={styles.leaders}>
          {list.map(l => (
            <li key={l.id} className={styles.leader} data-me={l.me || undefined}>
              <span className={styles.leaderRank} data-rank={l.rank}>{l.rank}</span>
              <Portrait spec={l.avatar} size={48} />
              <div>
                <b>{l.name}{l.me && <em>{x.you}</em>}</b>
                <small>{l.at in POS ? `${unitOf(POS[l.at]).place} · ` : ''}{l.chapters}/{CHAPTERS.length} {x.chapters}</small>
                <i aria-hidden="true"><i style={{ width: `${(l.chapters / CHAPTERS.length) * 100}%` }} /></i>
              </div>
              <span className={styles.leaderXp}><FiStar aria-hidden="true" />{l.xp}<small>{t.xp}</small></span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
