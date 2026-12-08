/**
 * Avanti: a level-by-level Italian grammar course (route /avanti).
 * Course content is in ./chapters.ts: Italian text stays Italian, every explanation is a {en, ru, es, fr} set,
 * and the learner picks once, on the welcome screen, which of those languages the course speaks (saved with
 * their profile, changeable in Settings). Units group the 67 chapters by theme and each is a place in Italy:
 * the map's scenery travels from Rome to Puglia (components/avanti/Scenery.tsx).
 * Inside a chapter the lesson is split into cards (one per paragraph, cut at each heading) with quick checks
 * between them, then each exercise set is its own step.
 */

export type Lang = 'en' | 'ru' | 'es' | 'fr'
export const LANGS: { id: Lang; name: string; hello: string }[] = [
  { id: 'en', name: 'English', hello: "Let's learn Italian" },
  { id: 'ru', name: 'Русский', hello: 'Учим итальянский' },
  { id: 'es', name: 'Español', hello: 'Aprendamos italiano' },
  { id: 'fr', name: 'Français', hello: "Apprenons l'italien" },
]
export const isLang = (x: unknown): x is Lang => LANGS.some(l => l.id === x)

/** Italian text is a plain string; a translatable text carries one version per language */
export type Txt = string | Partial<Record<Lang, string>>
export const tx = (t: Txt | undefined, lang: Lang): string => (t == null ? '' : typeof t === 'string' ? t : t[lang] ?? t.en ?? '')

export interface Item { it: Txt; tr?: Txt }
export type Cell = Txt | Item
export const isItem = (c: Cell): c is Item => typeof c === 'object' && c !== null && 'it' in c

export type Block =
  | { k: 'p' | 'h'; it: Txt; tr: Txt }
  | { k: 'ex' | 'nb'; items: Item[] }
  | { k: 'tip'; tr: Txt }
  | { k: 'tab'; head: Cell[]; rows: Cell[][] }
  | { k: 'machine' }

/** A multiple-choice question: `s` has one ___ gap; `o[0]` is the right answer (options are shuffled on screen) */
export interface Question { s: string; o: string[]; why?: Txt }
export interface ExerciseSet { it: string; tr: Txt; q: Question[] }
export interface Chapter { n: number; it: string; tr: Txt; rules: Block[]; sets: ExerciseSet[] }

/** A unit is a theme and a place: its scenery, its colour and its sky (top / bottom of the gradient) */
export interface Unit {
  id: number; from: number; to: number; it: string; tr: Record<Lang, string>
  place: string; scene: string; color: string; shade: string; sky: [string, string]
}

