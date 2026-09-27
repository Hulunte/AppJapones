import { createAnswerRecord } from '../domain/answers/AnswerRecord'
import type { Kanji } from '../domain/kanji/Kanji'
import {
  createInitialProgress,
  serializeProgress,
  type KanjiProgress,
} from '../domain/progress/KanjiProgress'
import type { IndexedDbStudyRepository } from '../data/repositories/IndexedDbStudyRepository'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'
import { applyLearningEvent } from './LearningStateTransitions'
import type { ReviewEngine } from './ReviewEngine'
import { evaluateAnswer } from './evaluateAnswer'
import { StudySessionBusyError, StudySessionCompletedError } from './StudySession'
import type {
  StudyPrompt,
  StudyCompletion,
  StudyResult,
  StudySession,
  StudySessionState,
  StudyState,
  SubmitAnswerCommand,
} from './StudySession'
import type { SessionAnswer, SessionSelection } from './sessionRepetition'

const DAY_IN_MS = 24 * 60 * 60 * 1000

export interface KanjiCatalog {
  list(): Promise<readonly Kanji[]>
  getById(kanjiId: string): Promise<Kanji | undefined>
}

export interface AnswerIdGenerator {
  next(input: { kanjiId: string; answeredAt: number; sequence: number }): string
}

export type StudySessionDependencies = {
  catalog: KanjiCatalog
  progressRepository: ProgressRepository
  studyRepository: IndexedDbStudyRepository
  reviewEngine: ReviewEngine
  answerIdGenerator: AnswerIdGenerator
}

/** Generador determinista de IDs para los consumidores que no necesiten uno propio. */
export const defaultAnswerIdGenerator: AnswerIdGenerator = Object.freeze({
  next: ({ kanjiId, answeredAt, sequence }: { kanjiId: string; answeredAt: number; sequence: number }) => `answer-${kanjiId}-${answeredAt}-${sequence}`,
})

/** Coordina una sesión sin contener reglas de selección, evaluación o intervalos. */
export class DefaultStudySession implements StudySession {
  private activePrompt: StudyPrompt | null = null
  private state: StudySessionState = 'idle'
  private completion: StudyCompletion | null = null
  private isSubmitting = false
  private selectionSequence = 0
  private answerSequence = 0
  private readonly selections: SessionSelection[] = []
  private readonly answers: SessionAnswer[] = []
  private pendingSubmission: PendingSubmission | null = null

  public constructor(private readonly dependencies: StudySessionDependencies) {}

  public async start(now: Date): Promise<StudyPrompt | null> {
    this.ensureNotCompleted()
    const timestamp = validTimestamp(now)
    this.state = 'active'
    return this.selectPrompt(timestamp)
  }

  public async submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult> {
    this.ensureNotCompleted()
    validateCommand(command)
    if (this.isSubmitting) {
      throw new StudySessionBusyError()
    }

    const answeredAt = validTimestamp(now)
    const activePrompt = this.activePrompt

    if (!activePrompt) {
      throw new Error('No hay un prompt activo para responder.')
    }

    if (command.kanjiId !== activePrompt.kanjiId) {
      throw new Error('El kanji de la respuesta no coincide con el prompt activo.')
    }

    this.isSubmitting = true
    try {
      if (this.pendingSubmission !== null && sameCommand(this.pendingSubmission.command, command)) {
        await this.dependencies.studyRepository.saveAnswerAndProgress(
          this.pendingSubmission.record,
          this.pendingSubmission.progress,
        )
        return this.completeSubmission(this.pendingSubmission)
      }

      this.pendingSubmission = null
      const kanji = await this.dependencies.catalog.getById(command.kanjiId)
      if (!kanji || kanji.id !== activePrompt.kanjiId) {
        throw new Error('No se encontró el kanji de la respuesta.')
      }

      const currentProgress = await this.dependencies.progressRepository.get(kanji.id)
        ?? createInitialProgress(kanji.id)
      const evaluation = evaluateAnswer(command.answer, kanji.targetReading)
      const transitioned = applyLearningEvent(
        currentProgress,
        evaluation.isCorrect ? 'correct-answer' : 'incorrect-answer',
      )
      const intervalDays = this.dependencies.reviewEngine.schedule(
        currentIntervalDays(currentProgress),
        evaluation.isCorrect ? 'correct' : 'incorrect',
      )
      const updatedProgress = serializeProgress({
        ...transitioned,
        lastReviewedAt: answeredAt,
        nextReviewAt: answeredAt + intervalDays * DAY_IN_MS,
      }) as KanjiProgress
      const sequence = this.answerSequence + 1
      const record = createAnswerRecord({
        id: this.dependencies.answerIdGenerator.next({
          kanjiId: kanji.id,
          answeredAt,
          sequence,
        }),
        kanjiId: kanji.id,
        submittedAnswer: command.answer,
        isCorrect: evaluation.isCorrect,
        answeredAt,
        learningState: currentProgress.state,
      })

      const pending: PendingSubmission = {
        command: { ...command },
        record,
        progress: updatedProgress,
        sessionAnswer: {
          kanjiId: kanji.id,
          isCorrect: evaluation.isCorrect,
          answeredAt,
          sequence,
        },
        result: {
          kanjiId: kanji.id,
          character: kanji.character,
          submittedAnswer: command.answer,
          correctReading: kanji.targetReading.romaji,
          meaningEs: kanji.meaningEs.displayText,
          isCorrect: evaluation.isCorrect,
          nextState: updatedProgress.state,
          nextReviewAt: updatedProgress.nextReviewAt ?? answeredAt,
          targetReading: { romaji: kanji.targetReading.romaji },
        },
      }
      this.pendingSubmission = pending
      await this.dependencies.studyRepository.saveAnswerAndProgress(record, updatedProgress)
      return this.completeSubmission(pending)
    } finally {
      this.isSubmitting = false
    }
  }

