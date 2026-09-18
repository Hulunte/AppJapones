import {
  serializeProgress,
  type KanjiProgress,
  type KanjiProgressState,
} from '../domain/progress/KanjiProgress'

export type LearningEvent =
  | 'first-exposure-completed'
  | 'correct-answer'
  | 'incorrect-answer'

/**
 * Aplica un evento de aprendizaje al progreso sin modificar el objeto recibido.
 * La primera exposición no se registra como una respuesta.
 */
export function applyLearningEvent(
  progress: KanjiProgress,
  event: LearningEvent,
): KanjiProgress {
  switch (event) {
    case 'first-exposure-completed':
      return completeFirstExposure(progress)
    case 'correct-answer':
      return recordCorrectAnswer(progress)
    case 'incorrect-answer':
      return recordIncorrectAnswer(progress)
  }
}

export function completeFirstExposure(progress: KanjiProgress): KanjiProgress {
  if (progress.state !== 'new') {
    return copyProgress(progress)
  }

  return copyProgress({ ...progress, state: 'kana' })
}

export function recordCorrectAnswer(progress: KanjiProgress): KanjiProgress {
  const correctStreak = progress.correctStreak + 1
  const nextState = stateAfterCorrectAnswer(progress.state, correctStreak)

  return copyProgress({
    ...progress,
    state: nextState,
    correctCount: progress.correctCount + 1,
    correctStreak: nextState === progress.state ? correctStreak : 0,
    incorrectStreak: 0,
  })
}

export function recordIncorrectAnswer(progress: KanjiProgress): KanjiProgress {
  return copyProgress({
    ...progress,
    state: 'kana',
    incorrectCount: progress.incorrectCount + 1,
    correctStreak: 0,
    incorrectStreak: progress.incorrectStreak + 1,
  })
}

function stateAfterCorrectAnswer(
  state: KanjiProgressState,
  correctStreak: number,
): KanjiProgressState {
  if (state === 'kana' && correctStreak >= 2) {
    return 'no-kana'
  }

  if (state === 'no-kana' && correctStreak >= 3) {
    return 'review'
  }

  return state
}

function copyProgress(progress: KanjiProgress): KanjiProgress {
  return serializeProgress(progress) as KanjiProgress
}
