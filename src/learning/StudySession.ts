import { createAnswerRecord } from '../domain/answers/AnswerRecord'
import type { Kanji } from '../domain/kanji/Kanji'
import { createInitialProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import { applyLearningEvent } from './LearningStateTransitions'
import { evaluateAnswer } from './evaluateAnswer'
import { scheduleReview } from './scheduleReview'

/** Estados posibles de una unidad dentro de una sesión de estudio. */
export type StudyState = 'new' | 'kana' | 'no-kana' | 'review'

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
  return {
    async start(_now: Date): Promise<StudyPrompt | null> {
      return null
    },

    async submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult> {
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

      return {
        kanjiId: kanji.id,
        character: kanji.character,
        submittedAnswer: command.answer,
        correctReading: kanji.targetReading.romaji,
        meaningEs: kanji.meaningEs.text,
        isCorrect: evaluation.isCorrect,
        nextState: updatedProgress.state,
        nextReviewAt: updatedProgress.nextReviewAt ?? answeredAt,
        targetReading: { romaji: kanji.targetReading.romaji },
      }
    },

    async next(_now: Date): Promise<StudyPrompt | null> {
      return null
    },
  }
}
