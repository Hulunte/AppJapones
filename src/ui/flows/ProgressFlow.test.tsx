import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { AnswerHistoryRepository } from '../../data/repositories/AnswerHistoryRepository'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import type { KanjiProgress } from '../../domain/progress/KanjiProgress'
import { ProgressFlow, ProgressFlowContent, loadProgressSummary } from './ProgressFlow'

function progress(nextReviewAt: number | null): KanjiProgress {
  return {
    kanjiId: 'nichi', state: 'review', correctCount: 3, incorrectCount: 0,
    correctStreak: 3, incorrectStreak: 0, lastReviewedAt: 1, nextReviewAt,
  }
}

function repositories(getAll: ProgressRepository['getAll']) {
  return {
    progressRepository: { getAll } as ProgressRepository,
    answerHistoryRepository: { append: vi.fn(), getAll: vi.fn().mockResolvedValue([]) } as AnswerHistoryRepository,
  }
}

describe('ProgressFlow', () => {
  it('muestra el estado de carga accesible inicialmente', () => {
    const { progressRepository, answerHistoryRepository } = repositories(vi.fn())
    const markup = renderToStaticMarkup(
      <ProgressFlow progressRepository={progressRepository} answerHistoryRepository={answerHistoryRepository} />,
    )

    expect(markup).toBe('<p role="status" aria-live="polite">Cargando resumen de progreso.</p>')
  })

  it('carga el contador real de repasos pendientes', async () => {
    const { progressRepository, answerHistoryRepository } = repositories(vi.fn().mockResolvedValue([progress(10)]))

    const summary = await loadProgressSummary({ progressRepository, answerHistoryRepository, now: () => 10 })

    expect(progressRepository.getAll).toHaveBeenCalledOnce()
    expect(summary.pendingReviewsCount).toBe(1)
  })

  it('recalcula el contador cuando un repaso vence al actualizar el flujo', async () => {
    const { progressRepository, answerHistoryRepository } = repositories(vi.fn().mockResolvedValue([progress(20)]))

    const beforeDue = await loadProgressSummary({ progressRepository, answerHistoryRepository, now: () => 19 })
    const atDue = await loadProgressSummary({ progressRepository, answerHistoryRepository, now: () => 20 })

    expect(beforeDue.pendingReviewsCount).toBe(0)
    expect(atDue.pendingReviewsCount).toBe(1)
  })

  it('recarga el contador tras completar un repaso', async () => {
    const getAll = vi.fn<ProgressRepository['getAll']>()
      .mockResolvedValueOnce([progress(10)])
      .mockResolvedValueOnce([progress(100)])
    const { progressRepository, answerHistoryRepository } = repositories(getAll)

    const beforeCompletion = await loadProgressSummary({ progressRepository, answerHistoryRepository, now: () => 10 })
    const afterCompletion = await loadProgressSummary({ progressRepository, answerHistoryRepository, now: () => 10 })

    expect(beforeCompletion.pendingReviewsCount).toBe(1)
    expect(afterCompletion.pendingReviewsCount).toBe(0)
    expect(progressRepository.getAll).toHaveBeenCalledTimes(2)
  })

  it('muestra una alerta accesible si la carga falla', () => {
    const markup = renderToStaticMarkup(<ProgressFlowContent summary={null} hasError onRetry={vi.fn()} />)

    expect(markup).toContain('role="alert"')
    expect(markup).toContain('No se pudo guardar tu progreso. Inténtalo de nuevo.')
    expect(markup).toContain('>Reintentar</button>')
    expect(markup).not.toContain('IndexedDB')
  })

  it('conserva el resumen visible cuando una recarga falla', () => {
    const summary = { masteredCount: 1, learningCount: 2, pendingReviewsCount: 3, totalErrors: 4 }
    const markup = renderToStaticMarkup(<ProgressFlowContent summary={summary} hasError onRetry={vi.fn()} />)

    expect(markup).toContain('Kanji dominados: 1')
    expect(markup).toContain('No se pudo guardar tu progreso. Inténtalo de nuevo.')
  })
})
