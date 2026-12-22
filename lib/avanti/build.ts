import { shuffled, type Chapter, type Lang, type Txt } from './course'
import { sentence } from './voice'

/**
 * "Ascolta e componi": hear a sentence, then put it together from word tiles. The sentences are the lessons' own
 * examples (shown with their translation), or its exercise sentences where a chapter has no suitable example.
 */
export interface Build { it: string; tr?: Txt; words: string[]; extra: string[] }

const NAMES = new Set(['Marco', 'Luca', 'Anna', 'Giulia', 'Paolo', 'Svetlana', 'Gianluca', 'Maria', 'Sara', 'Carlo', 'Laura', 'Roma', 'Milano', 'Firenze', 'Italia'])
/** è / e, ho / o, ha / a sound (nearly) alike: never offered against each other */
const sound = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036fh]/g, '')
const plain = (s: string) => s.replace(/<[^>]*>/g, '').trim()
/** "Dov'è il bar?" → Dov'è · il · bar: punctuation goes, apostrophes stay */
export const wordsOf = (s: string) => plain(s).replace(/[«»“”"]/g, '').split(/\s+/).map(w => w.replace(/^[.,!?;:…]+|[.,!?;:…]+$/g, '')).filter(Boolean)

const usable = (it: string) => {
  const s = plain(it), n = wordsOf(it).length
  return n >= 3 && n <= 9 && /[.!?]$/.test(s) && !/[—→/=+()·:…«0-9]|[.!?]\s+\S/.test(s)
}

/** The sentences of a chapter that work as a building exercise */
export function builds(c: Chapter): Build[] {
  const examples = c.rules.flatMap(b => (b.k === 'ex' || b.k === 'nb' ? b.items : []))
    .flatMap(x => (typeof x.it === 'string' && usable(x.it) ? [{ it: x.it, tr: x.tr }] : []))
  const pool: { it: string; tr?: Txt }[] = examples.length ? examples
    : c.sets.flatMap(s => s.q.map(q => ({ it: sentence(q.s, q.o[0]) }))).filter(x => usable(x.it))
  const all = [...new Set(pool.flatMap(x => wordsOf(x.it).map(w => w.toLowerCase())))]
  return pool.map(x => {
    const words = wordsOf(x.it), own = new Set(words.map(w => w.toLowerCase())), heard = new Set([...own].map(sound))
    // two words from the chapter's other sentences to tell apart by ear
    return { ...x, words, extra: shuffled(all.filter(w => !own.has(w) && !heard.has(sound(w)) && !NAMES.has(w[0].toUpperCase() + w.slice(1))), x.it).slice(0, 2) }
  })
}

/** The tiles in a stable jumbled order. The first word loses its capital so it doesn't give itself away. */
export function tiles(b: Build): string[] {
  const lower = (w: string) => (/^[A-ZÀÈÉÌÒÙ][a-zàèéìòù']*$/.test(w) && !NAMES.has(w) ? w.toLowerCase() : w)
  return shuffled([lower(b.words[0]), ...b.words.slice(1), ...b.extra], b.it)
}

export const sameWords = (a: string[], b: string[]) => a.length === b.length && a.every((w, i) => w.toLowerCase() === b[i].toLowerCase())

export const buildText: Record<Lang, { title: string; hint: string; clear: string }> = {
  en: { title: 'Listen and build the sentence', hint: 'Tap the words in order. Tap one again to put it back.', clear: 'Your sentence' },
  ru: { title: 'Послушайте и составьте фразу', hint: 'Нажимайте слова по порядку. Нажмите ещё раз, чтобы вернуть слово.', clear: 'Ваша фраза' },
  es: { title: 'Escucha y forma la frase', hint: 'Toca las palabras en orden. Toca otra vez para devolver una.', clear: 'Tu frase' },
  fr: { title: 'Écoutez et composez la phrase', hint: "Touchez les mots dans l'ordre. Touchez à nouveau pour en remettre un.", clear: 'Votre phrase' },
}