export const UNITS: Unit[] = [
  { id: 1, from: 1, to: 3, it: 'Articoli e nomi', tr: { en: 'Articles and nouns', ru: 'Артикли и существительные', es: 'Artículos y sustantivos', fr: 'Articles et noms' }, place: 'Roma', scene: 'roma', color: '#f2784b', shade: '#b4431d', sky: ['#3b2f4f', '#5a3b46'] },
  { id: 2, from: 4, to: 6, it: 'Essere e avere', tr: { en: 'Essere and avere', ru: 'Essere и avere', es: 'Essere y avere', fr: 'Essere et avere' }, place: 'Firenze', scene: 'firenze', color: '#f4c84a', shade: '#b48a12', sky: ['#5a3b46', '#4f4458'] },
  { id: 3, from: 7, to: 13, it: 'Il presente', tr: { en: 'The present', ru: 'Настоящее время', es: 'El presente', fr: 'Le présent' }, place: 'Venezia', scene: 'venezia', color: '#4fc28a', shade: '#23845a', sky: ['#4f4458', '#2f4a63'] },
  { id: 4, from: 14, to: 17, it: 'Le preposizioni', tr: { en: 'Prepositions', ru: 'Предлоги', es: 'Las preposiciones', fr: 'Les prépositions' }, place: 'Pisa', scene: 'pisa', color: '#53b4ec', shade: '#1f78ad', sky: ['#2f4a63', '#2b5470'] },
  { id: 5, from: 18, to: 24, it: 'Il passato prossimo', tr: { en: 'The passato prossimo', ru: 'Passato prossimo', es: 'El passato prossimo', fr: 'Le passato prossimo' }, place: 'Napoli', scene: 'napoli', color: '#a88cff', shade: '#6648c4', sky: ['#2b5470', '#2d4d6b'] },
  { id: 6, from: 25, to: 29, it: 'Il futuro', tr: { en: 'The future', ru: 'Будущее время', es: 'El futuro', fr: 'Le futur' }, place: 'Milano', scene: 'milano', color: '#ff86b3', shade: '#c24776', sky: ['#2d4d6b', '#3b4a6b'] },
  { id: 7, from: 30, to: 34, it: 'Aggettivi e possessivi', tr: { en: 'Adjectives and possessives', ru: 'Прилагательные и притяжательные', es: 'Adjetivos y posesivos', fr: 'Adjectifs et possessifs' }, place: 'Sicilia', scene: 'sicilia', color: '#ffa24d', shade: '#bc6213', sky: ['#3b4a6b', '#5c4560'] },
  { id: 8, from: 35, to: 43, it: "L'imperfetto", tr: { en: 'Imperfetto and trapassato', ru: 'Imperfetto и trapassato', es: 'Imperfetto y trapassato', fr: 'Imperfetto et trapassato' }, place: 'Cinque Terre', scene: 'cinqueterre', color: '#3fcab6', shade: '#1a8778', sky: ['#5c4560', '#6b4552'] },
  { id: 9, from: 44, to: 46, it: 'Pronomi, ci e ne', tr: { en: 'Pronouns, ci and ne', ru: 'Местоимения, ci и ne', es: 'Pronombres, ci y ne', fr: 'Pronoms, ci et ne' }, place: 'Dolomiti', scene: 'dolomiti', color: '#e9dd52', shade: '#a2960f', sky: ['#6b4552', '#57405c'] },
  { id: 10, from: 47, to: 51, it: 'I verbi riflessivi', tr: { en: 'Reflexive verbs', ru: 'Возвратные глаголы', es: 'Los verbos reflexivos', fr: 'Les verbes pronominaux' }, place: 'Toscana', scene: 'toscana', color: '#ff917c', shade: '#c0503c', sky: ['#57405c', '#3d3a5e'] },
  { id: 11, from: 52, to: 54, it: 'I pronomi indiretti', tr: { en: 'Indirect pronouns', ru: 'Косвенные местоимения', es: 'Los pronombres indirectos', fr: 'Les pronoms indirects' }, place: 'Costiera Amalfitana', scene: 'amalfi', color: '#afd052', shade: '#6c8c17', sky: ['#3d3a5e', '#2a2f54'] },
  { id: 12, from: 55, to: 59, it: "L'imperativo", tr: { en: 'The imperative', ru: 'Повелительное наклонение', es: 'El imperativo', fr: "L'impératif" }, place: 'Torino', scene: 'torino', color: '#7099ff', shade: '#3557c2', sky: ['#2a2f54', '#1d2346'] },
  { id: 13, from: 60, to: 67, it: 'Il condizionale', tr: { en: 'The conditional', ru: 'Условное наклонение', es: 'El condicional', fr: 'Le conditionnel' }, place: 'Puglia', scene: 'puglia', color: '#ffa6d2', shade: '#c25d90', sky: ['#1d2346', '#141936'] },
]
export const unitOf = (n: number) => UNITS.find(u => n >= u.from && n <= u.to) ?? UNITS[0]

/** One card of the lesson: a heading (optional) and the blocks under it */
export interface Card { title?: { it: Txt; tr: Txt }; blocks: Block[] }

