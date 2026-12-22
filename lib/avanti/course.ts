/**
 * Avanti: a level-by-level Italian grammar course (route /avanti).
 * Course content is in ./chapters.ts: Italian text stays Italian, every explanation is a {en, ru, es, fr} set,
 * and the learner picks once, on the welcome screen, which of those languages the course speaks (saved with
 * their profile, changeable in Settings). Units group the chapters by theme and each is a place in Italy:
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
/**
 * A chapter. `id` is permanent (progress is saved under it): the first book's chapters keep their old numbers
 * ('1'…'67'), the ones added from the second book are 'n1'…'n20'. `n` is only the position in the course (1, 2, 3…),
 * given by SYLLABUS below, so chapters can be reordered or added without touching anyone's progress.
 */
export interface Chapter { id: string; n: number; it: string; tr: Txt; rules: Block[]; sets: ExerciseSet[] }

/** A unit is a theme and a place: its scenery panel and its colour. `from`/`to` are positions, worked out from `ids`. */
export interface Unit {
  id: number; ids: string[]; from: number; to: number; it: string; tr: Record<Lang, string>
  place: string; scene: string; color: string; shade: string
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i))
type UnitDef = Omit<Unit, 'id' | 'from' | 'to'>

/**
 * The course, easiest first: the two books merged (the grammar of "Una grammatica italiana per tutti" and the
 * topics of Bueno & Grushevskaya's self-study course), one city per unit, travelling up and down Italy.
 */
const SYLLABUS: UnitDef[] = [
  { ids: ['n1', 'n2', 'n3', '4', 'n4', 'n5'], it: 'Primi passi', tr: { en: 'First steps', ru: 'Первые шаги', es: 'Primeros pasos', fr: 'Premiers pas' }, place: 'Roma', scene: 'roma', color: '#f2784b', shade: '#b4431d' },
  { ids: ['1', '2', '3', '30', 'n11'], it: 'Articoli, nomi e aggettivi', tr: { en: 'Articles, nouns and adjectives', ru: 'Артикли, существительные и прилагательные', es: 'Artículos, sustantivos y adjetivos', fr: 'Articles, noms et adjectifs' }, place: 'Firenze', scene: 'firenze', color: '#f4c84a', shade: '#b48a12' },
  { ids: ['5', '7', 'n6', '8', '11'], it: 'Il presente', tr: { en: 'The present', ru: 'Настоящее время', es: 'El presente', fr: 'Le présent' }, place: 'Venezia', scene: 'venezia', color: '#4fc28a', shade: '#23845a' },
  { ids: ['32', '33', 'n7', '12', 'n9'], it: 'Famiglia, giorni e ore', tr: { en: 'Family, days and times', ru: 'Семья, дни и время', es: 'Familia, días y horas', fr: 'Famille, jours et heures' }, place: 'Bologna', scene: 'bologna', color: '#ff7a59', shade: '#b8452a' },
  { ids: range(14, 17), it: 'Le preposizioni', tr: { en: 'Prepositions', ru: 'Предлоги', es: 'Las preposiciones', fr: 'Les prépositions' }, place: 'Pisa', scene: 'pisa', color: '#53b4ec', shade: '#1f78ad' },
  { ids: ['9', '10', '13', 'n8', '31', 'n10'], it: 'Volere, potere, dovere', tr: { en: 'Want, can, must', ru: 'Хотеть, мочь, быть должным', es: 'Querer, poder, deber', fr: 'Vouloir, pouvoir, devoir' }, place: 'Verona', scene: 'verona', color: '#e06c9f', shade: '#a33467' },
  { ids: ['47', '48', 'n12', 'n13', '6', '34'], it: 'Riflessivi e azioni in corso', tr: { en: 'Reflexives and actions in progress', ru: 'Возвратные глаголы и действия в процессе', es: 'Reflexivos y acciones en curso', fr: 'Pronominaux et actions en cours' }, place: 'Lago di Como', scene: 'como', color: '#5cc3d6', shade: '#237f92' },
  { ids: [...range(18, 24), '49'], it: 'Il passato prossimo', tr: { en: 'The passato prossimo', ru: 'Passato prossimo', es: 'El passato prossimo', fr: 'Le passato prossimo' }, place: 'Napoli', scene: 'napoli', color: '#a88cff', shade: '#6648c4' },
  { ids: ['44', '45', '46', '52', 'n14', '53', '54'], it: 'I pronomi', tr: { en: 'Pronouns', ru: 'Местоимения', es: 'Los pronombres', fr: 'Les pronoms' }, place: 'Milano', scene: 'milano', color: '#ff86b3', shade: '#c24776' },
  { ids: ['n15', 'n16', 'n17'], it: 'Fare paragoni', tr: { en: 'Making comparisons', ru: 'Сравнения', es: 'Comparar', fr: 'Faire des comparaisons' }, place: 'Sicilia', scene: 'sicilia', color: '#ffa24d', shade: '#bc6213' },
  { ids: [...range(35, 40), 'n18'], it: "L'imperfetto", tr: { en: 'The imperfetto', ru: 'Imperfetto', es: 'El imperfetto', fr: "L'imperfetto" }, place: 'Cinque Terre', scene: 'cinqueterre', color: '#3fcab6', shade: '#1a8778' },
  { ids: ['41', '42', '43', '50'], it: 'Imperfetto e trapassato', tr: { en: 'Imperfetto and trapassato', ru: 'Imperfetto и trapassato', es: 'Imperfetto y trapassato', fr: 'Imperfetto et trapassato' }, place: 'Dolomiti', scene: 'dolomiti', color: '#e9dd52', shade: '#a2960f' },
  { ids: range(25, 29), it: 'Il futuro', tr: { en: 'The future', ru: 'Будущее время', es: 'El futuro', fr: 'Le futur' }, place: 'Toscana', scene: 'toscana', color: '#ff917c', shade: '#c0503c' },
  { ids: ['51', 'n19', 'n20'], it: 'Si impersonale e relativi', tr: { en: 'Impersonal si and relative pronouns', ru: 'Безличное si и относительные местоимения', es: 'Si impersonal y relativos', fr: 'Si impersonnel et relatifs' }, place: 'Costiera Amalfitana', scene: 'amalfi', color: '#afd052', shade: '#6c8c17' },
  { ids: range(55, 59), it: "L'imperativo", tr: { en: 'The imperative', ru: 'Повелительное наклонение', es: 'El imperativo', fr: "L'impératif" }, place: 'Torino', scene: 'torino', color: '#7099ff', shade: '#3557c2' },
  { ids: range(60, 67), it: 'Il condizionale', tr: { en: 'The conditional', ru: 'Условное наклонение', es: 'El condicional', fr: 'Le conditionnel' }, place: 'Puglia', scene: 'puglia', color: '#ffa6d2', shade: '#c25d90' },
]

