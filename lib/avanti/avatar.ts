import type { Lang } from './course'

/**
 * Avanti's avatar: a little 3D character (drawn by ./avatar3d.ts) dressed in a mix of Italian costume pieces
 * and pieces from the learner's own language. Saved as ids, never indices, so new items can be added anywhere.
 * Each accessory sits in one slot (hat, face, neck, held): one item per slot, from either culture.
 */

export type Slot = 'hat' | 'face' | 'neck' | 'held'
export type Culture = 'it' | Lang

export interface AvatarSpec {
  skin: string
  hair: string
  hairColor: string
  eyes: string
  mouth: string
  outfit: string
  outfitColor: string
  hat: string
  face: string
  neck: string
  held: string
}

type Names = Record<Lang, string>
export interface Choice { id: string; it: string; tr: Names }
export interface Accessory extends Choice { slot: Slot; culture: Culture }

const n = (en: string, ru: string, es: string, fr: string): Names => ({ en, ru, es, fr })

export const SKINS = ['#ffe0c7', '#f6c9a0', '#e3a878', '#c58457', '#9a603b', '#6e4126']
export const HAIR_COLORS = ['#1e1a1a', '#4a2c1d', '#8a5a2b', '#d9a441', '#e8d6a8', '#b8432c', '#9aa1ad', '#ff7fae']
export const OUTFIT_COLORS = ['#e8693f', '#3d7bd9', '#4fbf7f', '#f6d047', '#e26d8f', '#7d5bd6', '#fbf3e4', '#26324d']

export const HAIRS: Choice[] = [
  { id: 'none', it: 'Calvo', tr: n('Bald', 'Лысый', 'Calvo', 'Chauve') },
  { id: 'short', it: 'Corti', tr: n('Short', 'Короткие', 'Corto', 'Courts') },
  { id: 'curly', it: 'Ricci', tr: n('Curly', 'Кудрявые', 'Rizado', 'Bouclés') },
  { id: 'bob', it: 'Caschetto', tr: n('Bob', 'Каре', 'Melena', 'Carré') },
  { id: 'bun', it: 'Chignon', tr: n('Bun', 'Пучок', 'Moño', 'Chignon') },
  { id: 'long', it: 'Lunghi', tr: n('Long', 'Длинные', 'Largo', 'Longs') },
]
export const EYES: Choice[] = [
  { id: 'dots', it: 'Puntini', tr: n('Dots', 'Точки', 'Puntos', 'Points') },
  { id: 'happy', it: 'Felici', tr: n('Happy', 'Весёлые', 'Felices', 'Joyeux') },
  { id: 'big', it: 'Grandi', tr: n('Big', 'Большие', 'Grandes', 'Grands') },
  { id: 'wink', it: 'Occhiolino', tr: n('Wink', 'Подмигивание', 'Guiño', "Clin d'œil") },
]
export const MOUTHS: Choice[] = [
  { id: 'smile', it: 'Sorriso', tr: n('Smile', 'Улыбка', 'Sonrisa', 'Sourire') },
  { id: 'open', it: 'Stupore', tr: n('Surprised', 'Удивление', 'Sorpresa', 'Surprise') },
  { id: 'grin', it: 'Risata', tr: n('Grin', 'Смех', 'Risa', 'Rire') },
  { id: 'calm', it: 'Calmo', tr: n('Calm', 'Спокойный', 'Tranquilo', 'Calme') },
]
export const OUTFITS: Choice[] = [
  { id: 'plain', it: 'Tinta unita', tr: n('Plain', 'Однотонный', 'Liso', 'Uni') },
  { id: 'arlecchino', it: 'Arlecchino', tr: n('Harlequin', 'Арлекин', 'Arlequín', 'Arlequin') },
  { id: 'pulcinella', it: 'Pulcinella', tr: n('Pulcinella', 'Пульчинелла', 'Polichinela', 'Polichinelle') },
  { id: 'gondoliere', it: 'Gondoliere', tr: n('Gondolier', 'Гондольер', 'Gondolero', 'Gondolier') },
  { id: 'tartan', it: 'Scozzese', tr: n('Tartan', 'Шотландка', 'Escocés', 'Écossais') },
  { id: 'khokhloma', it: 'Chochloma', tr: n('Khokhloma', 'Хохлома', 'Jojloma', 'Khokhloma') },
  { id: 'lunares', it: 'Pois', tr: n('Polka dots', 'Горошек', 'Lunares', 'Pois') },
  { id: 'mariniere', it: 'Marinara', tr: n('Breton stripes', 'Тельняшка', 'Marinera', 'Marinière') },
]
/** Which outfits belong to which culture (for the tabs); 'plain' is for everyone */
export const OUTFIT_CULTURE: Record<string, Culture | 'all'> = {
  plain: 'all', arlecchino: 'it', pulcinella: 'it', gondoliere: 'it', tartan: 'en', khokhloma: 'ru', lunares: 'es', mariniere: 'fr',
}