/** Cut a chapter's rules into cards: a new card at every heading, and at the Nota bene and the article machine */
export function lessonCards(c: Chapter): Card[] {
  const cards: Card[] = []
  let cur: Card = { blocks: [] }
  const flush = () => { if (cur.blocks.length || cur.title) cards.push(cur) }
  for (const b of c.rules) {
    if (b.k === 'h') { flush(); cur = { title: { it: b.it, tr: b.tr }, blocks: [] }; continue }
    if ((b.k === 'nb' || b.k === 'machine') && cur.blocks.length) { flush(); cur = { blocks: [] } }
    cur.blocks.push(b)
  }
  flush()
  return cards
}

/** The steps of a chapter: the lesson, then one step per exercise set */
export type Step = { kind: 'lesson' } | { kind: 'set'; i: number }
export const chapterSteps = (c: Chapter): Step[] => [{ kind: 'lesson' }, ...c.sets.map((_, i) => ({ kind: 'set' as const, i }))]

/** Deterministic shuffle, so the options keep their places between visits */
export function shuffled<T>(a: T[], seedText: string): T[] {
  let h = 2166136261
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
    const j = h % (i + 1)
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

export const starsFor = (score: number) => (score >= 0.9 ? 3 : score >= 0.7 ? 2 : 1)

/** Interface text in the learner's language. Italian flavour words (Giusto!, Avanti, Brava/o) stay Italian on purpose. */
type UiKey =
  | 'tagline' | 'chooseLang' | 'chooseLangSub' | 'next' | 'back' | 'whoAreYou' | 'nameLabel' | 'namePh' | 'makeAvatar' | 'random' | 'letsGo'
  | 'look' | 'outfit' | 'italia' | 'native' | 'skin' | 'hair' | 'hairColor' | 'eyes' | 'mouth' | 'pattern' | 'colour' | 'nothing' | 'drag'
  | 'chapter' | 'lesson' | 'exercise' | 'start' | 'continue' | 'check' | 'quickCheck' | 'tapHint' | 'right' | 'lessonDone' | 'setDone'
  | 'firstTry' | 'xp' | 'streak' | 'locked' | 'jump' | 'unlock' | 'cancel' | 'settings' | 'language' | 'showTr' | 'music' | 'sounds'
  | 'reset' | 'resetSure' | 'yes' | 'close' | 'quit' | 'quitSure' | 'quitYes' | 'stay' | 'review' | 'nextStep' | 'toMap' | 'retry'
  | 'of' | 'steps' | 'menu' | 'begin' | 'resume' | 'machine' | 'cards' | 'inARow' | 'profile' | 'editAvatar' | 'save' | 'langNote' | 'end'
  | 'sync' | 'yourCode' | 'codeHelp' | 'copy' | 'copied' | 'useCode' | 'codePh' | 'codeBad' | 'codeNotFound' | 'haveCode' | 'synced' | 'offline' | 'syncing' | 'codeOk' | 'useIt'

export const UI: Record<Lang, Record<UiKey, string>> = {
  en: {
    sync: 'Your progress on other devices', yourCode: 'Your code', codeHelp: 'Type this code on another phone or computer to continue there. Keep it to yourself: it opens your progress.', copy: 'Copy', copied: 'Copied!', useCode: 'Use a code from another device', codePh: 'ABCDE-FGHJK', codeBad: 'That doesn\u2019t look like a code (10 letters and digits).', codeNotFound: 'No progress found for this code.', haveCode: 'I already play on another device', synced: 'Saved online', offline: 'Offline: saved on this device', syncing: 'Saving…', codeOk: 'Welcome back!', useIt: 'Continue with this code',
    tagline: 'Italian grammar, one level at a time', chooseLang: 'Which language do you speak?', chooseLangSub: 'All explanations will be in this language. You can change it later in Settings.',
    next: 'Next', back: 'Back', whoAreYou: 'Who are you?', nameLabel: 'Your name', namePh: 'e.g. Giulia', makeAvatar: 'Make your character', random: 'Surprise me', letsGo: 'Iniziamo!',
    look: 'Look', outfit: 'Clothes', italia: 'Italia', native: 'From home', skin: 'Skin', hair: 'Hair', hairColor: 'Hair colour', eyes: 'Eyes', mouth: 'Mouth',
    pattern: 'Style', colour: 'Colour', nothing: 'None', drag: 'Drag to turn',
    chapter: 'Chapter', lesson: 'Lesson', exercise: 'Exercise', start: 'Start', continue: 'Continue', check: 'Check', quickCheck: 'Quick check',
    tapHint: 'Tap any Italian line to see the translation', right: 'Right answer', lessonDone: 'Lesson complete', setDone: 'Exercise complete',
    firstTry: 'first try', xp: 'XP', streak: 'day streak', locked: 'This chapter is still locked', jump: 'Finish the chapters before it, or open this one now.',
    unlock: 'Open chapter', cancel: 'Cancel', settings: 'Settings', language: 'Explanation language', showTr: 'Always show translations', music: 'Music', sounds: 'Sound effects',
    reset: 'Reset progress', resetSure: 'Really reset all progress? Your name and character stay.', yes: 'Yes, reset', close: 'Close', quit: 'Quit',
    quitSure: 'Leave this step? Answers here won’t be saved.', quitYes: 'Leave', stay: 'Keep going', review: 'Play again', nextStep: 'Next step', toMap: 'Back to the map',
    retry: 'Once more', of: 'of', steps: 'steps', menu: 'Menu', begin: 'Start the journey', resume: 'Continue', machine: 'Pick a word', cards: 'cards', inARow: 'in a row',
    profile: 'Profile', editAvatar: 'Edit character', save: 'Save', langNote: 'Saved with your profile.', end: 'Fine del viaggio. Complimenti!',
  },
  ru: {
    sync: 'Прогресс на других устройствах', yourCode: 'Ваш код', codeHelp: 'Введите этот код на другом телефоне или компьютере, чтобы продолжить там. Никому его не давайте: он открывает ваш прогресс.', copy: 'Копировать', copied: 'Скопировано!', useCode: 'Ввести код с другого устройства', codePh: 'ABCDE-FGHJK', codeBad: 'Это не похоже на код (10 букв и цифр).', codeNotFound: 'Для этого кода ничего не найдено.', haveCode: 'Я уже играю на другом устройстве', synced: 'Сохранено онлайн', offline: 'Нет связи: сохранено на этом устройстве', syncing: 'Сохраняем…', codeOk: 'С возвращением!', useIt: 'Продолжить с этим кодом',
    tagline: 'Итальянская грамматика, уровень за уровнем', chooseLang: 'На каком языке вы говорите?', chooseLangSub: 'Все объяснения будут на этом языке. Его можно поменять потом в настройках.',
    next: 'Дальше', back: 'Назад', whoAreYou: 'Кто вы?', nameLabel: 'Ваше имя', namePh: 'например, Светлана', makeAvatar: 'Создайте персонажа', random: 'Удиви меня', letsGo: 'Iniziamo!',
    look: 'Внешность', outfit: 'Одежда', italia: 'Italia', native: 'Из дома', skin: 'Кожа', hair: 'Причёска', hairColor: 'Цвет волос', eyes: 'Глаза', mouth: 'Рот',
    pattern: 'Стиль', colour: 'Цвет', nothing: 'Нет', drag: 'Потяните, чтобы повернуть',
    chapter: 'Глава', lesson: 'Урок', exercise: 'Упражнение', start: 'Начать', continue: 'Дальше', check: 'Проверить', quickCheck: 'Быстрая проверка',
    tapHint: 'Нажмите на итальянскую строку, чтобы увидеть перевод', right: 'Правильный ответ', lessonDone: 'Урок пройден', setDone: 'Упражнение выполнено',
    firstTry: 'с первой попытки', xp: 'XP', streak: 'дней подряд', locked: 'Эта глава пока закрыта', jump: 'Пройдите предыдущие главы или откройте эту сразу.',
    unlock: 'Открыть главу', cancel: 'Отмена', settings: 'Настройки', language: 'Язык объяснений', showTr: 'Всегда показывать перевод', music: 'Музыка', sounds: 'Звуки',
    reset: 'Сбросить прогресс', resetSure: 'Точно сбросить весь прогресс? Имя и персонаж останутся.', yes: 'Да, сбросить', close: 'Закрыть', quit: 'Выйти',
    quitSure: 'Выйти из этого шага? Ответы не сохранятся.', quitYes: 'Выйти', stay: 'Продолжить', review: 'Ещё раз', nextStep: 'Следующий шаг', toMap: 'К карте',
    retry: 'Ещё раз', of: 'из', steps: 'шагов', menu: 'Меню', begin: 'Начать путешествие', resume: 'Продолжить', machine: 'Выберите слово', cards: 'карточек', inARow: 'подряд',
    profile: 'Профиль', editAvatar: 'Изменить персонажа', save: 'Сохранить', langNote: 'Сохраняется в профиле.', end: 'Fine del viaggio. Complimenti!',
  },
  es: {
    sync: 'Tu progreso en otros dispositivos', yourCode: 'Tu código', codeHelp: 'Escribe este código en otro móvil u ordenador para seguir allí. No lo compartas: abre tu progreso.', copy: 'Copiar', copied: '¡Copiado!', useCode: 'Usar un código de otro dispositivo', codePh: 'ABCDE-FGHJK', codeBad: 'Eso no parece un código (10 letras y números).', codeNotFound: 'No hay progreso con este código.', haveCode: 'Ya juego en otro dispositivo', synced: 'Guardado en línea', offline: 'Sin conexión: guardado en este dispositivo', syncing: 'Guardando…', codeOk: '¡Hola de nuevo!', useIt: 'Seguir con este código',
    tagline: 'Gramática italiana, nivel a nivel', chooseLang: '¿Qué idioma hablas?', chooseLangSub: 'Todas las explicaciones estarán en este idioma. Puedes cambiarlo después en Ajustes.',
    next: 'Siguiente', back: 'Atrás', whoAreYou: '¿Quién eres?', nameLabel: 'Tu nombre', namePh: 'p. ej. Lucía', makeAvatar: 'Crea tu personaje', random: 'Sorpréndeme', letsGo: 'Iniziamo!',
    look: 'Aspecto', outfit: 'Ropa', italia: 'Italia', native: 'De casa', skin: 'Piel', hair: 'Pelo', hairColor: 'Color de pelo', eyes: 'Ojos', mouth: 'Boca',
    pattern: 'Estilo', colour: 'Color', nothing: 'Nada', drag: 'Arrastra para girar',
    chapter: 'Capítulo', lesson: 'Lección', exercise: 'Ejercicio', start: 'Empezar', continue: 'Continuar', check: 'Comprobar', quickCheck: 'Repaso rápido',
    tapHint: 'Toca cualquier línea en italiano para ver la traducción', right: 'Respuesta correcta', lessonDone: 'Lección completada', setDone: 'Ejercicio completado',
    firstTry: 'a la primera', xp: 'XP', streak: 'días seguidos', locked: 'Este capítulo aún está cerrado', jump: 'Termina los capítulos anteriores o ábrelo ahora.',
    unlock: 'Abrir capítulo', cancel: 'Cancelar', settings: 'Ajustes', language: 'Idioma de las explicaciones', showTr: 'Mostrar siempre la traducción', music: 'Música', sounds: 'Efectos de sonido',
    reset: 'Borrar progreso', resetSure: '¿Seguro que quieres borrar todo el progreso? Tu nombre y tu personaje se quedan.', yes: 'Sí, borrar', close: 'Cerrar', quit: 'Salir',
    quitSure: '¿Salir de este paso? Las respuestas no se guardarán.', quitYes: 'Salir', stay: 'Seguir', review: 'Otra vez', nextStep: 'Siguiente paso', toMap: 'Volver al mapa',
    retry: 'Una vez más', of: 'de', steps: 'pasos', menu: 'Menú', begin: 'Empezar el viaje', resume: 'Continuar', machine: 'Elige una palabra', cards: 'tarjetas', inARow: 'seguidas',
    profile: 'Perfil', editAvatar: 'Editar personaje', save: 'Guardar', langNote: 'Se guarda en tu perfil.', end: 'Fine del viaggio. Complimenti!',
  },
  fr: {
    sync: 'Votre progression sur vos autres appareils', yourCode: 'Votre code', codeHelp: 'Tapez ce code sur un autre téléphone ou ordinateur pour continuer là-bas. Gardez-le pour vous : il ouvre votre progression.', copy: 'Copier', copied: 'Copié !', useCode: "Utiliser le code d'un autre appareil", codePh: 'ABCDE-FGHJK', codeBad: "Ce n'est pas un code (10 lettres et chiffres).", codeNotFound: 'Aucune progression pour ce code.', haveCode: 'Je joue déjà sur un autre appareil', synced: 'Enregistré en ligne', offline: 'Hors ligne : enregistré sur cet appareil', syncing: 'Enregistrement…', codeOk: 'Bon retour !', useIt: 'Continuer avec ce code',
    tagline: "La grammaire italienne, niveau par niveau", chooseLang: 'Quelle langue parlez-vous ?', chooseLangSub: 'Toutes les explications seront dans cette langue. Vous pourrez la changer dans les Réglages.',
    next: 'Suivant', back: 'Retour', whoAreYou: 'Qui êtes-vous ?', nameLabel: 'Votre prénom', namePh: 'ex. Camille', makeAvatar: 'Créez votre personnage', random: 'Surprenez-moi', letsGo: 'Iniziamo!',
    look: 'Apparence', outfit: 'Vêtements', italia: 'Italia', native: 'De chez vous', skin: 'Peau', hair: 'Cheveux', hairColor: 'Couleur', eyes: 'Yeux', mouth: 'Bouche',
    pattern: 'Style', colour: 'Couleur', nothing: 'Rien', drag: 'Faites glisser pour tourner',
    chapter: 'Chapitre', lesson: 'Leçon', exercise: 'Exercice', start: 'Commencer', continue: 'Continuer', check: 'Vérifier', quickCheck: 'Petit test',
    tapHint: 'Touchez une ligne en italien pour voir la traduction', right: 'Bonne réponse', lessonDone: 'Leçon terminée', setDone: 'Exercice terminé',
    firstTry: 'du premier coup', xp: 'XP', streak: 'jours de suite', locked: 'Ce chapitre est encore fermé', jump: 'Terminez les chapitres précédents ou ouvrez-le maintenant.',
    unlock: 'Ouvrir le chapitre', cancel: 'Annuler', settings: 'Réglages', language: 'Langue des explications', showTr: 'Toujours afficher la traduction', music: 'Musique', sounds: 'Effets sonores',
    reset: 'Réinitialiser', resetSure: 'Vraiment tout réinitialiser ? Votre prénom et votre personnage restent.', yes: 'Oui, réinitialiser', close: 'Fermer', quit: 'Quitter',
    quitSure: 'Quitter cette étape ? Les réponses ne seront pas enregistrées.', quitYes: 'Quitter', stay: 'Continuer', review: 'Rejouer', nextStep: 'Étape suivante', toMap: 'Retour à la carte',
    retry: 'Encore une fois', of: 'sur', steps: 'étapes', menu: 'Menu', begin: 'Commencer le voyage', resume: 'Continuer', machine: 'Choisissez un mot', cards: 'cartes', inARow: "d'affilée",
    profile: 'Profil', editAvatar: 'Modifier le personnage', save: 'Enregistrer', langNote: 'Enregistré dans votre profil.', end: 'Fine del viaggio. Complimenti!',
  },
}
