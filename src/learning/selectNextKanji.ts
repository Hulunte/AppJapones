import { Kanji, compareKanjiForLearning } from '../domain/kanji/Kanji'
import { deserializeProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import { orderInitialKanji } from './orderInitialKanji'
import {
  filterUnnecessaryRepetitions,
  type SessionAnswer,
  type SessionSelection,
} from './sessionRepetition'

/**
 * Selecciona el siguiente kanji según los repasos pendientes y el orden inicial.
 */
export function selectNextKanji(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  now: number,
  selections: readonly SessionSelection[] = [],
  answers: readonly SessionAnswer[] = [],
): Kanji | undefined {
  // La llamada con candidatos vacíos valida los datos de la sesión antes de
  // calcular candidatos, sin aplicar todavía ningún filtro de sesión.
  filterUnnecessaryRepetitions([], selections, answers, now)

  const rankedCandidates = rankNextKanjiCandidates(kanji, progress, now)
  const filteredCandidates = filterUnnecessaryRepetitions(
    rankedCandidates,
    selections,
    answers,
    now,
  )

  return filteredCandidates[0] ?? rankedCandidates[0]
}

/**
 * Obtiene los candidatos de la siguiente selección en el orden determinista
 * de prioridad, sin aplicar reglas propias de una sesión.
 */
export function rankNextKanjiCandidates(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  now: number,
): Kanji[] {
  validateRankingInputs(kanji, progress, now)

  const progressByKanjiId = new Map(progress.map((item) => [item.kanjiId, item]))
  const candidates = kanji.map((item) => ({
    kanji: item,
    progress: progressByKanjiId.get(item.id),
  }))

  const pendingReviews = candidates.filter(
    ({ progress: itemProgress }) =>
      itemProgress?.nextReviewAt !== null &&
      itemProgress?.nextReviewAt !== undefined &&
      itemProgress.nextReviewAt <= now,
  ) as Array<{ kanji: Kanji; progress: KanjiProgress }>

  if (pendingReviews.length > 0) {
    return [...pendingReviews].sort(comparePendingReviews).map(({ kanji: item }) => item)
  }

  const activeLearning = candidates.filter(
    ({ progress: itemProgress }) =>
      itemProgress !== undefined &&
      (itemProgress.state === 'kana' || itemProgress.state === 'no-kana') &&
      itemProgress.nextReviewAt === null,
  )

  if (activeLearning.length > 0) {
    return orderInitialKanji(activeLearning.map(({ kanji: item }) => item))
  }

  const newKanji = candidates.filter(
    ({ progress: itemProgress }) => itemProgress === undefined || itemProgress.state === 'new',
  )

  return orderInitialKanji(newKanji.map(({ kanji: item }) => item))
}

function validateRankingInputs(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  now: number,
): void {
  if (!Array.isArray(kanji)) {
    throw new TypeError('kanji debe ser un arreglo.')
  }

  if (!Array.isArray(progress)) {
    throw new TypeError('progress debe ser un arreglo.')
  }

  if (!Number.isInteger(now) || now <= 0) {
    throw new TypeError('now debe ser un timestamp Unix en milisegundos mayor que 0.')
  }

  kanji.forEach((item, index) => {
    if (!(item instanceof Kanji)) {
      throw new TypeError(`kanji[${index}] debe ser una instancia de Kanji.`)
    }
  })

  progress.forEach((item) => {
    deserializeProgress(item)
  })
}

function comparePendingReviews(
  left: { kanji: Kanji; progress: KanjiProgress },
  right: { kanji: Kanji; progress: KanjiProgress },
): number {
  const reviewTimeComparison = left.progress.nextReviewAt! - right.progress.nextReviewAt!

  return reviewTimeComparison !== 0
    ? reviewTimeComparison
    : compareKanjiForLearning(left.kanji, right.kanji)
}
