import { Kanji, compareKanjiForLearning } from '../domain/kanji/Kanji'
import { deserializeProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import { orderInitialKanji } from './orderInitialKanji'
import {
  filterUnnecessaryRepetitions,
  type SessionAnswer,
  type SessionSelection,
} from './sessionRepetition'

export interface RandomSource {
  next(): number
}

/** PRNG pequeño y reproducible para construir vueltas sin usar Math.random(). */
export function createSeededRandomSource(seed: number): RandomSource {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) {
    throw new TypeError('seed debe ser un entero de 32 bits sin signo.')
  }

  let state = seed >>> 0
  return Object.freeze({
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0
      let value = state
      value = Math.imul(value ^ (value >>> 15), value | 1)
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
      return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000
    },
  })
}

/** Crea una semilla distinta por sesión usando la fuente criptográfica local. */
export function createSessionRandomSource(): RandomSource {
  const values = new Uint32Array(1)
  globalThis.crypto.getRandomValues(values)
  return createSeededRandomSource(values[0]!)
}

/**
 * Da más oportunidades de aparecer antes a un kanji olvidado, sin excluir los
 * recién repasados. No pretende medir científicamente el olvido.
 */
export function getPracticeWeight(progress: KanjiProgress | undefined, now: number): number {
  if (
    progress?.lastReviewedAt === null ||
    progress?.lastReviewedAt === undefined ||
    progress.nextReviewAt === null ||
    progress.nextReviewAt === undefined
  ) {
    return 1
  }

  const interval = progress.nextReviewAt - progress.lastReviewedAt
  if (interval <= 0) {
    return 1
  }

  const ratio = Math.max(0, now - progress.lastReviewedAt) / Math.max(1, interval)
  return 1 + Math.min(3, ratio)
}

/** Construye una vuelta completa mediante muestreo ponderado sin reemplazo. */
export function createWeightedPracticeRound(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  now: number,
  randomSource: RandomSource,
): Kanji[] {
  validateRankingInputs(kanji, progress, now)
  const progressByKanjiId = new Map(progress.map((item) => [item.kanjiId, item]))
  const remaining = kanji.map((item) => ({
    item,
    weight: getPracticeWeight(progressByKanjiId.get(item.id), now),
  }))
  const round: Kanji[] = []

  while (remaining.length > 0) {
    const random = randomSource.next()
    if (!Number.isFinite(random) || random < 0 || random >= 1) {
      throw new TypeError('RandomSource.next() debe devolver un número en [0, 1).')
    }

    const totalWeight = remaining.reduce((total, candidate) => total + candidate.weight, 0)
    let threshold = random * totalWeight
    let selectedIndex = remaining.length - 1

    for (let index = 0; index < remaining.length; index += 1) {
      threshold -= remaining[index]!.weight
      if (threshold < 0) {
        selectedIndex = index
        break
      }
    }

    round.push(remaining[selectedIndex]!.item)
    remaining.splice(selectedIndex, 1)
  }

  return round
}

/**
 * Selecciona el siguiente kanji sin permitir que el reinicio de una vuelta se
 * estanque en los primeros cuatro registros del orden inicial.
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
  const lastSelectionByKanjiId = new Map<string, number>()
  for (const selection of selections) {
    lastSelectionByKanjiId.set(
      selection.kanjiId,
      Math.max(lastSelectionByKanjiId.get(selection.kanjiId) ?? 0, selection.sequence),
    )
  }
  const cycleCandidates = [...rankedCandidates].sort((left, right) =>
    (lastSelectionByKanjiId.get(left.id) ?? 0) - (lastSelectionByKanjiId.get(right.id) ?? 0),
  )
  const filteredCandidates = filterUnnecessaryRepetitions(
    cycleCandidates,
    selections,
    answers,
    now,
  )

  return filteredCandidates[0] ?? cycleCandidates[0]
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

  if (newKanji.length > 0) {
    return orderInitialKanji(newKanji.map(({ kanji: item }) => item))
  }

  return orderInitialKanji(candidates.map(({ kanji: item }) => item))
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