/** Every chapter id in course order */
export const ORDER: string[] = SYLLABUS.flatMap(u => u.ids)
/** Position (1-based) of each chapter id */
export const POS: Record<string, number> = Object.fromEntries(ORDER.map((id, i) => [id, i + 1]))
export const COURSE_LENGTH = ORDER.length

export const UNITS: Unit[] = SYLLABUS.map((u, i) => ({ ...u, id: i + 1, from: POS[u.ids[0]], to: POS[u.ids[u.ids.length - 1]] }))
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
  | 'firstTry' | 'xp' | 'streak' | 'locked' | 'jump' | 'unlock' | 'cancel' | 'settings' | 'language' | 'showTr' | 'music' | 'sounds' | 'onMap'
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
    unlock: 'Open chapter', cancel: 'Cancel', settings: 'Settings', language: 'Explanation language', showTr: 'Always show translations', music: 'Music', sounds: 'Sound effects', onMap: 'Show me to other players (map and leaderboard)',
    reset: 'Reset progress', resetSure: 'Are you sure? This will erase your progress, name and character and return you to the title screen.', yes: 'Yes, reset', close: 'Close', quit: 'Quit',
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
    unlock: 'Открыть главу', cancel: 'Отмена', settings: 'Настройки', language: 'Язык объяснений', showTr: 'Всегда показывать перевод', music: 'Музыка', sounds: 'Звуки', onMap: 'Показывать меня другим игрокам (на карте и в таблице)',
    reset: 'Сбросить прогресс', resetSure: 'Вы уверены? Весь прогресс, имя и персонаж будут удалены. Вы вернётесь на начальный экран.', yes: 'Да, сбросить', close: 'Закрыть', quit: 'Выйти',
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
    unlock: 'Abrir capítulo', cancel: 'Cancelar', settings: 'Ajustes', language: 'Idioma de las explicaciones', showTr: 'Mostrar siempre la traducción', music: 'Música', sounds: 'Efectos de sonido', onMap: 'Mostrarme a otros jugadores (mapa y clasificación)',
    reset: 'Borrar progreso', resetSure: '¿Estás seguro? Se borrarán tu progreso, tu nombre y tu personaje y volverás a la pantalla de inicio.', yes: 'Sí, borrar', close: 'Cerrar', quit: 'Salir',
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
    unlock: 'Ouvrir le chapitre', cancel: 'Annuler', settings: 'Réglages', language: 'Langue des explications', showTr: 'Toujours afficher la traduction', music: 'Musique', sounds: 'Effets sonores', onMap: 'Me montrer aux autres joueurs (carte et classement)',
    reset: 'Réinitialiser', resetSure: 'Tout réinitialiser ? Votre progression, votre prénom et votre personnage seront effacés. Vous reviendrez à l’écran titre.', yes: 'Oui, réinitialiser', close: 'Fermer', quit: 'Quitter',
    quitSure: 'Quitter cette étape ? Les réponses ne seront pas enregistrées.', quitYes: 'Quitter', stay: 'Continuer', review: 'Rejouer', nextStep: 'Étape suivante', toMap: 'Retour à la carte',
    retry: 'Encore une fois', of: 'sur', steps: 'étapes', menu: 'Menu', begin: 'Commencer le voyage', resume: 'Continuer', machine: 'Choisissez un mot', cards: 'cartes', inARow: "d'affilée",
    profile: 'Profil', editAvatar: 'Modifier le personnage', save: 'Enregistrer', langNote: 'Enregistré dans votre profil.', end: 'Fine del viaggio. Complimenti!',
  },
}
