import { tx, type Chapter, type Question, type Txt } from './course'

// A short role-play at the end of each destination's opening lesson.
function scene(en: string, ru: string, es: string, fr: string, s: string, ...o: string[]) {
  return { prompt: { en, ru, es, fr }, q: { s, o } }
}

export const situations: Record<string, { prompt: Txt; q: Question }> = {
  roma: scene('Order a coffee at the counter.', 'Закажите кофе у стойки.', 'Pide un café en la barra.', 'Commandez un café au comptoir.', 'Buongiorno! Un ___, per favore.', 'caffè', 'tè', 'succo'),
  firenze: scene('Ask for a ticket to the Uffizi.', 'Попросите билет в Уффици.', 'Pide una entrada para los Uffizi.', 'Demandez un billet pour les Offices.', 'Vorrei ___ biglietto per gli Uffizi.', 'un', 'uno', 'una'),
  venezia: scene('Ask where the boat to Murano leaves from.', 'Спросите, откуда отправляется катер на Мурано.', 'Pregunta de dónde sale el barco a Murano.', 'Demandez d’où part le bateau pour Murano.', 'Da dove ___ il vaporetto per Murano?', 'parte', 'parti', 'partono'),
  bologna: scene('Book a table for eight o’clock.', 'Закажите столик на восемь часов.', 'Reserva una mesa para las ocho.', 'Réservez une table pour huit heures.', 'Un tavolo per due ___ otto, grazie.', 'alle', 'alla', 'agli'),
  pisa: scene('Ask how to get to the tower.', 'Узнайте, как пройти к башне.', 'Pregunta cómo llegar a la torre.', 'Demandez le chemin de la tour.', 'Come arrivo ___ torre?', 'alla', 'al', 'allo'),
  verona: scene('Ask if you can enter the Arena.', 'Спросите, можно ли войти на Арену.', 'Pregunta si puedes entrar en la Arena.', 'Demandez si vous pouvez entrer dans les arènes.', 'Scusi, ___ entrare nell’Arena?', 'posso', 'puoi', 'possono'),
  como: scene('Say you’re waiting for the ferry.', 'Скажите, что ждёте паром.', 'Di que esperas el ferry.', 'Dites que vous attendez le ferry.', 'Io ___ aspettando il traghetto.', 'sto', 'stai', 'sta'),
  napoli: scene('Tell a friend you ate pizza in Naples.', 'Скажите другу, что ели пиццу в Неаполе.', 'Cuenta que comiste pizza en Nápoles.', 'Racontez que vous avez mangé une pizza à Naples.', 'A Napoli ___ mangiato una pizza.', 'ho', 'sono', 'mi sono'),
  milano: scene('Ask to try on a jacket.', 'Попросите примерить куртку.', 'Pide probarte una chaqueta.', 'Demandez à essayer une veste.', 'Questa giacca è bella. Posso provar___?', 'la', 'lo', 'le'),
  sicilia: scene('Compare two granitas.', 'Сравните две граниты.', 'Compara dos granizados.', 'Comparez deux granités.', 'Quella al limone è meno dolce ___ quella alla mandorla.', 'di', 'che', 'da'),
  cinqueterre: scene('Describe your childhood summers.', 'Расскажите о лете в детстве.', 'Describe tus veranos de infancia.', 'Décrivez vos étés d’enfance.', 'Da piccoli ___ ogni estate a Vernazza.', 'andavamo', 'andavo', 'andava'),
  dolomiti: scene('Say the lift had already closed on arrival.', 'Скажите, что к вашему приходу подъёмник уже закрылся.', 'Di que el telesilla ya había cerrado cuando llegaste.', 'Dites que le télésiège avait déjà fermé à votre arrivée.', 'Quando siamo arrivati, la seggiovia ___ già chiuso.', 'aveva', 'erano', 'avevano'),
  toscana: scene('Tell your host you’ll arrive tomorrow.', 'Сообщите хозяину, что приедете завтра.', 'Di que llegarás mañana.', 'Annoncez votre arrivée pour demain.', 'Domani io ___ a Siena.', 'arriverò', 'arriverà', 'arriverai'),
  amalfi: scene('Ask where to buy bus tickets.', 'Спросите, где купить билеты на автобус.', 'Pregunta dónde comprar billetes de autobús.', 'Demandez où acheter des tickets de bus.', 'Dove si ___ i biglietti per l’autobus?', 'comprano', 'compriamo', 'compri'),
  torino: scene('Direct a friend to the museum.', 'Подскажите другу путь к музею.', 'Guía a un amigo al museo.', 'Indiquez le musée à un ami.', 'Marco, ___ a destra per il Museo Egizio!', 'gira', 'girate', 'girano'),
  puglia: scene('Politely ask for a room by the sea.', 'Вежливо попросите номер у моря.', 'Pide con cortesía una habitación junto al mar.', 'Demandez poliment une chambre au bord de la mer.', 'Buonasera, ___ una camera sul mare, per favore.', 'vorrei', 'vorresti', 'vorrebbero'),
}

// Keep the original explanation and test the same sound or accent in another context.
const sounds = [
  ['In «cinema» la c suona come in ___.', 'cena', 'cane', 'chiave'],
  ['In «chilo» il primo suono è come in ___.', 'cane', 'cinema', 'cipolla'],
  ['In «gente» la g suona come in ___.', 'giro', 'gola', 'ghiro'],
  ['In «ghiro» il suono gh è come in ___.', 'gusto', 'gente', 'gioco'],
  ['In «scena» sc suona come in ___.', 'pesce', 'scala', 'scusa'],
  ['In «scala» sc suona come in ___.', 'scopa', 'sci', 'scena'],
  ['In «coniglio» gli suona come in ___.', 'foglia', 'gloria', 'inglese'],
  ['In «hanno» non si pronuncia la ___.', 'h', 'n', 'a'],
  ['Fra «casa» e «cassa» cambia ___.', 'la doppia s', 'la vocale finale', "l’accento"],
]
const accents = ['Roma è una ___ antica.', '___ sei qui?', 'Un ___ macchiato, grazie.', 'Il museo è chiuso il ___.', 'Il biglietto costa ___ euro.', 'Che ___ prendi al bar?']

/** Minimal pairs: a double consonant changes the word */
export const PAIRS = ['pala, palla', 'caro, carro', 'sete, sette']

export function review(c: Chapter, q: Question, used: Set<Question>): Question {
  if (q === situations.roma.q) return { s: 'Posso avere un ___ macchiato?', o: ['caffè', 'succo', 'bicchiere'] }
  const set = c.sets.find(s => s.q.includes(q))
  if (!set) return q
  if (c.id === 'n1') {
    const i = set.q.indexOf(q)
    if (set === c.sets[0]) {
      const [s, ...o] = sounds[i]
      return { ...q, s, o }
    }
    return { ...q, s: accents[i] }
  }
  // Draw from the same exercise, avoiding questions already selected for review.
  return set.q.find(other => !used.has(other) && other.o[0] === q.o[0]) ??
    set.q.find(other => !used.has(other) && other.why && q.why && tx(other.why, 'en') === tx(q.why, 'en')) ?? q
}
