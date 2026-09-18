import { compareKanjiForLearning, type Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'

/**
 * Selecciona el siguiente kanji según los repasos pendientes y el orden inicial.
 */
export function selectNextKanji(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  now: number,
): Kanji | undefined {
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
  )

  if (pendingReviews.length > 0) {
    return [...pendingReviews].sort(comparePendingReviews)[0]?.kanji
  }

  const newKanji = candidates.filter(
    ({ progress: itemProgress }) => itemProgress === undefined || itemProgress.state === 'new',
  )

  return [...newKanji].sort(({ kanji: left }, { kanji: right }) =>
    compareKanjiForLearning(left, right),
  )[0]?.kanji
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