export const ACCESSORIES: Accessory[] = [
  // Italia
  { id: 'it-arlecchino', slot: 'hat', culture: 'it', it: 'Cappello di Arlecchino', tr: n("Harlequin's hat", 'Шляпа Арлекина', 'Sombrero de Arlequín', "Chapeau d'Arlequin") },
  { id: 'it-pulcinella', slot: 'hat', culture: 'it', it: 'Coppolone di Pulcinella', tr: n("Pulcinella's tall hat", 'Колпак Пульчинеллы', 'Gorro de Polichinela', 'Bonnet de Polichinelle') },
  { id: 'it-paglietta', slot: 'hat', culture: 'it', it: 'Paglietta', tr: n("Gondolier's boater", 'Канотье гондольера', 'Canotié de gondolero', 'Canotier de gondolier') },
  { id: 'it-chef', slot: 'hat', culture: 'it', it: 'Cappello da cuoco', tr: n("Chef's hat", 'Поварской колпак', 'Gorro de cocinero', 'Toque de chef') },
  { id: 'it-maschera', slot: 'face', culture: 'it', it: 'Maschera veneziana', tr: n('Venetian mask', 'Венецианская маска', 'Máscara veneciana', 'Masque vénitien') },
  { id: 'it-mezzamaschera', slot: 'face', culture: 'it', it: 'Maschera di Pulcinella', tr: n("Pulcinella's mask", 'Маска Пульчинеллы', 'Máscara de Polichinela', 'Masque de Polichinelle') },
  { id: 'it-baffi', slot: 'face', culture: 'it', it: 'Baffoni', tr: n('Handlebar moustache', 'Пышные усы', 'Bigotazo', 'Grosse moustache') },
  { id: 'it-tricolore', slot: 'neck', culture: 'it', it: 'Sciarpa tricolore', tr: n('Tricolour scarf', 'Триколор-шарф', 'Bufanda tricolor', 'Écharpe tricolore') },
  { id: 'it-pizza', slot: 'held', culture: 'it', it: 'Pizza', tr: n('Pizza', 'Пицца', 'Pizza', 'Pizza') },
  { id: 'it-espresso', slot: 'held', culture: 'it', it: 'Espresso', tr: n('Espresso', 'Эспрессо', 'Espresso', 'Espresso') },
  { id: 'it-gelato', slot: 'held', culture: 'it', it: 'Gelato', tr: n('Ice cream', 'Мороженое', 'Helado', 'Glace') },
  { id: 'it-mandolino', slot: 'held', culture: 'it', it: 'Mandolino', tr: n('Mandolin', 'Мандолина', 'Mandolina', 'Mandoline') },
  // English
  { id: 'en-bowler', slot: 'hat', culture: 'en', it: 'Bombetta', tr: n('Bowler hat', 'Котелок', 'Bombín', 'Chapeau melon') },
  { id: 'en-bearskin', slot: 'hat', culture: 'en', it: 'Colbacco della guardia', tr: n("Guard's bearskin", 'Медвежья шапка гвардейца', 'Gorro de la guardia', 'Bonnet de la garde') },
  { id: 'en-monocle', slot: 'face', culture: 'en', it: 'Monocolo', tr: n('Monocle', 'Монокль', 'Monóculo', 'Monocle') },
  { id: 'en-bowtie', slot: 'neck', culture: 'en', it: 'Papillon', tr: n('Bow tie', 'Бабочка', 'Pajarita', 'Nœud papillon') },
  { id: 'en-teacup', slot: 'held', culture: 'en', it: 'Tazza di tè', tr: n('Cup of tea', 'Чашка чая', 'Taza de té', 'Tasse de thé') },
  { id: 'en-umbrella', slot: 'held', culture: 'en', it: 'Ombrello', tr: n('Umbrella', 'Зонт', 'Paraguas', 'Parapluie') },
  // Русский
  { id: 'ru-ushanka', slot: 'hat', culture: 'ru', it: 'Colbacco', tr: n('Ushanka', 'Ушанка', 'Ushanka', 'Chapka') },
  { id: 'ru-kokoshnik', slot: 'hat', culture: 'ru', it: 'Kokošnik', tr: n('Kokoshnik', 'Кокошник', 'Kokoshnik', 'Kokochnik') },
  { id: 'ru-beads', slot: 'neck', culture: 'ru', it: 'Collana di corallo', tr: n('Coral beads', 'Коралловые бусы', 'Collar de coral', 'Collier de corail') },
  { id: 'ru-matryoshka', slot: 'held', culture: 'ru', it: 'Matrioska', tr: n('Matryoshka', 'Матрёшка', 'Matrioska', 'Matriochka') },
  { id: 'ru-balalaika', slot: 'held', culture: 'ru', it: 'Balalaica', tr: n('Balalaika', 'Балалайка', 'Balalaica', 'Balalaïka') },
  // Español
  { id: 'es-cordobes', slot: 'hat', culture: 'es', it: 'Cappello cordovano', tr: n('Cordobés hat', 'Кордовская шляпа', 'Sombrero cordobés', 'Chapeau cordouan') },
  { id: 'es-flor', slot: 'hat', culture: 'es', it: 'Fiore da flamenco', tr: n('Flamenco flower', 'Цветок фламенко', 'Flor de flamenca', 'Fleur de flamenco') },
  { id: 'es-volante', slot: 'neck', culture: 'es', it: 'Gorgiera', tr: n('Ruffled collar', 'Воротник с воланами', 'Volante', 'Collerette') },
  { id: 'es-abanico', slot: 'held', culture: 'es', it: 'Ventaglio', tr: n('Fan', 'Веер', 'Abanico', 'Éventail') },
  { id: 'es-guitarra', slot: 'held', culture: 'es', it: 'Chitarra', tr: n('Guitar', 'Гитара', 'Guitarra', 'Guitare') },
  // Français
  { id: 'fr-beret', slot: 'hat', culture: 'fr', it: 'Basco', tr: n('Beret', 'Берет', 'Boina', 'Béret') },
  { id: 'fr-moustache', slot: 'face', culture: 'fr', it: 'Baffetti', tr: n('Pencil moustache', 'Тонкие усики', 'Bigote fino', 'Fine moustache') },
  { id: 'fr-foulard', slot: 'neck', culture: 'fr', it: 'Foulard', tr: n('Neckerchief', 'Шейный платок', 'Pañuelo', 'Foulard') },
  { id: 'fr-baguette', slot: 'held', culture: 'fr', it: 'Baguette', tr: n('Baguette', 'Багет', 'Baguette', 'Baguette') },
  { id: 'fr-croissant', slot: 'held', culture: 'fr', it: 'Cornetto', tr: n('Croissant', 'Круассан', 'Cruasán', 'Croissant') },
  // everyone
  { id: 'all-glasses', slot: 'face', culture: 'it', it: 'Occhiali', tr: n('Glasses', 'Очки', 'Gafas', 'Lunettes') },
]
export const accessory = (id: string) => ACCESSORIES.find(a => a.id === id)

