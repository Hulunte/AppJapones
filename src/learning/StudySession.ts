import { createAnswerRecord } from '../domain/answers/AnswerRecord'
import type { Kanji } from '../domain/kanji/Kanji'
import { createInitialProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import { applyLearningEvent } from './LearningStateTransitions'
import { evaluateAnswer } from './evaluateAnswer'
import { scheduleReview } from './scheduleReview'
import { selectNextKanji } from './selectNextKanji'

/** Estados posibles de una unidad dentro de una sesión de estudio. */
export type StudyState = 'new' | 'kana' | 'no-kana' | 'review'

/** Ciclo de vida de una sesión de estudio. */
export type StudySessionState = 'idle' | 'active' | 'completed'

/** Información inmutable del momento en que la sesión fue finalizada. */
export type StudyCompletion = {
  state: 'completed'
  completedAt: number
  activeKanjiId: string | null
}

export class StudySessionBusyError extends Error {
  public constructor() {
    super('No se puede finalizar la sesión mientras se está guardando una respuesta.')
    this.name = 'StudySessionBusyError'
  }
}

export class StudySessionCompletedError extends Error {
  public constructor() {
    super('La sesión de estudio ya fue finalizada.')
    this.name = 'StudySessionCompletedError'
  }
}

/** Información que el motor entrega a la interfaz para un ejercicio. */
export type StudyPrompt = {
  kanjiId: string
  character: string
  targetReading: {
    kana: string
    romaji?: string
  }
  meaningEs?: string
  state: StudyState
  showKana: boolean
  showRomaji: boolean
  showMeaning: boolean
}

/** Respuesta enviada por la interfaz; el motor normaliza su contenido. */
export type SubmitAnswerCommand = {
  kanjiId: string
  answer: string
}

/** Resultado de procesar una respuesta durante la sesión. */
export type StudyResult = {
  kanjiId: string
  isCorrect: boolean
  nextState: StudyState
  /** Datos resueltos por la sesión para mostrarlos después de persistir la respuesta. */
  character?: string
  targetReading?: {
    romaji?: string
  }
  meaningEs?: string
  /** Respuesta original, disponible para comunicar un error al usuario. */
  submittedAnswer?: string
  /** Lectura canónica resuelta por la sesión. */
  correctReading?: string
  /** Momento del próximo repaso, disponible después de persistirlo. */
  nextReviewAt?: number
}

/** Contrato entre el motor de aprendizaje y la interfaz de estudio. */
export interface StudySession {
  start(now: Date): Promise<StudyPrompt | null>
  submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult>
  next(now: Date): Promise<StudyPrompt | null>
  end(now: Date): Promise<StudyCompletion>
}

/** Dependencia mínima que garantiza que respuesta y progreso se guarden juntos. */
export type StudyPersistence = {
  saveAnswerAndProgress: (record: ReturnType<typeof createAnswerRecord>, progress: KanjiProgress) => Promise<void>
}

export type CreateStudySessionOptions = {
  kanji: readonly Kanji[]
  getProgress: (kanjiId: string) => Promise<KanjiProgress | undefined>
  persistence: StudyPersistence
  createAnswerId: () => string
}

/**
 * Crea una sesión para registrar respuestas. El resultado nunca se expone antes
 * de que la transacción de persistencia haya terminado correctamente.
 */
export function createStudySession(options: CreateStudySessionOptions): StudySession {
  let completion: StudyCompletion | null = null
  let state: StudySessionState = 'idle'
  let activePrompt: StudyPrompt | null = null
  let isSubmitting = false

  return {
    async start(now: Date): Promise<StudyPrompt | null> {
      throwIfCompleted(completion)
      const timestamp = getValidTimestamp(now)
      state = 'active'
      const progress = await Promise.all(options.kanji.map(async (kanji) => options.getProgress(kanji.id)))
      const selectedKanji = selectNextKanji(
        options.kanji,
        progress.filter((item): item is KanjiProgress => item !== undefined),
        timestamp,
      )

      if (!selectedKanji) {
        activePrompt = null
        return null
      }

      const selectedProgress = progress[options.kanji.indexOf(selectedKanji)]
        ?? createInitialProgress(selectedKanji.id)

      activePrompt = createStudyPrompt(selectedKanji, selectedProgress.state)
      return activePrompt
    },

    async submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult> {
      throwIfCompleted(completion)
      isSubmitting = true
      try {
        const kanji = options.kanji.find((item) => item.id === command.kanjiId)
        if (!kanji) {
          throw new Error('No se encontró el kanji de la respuesta.')
        }

        const answeredAt = now.getTime()
        if (!Number.isInteger(answeredAt) || answeredAt <= 0) {
          throw new TypeError('now debe ser una fecha válida posterior al inicio de Unix.')
        }

        const evaluation = evaluateAnswer(command.answer, kanji.targetReading)
        const currentProgress = await options.getProgress(kanji.id) ?? createInitialProgress(kanji.id)
        const updatedProgress = scheduleReview(
          applyLearningEvent(
            currentProgress,
            evaluation.isCorrect ? 'correct-answer' : 'incorrect-answer',
          ),
          evaluation.isCorrect,
          answeredAt,
        )
        const record = createAnswerRecord({
          id: options.createAnswerId(),
          kanjiId: kanji.id,
          submittedAnswer: command.answer,
          isCorrect: evaluation.isCorrect,
          answeredAt,
          learningState: currentProgress.state,
        })

        await options.persistence.saveAnswerAndProgress(record, updatedProgress)
        activePrompt = null

        return {
          kanjiId: kanji.id,
          character: kanji.character,
          submittedAnswer: command.answer,
          correctReading: kanji.targetReading.romaji,
          meaningEs: kanji.meaningEs.displayText,
          isCorrect: evaluation.isCorrect,
          nextState: updatedProgress.state,
          nextReviewAt: updatedProgress.nextReviewAt ?? answeredAt,
          targetReading: { romaji: kanji.targetReading.romaji },
        }
      } finally {
        isSubmitting = false
      }
    },

    async next(_now: Date): Promise<StudyPrompt | null> {
      throwIfCompleted(completion)
      state = 'active'
      return null
    },

    async end(now: Date): Promise<StudyCompletion> {
      const completedAt = getValidTimestamp(now)
      if (completion !== null) {
        return completion
      }
      if (isSubmitting) {
        throw new StudySessionBusyError()
      }

      completion = { state: 'completed', completedAt, activeKanjiId: activePrompt?.kanjiId ?? null }
      activePrompt = null
      state = 'completed'
      return completion
    },
  }
}

function throwIfCompleted(completion: StudyCompletion | null): void {
  if (completion !== null) {
    throw new StudySessionCompletedError()
  }
}

function getValidTimestamp(now: Date): number {
  if (!(now instanceof Date) || Number.isNaN(now.getTime()) || now.getTime() <= 0) {
    throw new TypeError('now debe ser una fecha válida posterior al inicio de Unix.')
  }

  return now.getTime()
}

function createStudyPrompt(kanji: Kanji, state: StudyState): StudyPrompt {
  const showAllHints = state === 'new'
  const showKana = showAllHints || state === 'kana'

  return {
    kanjiId: kanji.id,
    character: kanji.character,
    targetReading: {
      kana: kanji.targetReading.kana,
      ...(showAllHints ? { romaji: kanji.targetReading.romaji } : {}),
    },
    ...(showAllHints ? { meaningEs: kanji.meaningEs.displayText } : {}),
    state,
    showKana,
    showRomaji: showAllHints,
    showMeaning: showAllHints,
  }
}
