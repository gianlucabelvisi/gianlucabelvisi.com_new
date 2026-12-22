import { randomAvatar, type AvatarSpec } from './avatar'
import { UNITS, type Lang } from './course'

/**
 * The locals: made-up characters who live on the map, two or three in every city, so the journey never feels empty
 * even when no other learner is about. They stay where they are (they're not learning, they live there), chat with
 * whoever is next to them, wave you goodbye and welcome you like everyone else. Their looks are generated from a
 * fixed seed, so each one is the same person on every visit and every device.
 */
export interface Local { id: string; name: string; avatar: AvatarSpec; at: string }

const NAMES = [
  'Nonna Rosa', 'Giuseppe', 'Chiara', 'Zio Luigi', 'Francesca', 'Matteo', 'Signora Pina', 'Antonio', 'Sofia', 'Lorenzo',
  'Martina', 'Don Pietro', 'Elena', 'Salvatore', 'Beatrice', 'Alessandro', 'Valentina', 'Enzo', 'Carla', 'Davide',
  'Federica', 'Nonno Gino', 'Paola', 'Tommaso', 'Lucia', 'Riccardo', 'Silvia', 'Bruno', 'Teresa', 'Franco',
  'Giovanna', 'Marcello', 'Rita', 'Vittorio', 'Ilaria', 'Pasquale', 'Agnese', 'Carmine', 'Ornella', 'Fabio',
]
const LANGS: Lang[] = ['en', 'ru', 'es', 'fr']

function seeded(seed: number) {
  let h = seed >>> 0
  return () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) / 16777216 }
}

export const LOCALS: Local[] = (() => {
  const out: Local[] = []
  let k = 0
  UNITS.forEach((u, ui) => {
    const rnd = seeded(7919 * (ui + 1))
    const count = 2 + (ui % 3 === 0 ? 1 : 0)
    // two of them usually share a chapter, so there's a conversation to walk into
    const first = u.ids[Math.floor(rnd() * u.ids.length)]
    for (let i = 0; i < count; i++) {
      const at = i === 1 ? first : u.ids[Math.floor(rnd() * u.ids.length)]
      const name = NAMES[k % NAMES.length]
      out.push({ id: `local-${ui}-${i}`, name, at, avatar: randomAvatar(LANGS[k % LANGS.length], seeded(104729 * (k + 3))) })
      k++
    }
  })
  return out
})()

type Exchange = [string, string]
export const PIAZZA_CHAT: Exchange[] = [
  ['Un caffè?', 'Offro io!'],
  ['Che ore sono?', 'È già ora di pranzo!'],
  ['Hai fame?', 'Ho già ordinato.'],
  ['Gelato?', 'Due gusti, grazie!'],
  ['Come va?', 'Non mi lamento.'],
  ['Dov’è la stazione?', 'Sempre dritto!'],
  ['Mi presti la bici?', 'Ha una ruota a terra.'],
  ['Vieni a cena?', 'Porto il dolce!'],
  ['Chi è di turno?', 'Tocca a te!'],
  ['Prendiamo il bus?', 'È appena passato.'],
  ['Piove?', 'Solo sul mio bucato.'],
  ['Facciamo due passi?', 'Fino al bar?'],
  ['Hai visto il gatto?', 'Dorme sul motorino.'],
  ['Sai il congiuntivo?', 'Magari lo sapessi!'],
  ['Come si dice…?', 'A gesti!'],
  ['Ancora cinque minuti?', 'Lo dici da un’ora!'],
]

export const CITY_CHAT: Record<string, Exchange[]> = {
  roma: [['Carbonara con panna?', 'Non qui a Roma!'], ['Hai una moneta?', 'Per la fontana?']],
  firenze: [['Saliamo sul Duomo?', 'Prima un panino.'], ['Quanto costa l’anello?', 'Sul Ponte Vecchio? Tanto.']],
  venezia: [['Taxi?', 'Preferisco il vaporetto.'], ['Acqua alta?', 'Ho gli stivali!']],
  bologna: [['Tortellini?', 'In brodo, grazie!'], ['E se piove?', 'Ci sono i portici!']],
  pisa: [['Mi fai una foto?', 'Reggi tu la torre!'], ['Ti sembra storta?', 'È la foto!']],
  verona: [['Dov’è Romeo?', 'Sotto il balcone.'], ['Stasera all’Arena?', 'Ho due biglietti!']],
  como: [['Andiamo a Bellagio?', 'Ecco il battello!'], ['Che vista!', 'Si vede tutto il lago.']],
  napoli: [['Pizza a portafoglio?', 'Una per mano!'], ['Chi ha pagato?', 'Era un caffè sospeso.']],
  milano: [['Ci vediamo al Duomo?', 'Davanti ai leoni!'], ['Hai fretta?', 'Il tram non aspetta!']],
  sicilia: [['Granita a colazione?', 'Con la brioche!'], ['Nevica?', 'In cima all’Etna!']],
  cinqueterre: [['Quanti gradini!', 'Non contarli!'], ['Il prossimo paese?', 'Dopo la galleria.']],
  dolomiti: [['Manca molto?', 'Vedo il rifugio!'], ['Un fischio?', 'È una marmotta!']],
  toscana: [['Si vendemmia?', 'Prendi le forbici!'], ['Quale strada?', 'Segui i cipressi.']],
  amalfi: [['Che limoni enormi!', 'Ne basta mezzo.'], ['Un’altra curva?', 'Altre cento!']],
  torino: [['Un bicerin?', 'Senza mescolare!'], ['Vedi la Mole?', 'Da qui vedo le Alpi!']],
  puglia: [['Chi fa le orecchiette?', 'Oggi tocca a me!'], ['Hai le chiavi?', 'Del trullo? Sì!']],
}

export const SOLO_CHAT = [
  '♪ Volare…', 'Che profumo!', 'Dove ho le chiavi?', 'Un altro giro…', 'Si sta bene qui.',
  'Ho perso il filo…', 'Oggi vado a piedi.', 'Quasi quasi…', 'Che fame!', 'Ah, eccolo!',
  'Un attimo…', 'Che silenzio!', 'Ora ricordo!', 'Già le cinque?', 'Ci vuole un caffè.',
]
