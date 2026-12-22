import { isItem, tx } from './course'
import { CHAPTERS } from './lessons'
import { builds } from './build'
import { WORDS, forms } from './machine'
import { PAIRS, review, situations } from './practice'
import { clipId, sayable, sentence, spoken } from './voice'

/** Everything the game can read aloud: clip id → the words. Used to record the clips (scripts/avanti-voice), not by the game itself. */
export function voiceLines(): Record<string, string> {
  const out: Record<string, string> = {}
  const add = (text: unknown) => { if (typeof text === 'string' && sayable(text)) out[clipId(text)] = spoken(text) }
  for (const c of CHAPTERS) {
    add(c.it)
    for (const b of c.rules) {
      if (b.k === 'p' || b.k === 'h') add(b.it)
      else if (b.k === 'ex' || b.k === 'nb') b.items.forEach(i => add(i.it))
      // only the pronunciation chapter has listen buttons in its tables
      else if (b.k === 'tab' && c.id === 'n1') b.rows.forEach(r => r.slice(1).forEach(x => add(tx(isItem(x) ? x.it : x, 'en'))))
    }
    for (const s of c.sets) for (const q of s.q) {
      add(sentence(q.s, q.o[0]))
      if (c.id === 'n1') { const r = review(c, q, new Set()); add(sentence(r.s, r.o[0])) }
    }
  }
  for (const { q } of Object.values(situations)) add(sentence(q.s, q.o[0]))
  const again = review(CHAPTERS[0], situations.roma.q, new Set())
  for (const c of CHAPTERS) builds(c).forEach(b => add(b.it))
  add(sentence(again.s, again.o[0]))
  PAIRS.forEach(add)
  for (const w of WORDS) forms(w).forEach(([, text]) => add(text))
  return out
}