  private completeSubmission(pending: PendingSubmission): StudyResult {
    this.answerSequence = pending.sessionAnswer.sequence
    this.answers.push(pending.sessionAnswer)
    this.activePrompt = null
    this.pendingSubmission = null
    return pending.result
  }

  public async next(now: Date): Promise<StudyPrompt | null> {
    this.ensureNotCompleted()
    const timestamp = validTimestamp(now)
    this.state = 'active'
    return this.selectPrompt(timestamp)
  }

  public async end(now: Date): Promise<StudyCompletion> {
    const completedAt = validTimestamp(now)
    if (this.completion !== null) {
      return this.completion
    }
    if (this.isSubmitting) {
      throw new StudySessionBusyError()
    }

    this.completion = {
      state: 'completed',
      completedAt,
      activeKanjiId: this.activePrompt?.kanjiId ?? null,
    }
    this.activePrompt = null
    this.state = 'completed'
    return this.completion
  }

  private async selectPrompt(now: number): Promise<StudyPrompt | null> {
    const [kanji, progress] = await Promise.all([
      this.dependencies.catalog.list(),
      this.dependencies.progressRepository.getAll(),
    ])
    const selected = this.dependencies.reviewEngine.selectNext(
      kanji,
      progress,
      this.selections,
      this.answers,
      now,
    )

    if (this.state === 'completed' || !selected) {
      this.activePrompt = null
      return null
    }

    const selectedProgress = progress.find((item) => item.kanjiId === selected.id)
      ?? createInitialProgress(selected.id)
    const prompt = createPrompt(selected, selectedProgress.state)
    this.selectionSequence += 1
    this.selections.push({ kanjiId: selected.id, selectedAt: now, sequence: this.selectionSequence })
    this.activePrompt = prompt
    return prompt
  }

  private ensureNotCompleted(): void {
    if (this.state === 'completed') {
      throw new StudySessionCompletedError()
    }
  }
}

type PendingSubmission = {
  command: SubmitAnswerCommand
  record: ReturnType<typeof createAnswerRecord>
  progress: KanjiProgress
  sessionAnswer: SessionAnswer
  result: StudyResult
}

function sameCommand(left: SubmitAnswerCommand, right: SubmitAnswerCommand): boolean {
  return left.kanjiId === right.kanjiId && left.answer === right.answer
}

function validTimestamp(now: Date): number {
  if (!(now instanceof Date) || !Number.isInteger(now.getTime()) || now.getTime() <= 0) {
    throw new TypeError('now debe ser una fecha válida posterior al inicio de Unix.')
  }

  return now.getTime()
}

function validateCommand(command: SubmitAnswerCommand): void {
  if (!command || typeof command !== 'object') {
    throw new TypeError('command debe ser un objeto.')
  }

  if (typeof command.kanjiId !== 'string' || command.kanjiId.trim().length === 0) {
    throw new TypeError('command.kanjiId debe ser un string no vacío.')
  }

  if (typeof command.answer !== 'string') {
    throw new TypeError('command.answer debe ser un string.')
  }
}

function currentIntervalDays(progress: KanjiProgress): number {
  if (progress.lastReviewedAt === null || progress.nextReviewAt === null) {
    return 1
  }

  const interval = (progress.nextReviewAt - progress.lastReviewedAt) / DAY_IN_MS
  return Number.isFinite(interval) && interval > 0 ? interval : 1
}

function createPrompt(kanji: Kanji, state: StudyState): StudyPrompt {
  const hints = {
    new: { showKana: true, showRomaji: true, showMeaning: true },
    kana: { showKana: true, showRomaji: false, showMeaning: false },
    'no-kana': { showKana: false, showRomaji: false, showMeaning: false },
    review: { showKana: false, showRomaji: false, showMeaning: false },
  } as const
  const visibility = hints[state]

  return {
    kanjiId: kanji.id,
    character: kanji.character,
    targetReading: {
      kana: kanji.targetReading.kana,
      ...(visibility.showRomaji ? { romaji: kanji.targetReading.romaji } : {}),
    },
    ...(visibility.showMeaning ? { meaningEs: kanji.meaningEs.displayText } : {}),
    state,
    ...visibility,
  }
}
