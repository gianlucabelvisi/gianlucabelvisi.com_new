import { shuffled, type Chapter, type Unit } from './course'
import { CHAPTERS } from './lessons'
import { finishLesson, finishSet, type Progress } from './progress'

export const examText = {
  en: { cities: 'Cities', exam: 'Unit exam', rules: 'One question per exercise set. No lessons or second tries. Pass to complete this unit.', need: 'To pass', pass: 'Unit complete', retry: 'Try again', missed: 'Review these chapters' },
  ru: { cities: 'Города', exam: 'Экзамен', rules: 'По одному вопросу из каждого упражнения. Без теории и повторных попыток. Сдайте экзамен, чтобы пройти раздел.', need: 'Для зачёта', pass: 'Раздел пройден', retry: 'Ещё раз', missed: 'Повторите эти главы' },
  es: { cities: 'Ciudades', exam: 'Examen de unidad', rules: 'Una pregunta por ejercicio. Sin teoría ni segundas oportunidades. Aprueba para completar la unidad.', need: 'Para aprobar', pass: 'Unidad completada', retry: 'Reintentar', missed: 'Repasa estos capítulos' },
  fr: { cities: 'Villes', exam: 'Examen de l’unité', rules: 'Une question par exercice. Sans théorie ni deuxième essai. Réussis pour valider l’unité.', need: 'Pour réussir', pass: 'Unité validée', retry: 'Réessayer', missed: 'Chapitres à revoir' },
}

export const required = (total: number) => Math.ceil(total * 0.8)
export const chaptersIn = (unit: Unit) => CHAPTERS.slice(unit.from - 1, unit.to)

export function makeExam(unit: Unit, seed: string) {
  const questions = chaptersIn(unit).flatMap(c => c.sets.map((set, i) => {
    const key = `${seed}-${c.id}-${i}`
    return { key, q: shuffled(set.q, key)[0], prompt: set.tr, source: c.n }
  }))
  return shuffled(questions, seed)
}

// Use the existing best-score format so credit merges across devices.
export function gradeExam(p: Progress, unit: Unit, first: number, total: number) {
  if (!total || first < required(total)) return p
  return chaptersIn(unit).reduce((progress: Progress, c: Chapter) =>
    c.sets.reduce((acc, _, i) => finishSet(acc, c.id, i, first / total), finishLesson(progress, c.id)), p)
}