export const SLOTS: { id: Slot; it: string; tr: Names }[] = [
  { id: 'hat', it: 'Testa', tr: n('Head', 'Голова', 'Cabeza', 'Tête') },
  { id: 'face', it: 'Viso', tr: n('Face', 'Лицо', 'Cara', 'Visage') },
  { id: 'neck', it: 'Collo', tr: n('Neck', 'Шея', 'Cuello', 'Cou') },
  { id: 'held', it: 'In mano', tr: n('In hand', 'В руке', 'En la mano', 'En main') },
]

export const DEFAULT_AVATAR: AvatarSpec = {
  skin: SKINS[1], hair: 'short', hairColor: HAIR_COLORS[1], eyes: 'happy', mouth: 'smile',
  outfit: 'plain', outfitColor: OUTFIT_COLORS[1], hat: 'it-paglietta', face: 'none', neck: 'none', held: 'it-espresso',
}

/** A random character in the learner's culture; pass `rnd` (0 ≤ x < 1) for a repeatable one, as the map's locals do */
export function randomAvatar(lang: Lang, rnd: () => number = Math.random): AvatarSpec {
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
  const mine = (c: Culture, s: Slot) => ACCESSORIES.filter(a => a.culture === c && a.slot === s && !a.id.startsWith('none'))
  const slots: Slot[] = ['hat', 'face', 'neck', 'held']
  const itSlot = pick(slots), natSlot = pick(slots.filter(s => s !== itSlot && mine(lang, s).length))
  const spec: AvatarSpec = {
    skin: pick(SKINS), hair: pick(HAIRS).id, hairColor: pick(HAIR_COLORS), eyes: pick(EYES).id, mouth: pick(MOUTHS).id,
    outfit: rnd() < 0.5 ? 'plain' : pick(OUTFITS.filter(o => ['all', 'it', lang].includes(OUTFIT_CULTURE[o.id]))).id,
    outfitColor: pick(OUTFIT_COLORS), hat: 'none', face: 'none', neck: 'none', held: 'none',
  }
  spec[itSlot] = pick(mine('it', itSlot)).id
  if (natSlot) spec[natSlot] = pick(mine(lang, natSlot)).id
  return spec
}

export function cleanAvatar(a: Partial<AvatarSpec> | undefined): AvatarSpec {
  const s = { ...DEFAULT_AVATAR, ...(a ?? {}) }
  for (const slot of ['hat', 'face', 'neck', 'held'] as Slot[]) if (s[slot] !== 'none' && !accessory(s[slot])) s[slot] = 'none'
  return s
}
