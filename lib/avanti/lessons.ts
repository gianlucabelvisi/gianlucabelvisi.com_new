import { BOOK_ONE } from './chapters'
import { BOOK_TWO } from './chaptersNew'
import { ORDER, POS, type Chapter } from './course'

/**
 * Every chapter of the course, in course order (lib/avanti/course.ts SYLLABUS), each with its permanent `id` and its
 * position `n`. Book one's chapters (./chapters.ts) are known by their old numbers; book two's (./chaptersNew.ts) by 'n1'…
 */
const all = new Map<string, Omit<Chapter, 'n'>>([
  ...BOOK_ONE.map(({ n, ...c }) => [String(n), { ...c, id: String(n) }] as const),
  ...BOOK_TWO.map(c => [c.id, c] as const),
])

export const CHAPTERS: Chapter[] = ORDER.map(id => {
  const c = all.get(id)
  if (!c) throw new Error(`Avanti: chapter ${id} is in the syllabus but has no content`)
  return { ...c, n: POS[id] }
})
