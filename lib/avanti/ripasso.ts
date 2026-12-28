import { gameStorage } from '../gameStorage'
import { builds, type Build } from './build'
import { shuffled, type Question, type Txt } from './course'
import { CHAPTERS } from './lessons'
import type { Progress } from './progress'

/**
 * Ripasso: a short mixed round of what the learner has already met. Questions answered wrong come back first, until
 * they're answered right at the first try; then exercises with the weakest scores; then a couple of sentences to
 * build by ear. The list of mistakes lives in this browser only ('avanti-misses').
 */
export type ReviewItem = { key: string; source: number } & ({ q: Question; prompt: Txt } | { b: Build })

const KEY = 'avanti-misses', KEEP = 80, QUESTIONS = 8, BUILDS = 2

const IDS = new Map<Question, string>()
const BY_KEY = new Map<string, { q: Question; prompt: Txt; source: number; set: number; id: string }>()
for (const c of CHAPTERS) c.sets.forEach((s, si) => s.q.forEach((q, qi) => {
  const key = `${c.id}-${si}-${qi}`
  IDS.set(q, key)
  BY_KEY.set(key, { q, prompt: s.tr, source: c.n, set: si, id: c.id })
}))

export function loadMisses(): string[] {
  try {
    const list: unknown = JSON.parse(gameStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((k): k is string => BY_KEY.has(k as string)) : []
  } catch { return [] }
}
function save(list: string[]) { try { gameStorage.setItem(KEY, JSON.stringify(list.slice(-KEEP))) } catch { /* this session only */ } }

/** After an answer: a mistake is remembered, a right first try forgets it */
export function noteAnswer(q: Question, right: boolean) {
  const key = IDS.get(q)
  if (!key) return
  const list = loadMisses(), rest = list.filter(k => k !== key)
  if (!right) save([...rest, key])
  else if (rest.length !== list.length) save(rest)
}
export const clearMisses = () => save([])

export const canReview = (p: Progress) => CHAPTERS.some(c => p.ch[c.id]?.lesson && Object.keys(p.ch[c.id].sets).length)

export function makeReview(p: Progress, seed: string): ReviewItem[] {
  const wrong = shuffled(loadMisses(), seed)
  const practised = [...BY_KEY].filter(([, x]) => p.ch[x.id]?.sets[x.set] != null).map(([key]) => key)
  const score = (key: string) => { const x = BY_KEY.get(key)!; return p.ch[x.id].sets[x.set] }
  // weakest exercises first; the shuffle underneath varies the questions from one round to the next
  const weak = shuffled(practised, seed).sort((a, b) => score(a) - score(b))
  const half = weak.slice(0, Math.max(QUESTIONS * 2, Math.ceil(weak.length / 2)))
  const keys = [...new Set([...wrong.slice(0, QUESTIONS - 2), ...shuffled(half, `${seed}+`), ...weak])].slice(0, QUESTIONS)
  const questions: ReviewItem[] = keys.map(key => { const { q, prompt, source } = BY_KEY.get(key)!; return { key: `${seed}-${key}`, q, prompt, source } })
  const sentences: ReviewItem[] = shuffled(CHAPTERS.filter(c => p.ch[c.id]?.lesson).flatMap(c => builds(c).map(b => ({ b, source: c.n, key: `${seed}-${c.id}-${b.it}` }))).map((x, i) => ({ ...x, i })), seed).slice(0, BUILDS)
  return shuffled([...questions, ...sentences], seed)
}

export const reviewText = {
  en: { title: 'Review', sub: 'Ten quick ones from what you’ve done', wrong: 'to fix', again: 'Another round', done: 'Mistakes come back here until you get them right.' },
  ru: { title: 'Повторение', sub: 'Десять коротких заданий по пройденному', wrong: 'исправить', again: 'Ещё раунд', done: 'Ошибки возвращаются сюда, пока вы не ответите правильно.' },
  es: { title: 'Repaso', sub: 'Diez ejercicios rápidos de lo que ya has hecho', wrong: 'por corregir', again: 'Otra ronda', done: 'Los errores vuelven aquí hasta que los aciertes.' },
  fr: { title: 'Révision', sub: 'Dix questions rapides sur ce que vous avez fait', wrong: 'à corriger', again: 'Encore une série', done: 'Les erreurs reviennent ici jusqu’à la bonne réponse.' },
}
