import type { Lang } from './course'

/** The article machine (the articles chapter): pick a noun, see and hear it with all four articles */
export const CAT = (w: string, g: 'm' | 'f') => {
  const v = /^[aeiou]/i.test(w)
  if (g === 'f') return v ? 'fv' : 'fc'
  return v ? 'mv' : /^(s[^aeiou]|z|y|ps|gn|x|pn)/i.test(w) ? 'mz' : 'mc'
}
export const ART: Record<string, string[]> = { mv: ["l'", 'un', 'gli', 'degli'], mz: ['lo', 'uno', 'gli', 'degli'], mc: ['il', 'un', 'i', 'dei'], fv: ["l'", "un'", 'le', 'delle'], fc: ['la', 'una', 'le', 'delle'] }
export const WHY: Record<string, Record<Lang, string>> = {
  mv: { en: 'masculine + vowel', ru: 'мужской род + гласная', es: 'masculino + vocal', fr: 'masculin + voyelle' },
  mz: { en: 'masculine + s+consonant, z, y, ps, gn, x', ru: 'мужской род + s+согласная, z, y, ps, gn, x', es: 'masculino + s+consonante, z, y, ps, gn, x', fr: 'masculin + s+consonne, z, y, ps, gn, x' },
  mc: { en: 'masculine + consonant', ru: 'мужской род + согласная', es: 'masculino + consonante', fr: 'masculin + consonne' },
  fv: { en: 'feminine + vowel', ru: 'женский род + гласная', es: 'femenino + vocal', fr: 'féminin + voyelle' },
  fc: { en: 'feminine + consonant', ru: 'женский род + согласная', es: 'femenino + consonante', fr: 'féminin + consonne' },
}
export const WORDS: [string, string, 'm' | 'f', Record<Lang, string>][] = [
  ['libro', 'libri', 'm', { en: 'book', ru: 'книга', es: 'libro', fr: 'livre' }], ['zaino', 'zaini', 'm', { en: 'backpack', ru: 'рюкзак', es: 'mochila', fr: 'sac à dos' }],
  ['amico', 'amici', 'm', { en: 'friend', ru: 'друг', es: 'amigo', fr: 'ami' }], ['amica', 'amiche', 'f', { en: 'friend (f.)', ru: 'подруга', es: 'amiga', fr: 'amie' }],
  ['studente', 'studenti', 'm', { en: 'student', ru: 'студент', es: 'estudiante', fr: 'étudiant' }], ['scuola', 'scuole', 'f', { en: 'school', ru: 'школа', es: 'escuela', fr: 'école' }],
  ['albero', 'alberi', 'm', { en: 'tree', ru: 'дерево', es: 'árbol', fr: 'arbre' }], ['psicologo', 'psicologi', 'm', { en: 'psychologist', ru: 'психолог', es: 'psicólogo', fr: 'psychologue' }],
  ['gnomo', 'gnomi', 'm', { en: 'gnome', ru: 'гном', es: 'gnomo', fr: 'gnome' }], ['yogurt', 'yogurt', 'm', { en: 'yoghurt', ru: 'йогурт', es: 'yogur', fr: 'yaourt' }],
  ['isola', 'isole', 'f', { en: 'island', ru: 'остров', es: 'isla', fr: 'île' }], ['zio', 'zii', 'm', { en: 'uncle', ru: 'дядя', es: 'tío', fr: 'oncle' }],
  ['sedia', 'sedie', 'f', { en: 'chair', ru: 'стул', es: 'silla', fr: 'chaise' }], ['ora', 'ore', 'f', { en: 'hour', ru: 'час', es: 'hora', fr: 'heure' }],
]

const join = (art: string, w: string) => (art.endsWith("'") ? art + w : `${art} ${w}`)
/** il/lo/la, i/gli/le, un/uno/una, dei/degli/delle + the noun */
export function forms([s, p, g]: (typeof WORDS)[number]) {
  const a = ART[CAT(s, g)], ap = ART[CAT(p, g)]
  return [['il / lo / la', join(a[0], s)], ['i / gli / le', join(ap[2], p)], ['un / uno / una', join(a[1], s)], ['dei / degli / delle', join(ap[3], p)]] as const
}
