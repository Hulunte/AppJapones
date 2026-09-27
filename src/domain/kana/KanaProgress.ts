import type { KanaScript } from '../../data/kana/KanaCatalog'

export const KANA_MASTERY_STREAK = 3

export type KanaLearningState = 'learning' | 'learned'

export type KanaProgress = Readonly<{
  kanaId: string
  script: KanaScript
  state: KanaLearningState
  correctStreak: number
  correctCount: number
  incorrectCount: number
  lastPracticedAt: number | null
}>

export function createKanaProgress(kanaId: string, script: KanaScript): KanaProgress {
  return Object.freeze({
    kanaId,
    script,
    state: 'learning',
    correctStreak: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastPracticedAt: null,
  })
}

export function recordKanaAnswer(
  progress: KanaProgress,
  isCorrect: boolean,
  practicedAt: number,
): KanaProgress {
  if (!Number.isFinite(practicedAt) || practicedAt < 0) {
    throw new RangeError('practicedAt debe ser un timestamp válido.')
  }

  const correctStreak = isCorrect ? progress.correctStreak + 1 : 0
  return Object.freeze({
    ...progress,
    state: correctStreak >= KANA_MASTERY_STREAK ? 'learned' : 'learning',
    correctStreak,
    correctCount: progress.correctCount + (isCorrect ? 1 : 0),
    incorrectCount: progress.incorrectCount + (isCorrect ? 0 : 1),
    lastPracticedAt: practicedAt,
  })
}

export function deserializeKanaProgress(value: unknown): KanaProgress {
  if (typeof value !== 'object' || value === null) throw new TypeError('El progreso de kana debe ser un objeto.')
  const item = value as Partial<KanaProgress>
  if (typeof item.kanaId !== 'string' || item.kanaId.length === 0) throw new TypeError('kanaId no es válido.')
  if (item.script !== 'hiragana' && item.script !== 'katakana') throw new TypeError('script no es válido.')
  if (item.state !== 'learning' && item.state !== 'learned') throw new TypeError('state no es válido.')
  for (const key of ['correctStreak', 'correctCount', 'incorrectCount'] as const) {
    if (!Number.isInteger(item[key]) || (item[key] as number) < 0) throw new RangeError(`${key} no es válido.`)
  }
  if (item.lastPracticedAt !== null && (!Number.isFinite(item.lastPracticedAt) || (item.lastPracticedAt as number) < 0)) {
    throw new RangeError('lastPracticedAt no es válido.')
  }
  return Object.freeze({
    kanaId: item.kanaId,
    script: item.script,
    state: item.state,
    correctStreak: item.correctStreak as number,
    correctCount: item.correctCount as number,
    incorrectCount: item.incorrectCount as number,
    lastPracticedAt: item.lastPracticedAt as number | null,
  })
}
