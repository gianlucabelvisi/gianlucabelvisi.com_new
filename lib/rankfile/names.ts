/**
 * Rank & File: keeping player names on the public boards clean. Used by the name box (AvatarMaker) to refuse
 * a name, and by the server (convex/rankfileSocial.ts) on every card it stores and shows, so an old or forced
 * name never reaches a leaderboard: it shows as "Player" plus the public id instead.
 *
 * Words are matched after folding look-alikes (0→o, 1→i, 4→a, $→s, accents, repeated letters, spaces and dots),
 * in English, Italian, Swedish and Danish. Stems that hide inside innocent words ("bass", "Dickens", "peacock")
 * only count as whole words.
 */

/** Matched anywhere in the folded name */
const ANYWHERE = [
  // English
  'fuck', 'fuk', 'fck', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'nigg', 'niga', 'faggot', 'fagot', 'retard', 'rapist',
  'hitler', 'heil', 'nazi', 'kike', 'twat', 'wank', 'pussy', 'penis', 'vagina', 'porn', 'dildo', 'boob', 'asshole', 'arsehole',
  'bastard', 'motherf', 'blowjob', 'handjob', 'jizz', 'semen', 'orgasm', 'molest', 'pedo', 'paedo', 'tranny', 'genocid',
  // Italian
  'puttan', 'troia', 'stronz', 'cazzo', 'cazzi', 'vaffanc', 'merda', 'coglion', 'frocio', 'froci', 'finocchio', 'porcodio',
  'diocane', 'pompino', 'mignott', 'zoccol', 'ricchion',
  // Swedish
  'fitta', 'knulla', 'knull', 'neger', 'horunge', 'kukhuv', 'javlahor',
  // Danish
  'fisse', 'kaelling', 'kneppe', 'luder', 'pikhoved',
]
/** Only as a whole word (they appear inside ordinary words and names) */
const WHOLE = [
  'ass', 'cum', 'tit', 'tits', 'dick', 'cock', 'rape', 'anal', 'spic', 'chink', 'coon', 'fag', 'kkk', 'sex', 'nude', 'nudes', 'hoe',
  'negro', 'figa', 'culo', 'kuk', 'hora', 'bog', 'pik', 'bosse', 'pule', 'ss', 'isis',
]

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '8': 'b', '9': 'g' }

const fold = (s: string) =>
  s.toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[0-9!|@$]/g, c => LEET[c] ?? c)

/** True when the name contains a word that shouldn't be on a public board */
export function badName(raw: string): boolean {
  const f = fold(raw)
  // every letter run, squeezed ("f u c k", "f.u.c.k", "fuuuck" all count)
  const squeezed = f.replace(/[^a-z]/g, '')
  const deduped = squeezed.replace(/(.)\1+/g, '$1')
  if (ANYWHERE.some(w => squeezed.includes(w) || deduped.includes(w))) return true
  const words = f.split(/[^a-z]+/).filter(Boolean)
  return words.some(w => WHOLE.includes(w) || WHOLE.includes(w.replace(/(.)\1+/g, '$1')))
}

/** The name as shown to other players: a clean name, or a neutral one built from the public id */
export function publicName(name: string, publicId: string): string {
  const n = name.trim()
  if (!n) return 'Anonymous player'
  return badName(n) ? `Player ${publicId.slice(0, 4)}` : n
}
