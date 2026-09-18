import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ProgressSummary } from '../../learning/getProgressSummary'
import { ProgressScreen, ProgressScreenContent } from './ProgressScreen'

const summary: ProgressSummary = {
  masteredCount: 2, learningCount: 3, pendingReviewsCount: 4, totalErrors: 5,
}

describe('ProgressScreen', () => {
  it('muestra exactamente los cuatro contadores del resumen recibido', () => {
    const markup = renderToStaticMarkup(<ProgressScreen summary={summary} />)

    expect(markup).toContain('Kanji dominados: 2')
    expect(markup).toContain('Kanji en aprendizaje: 3')
    expect(markup).toContain('Repasos pendientes: 4')
    expect(markup).toContain('Errores totales: 5')
    expect((markup.match(/<p/g) ?? [])).toHaveLength(4)
  })

  it('muestra un estado de carga accesible antes de cargar el resumen', () => {
    const markup = renderToStaticMarkup(<ProgressScreenContent summary={null} hasError={false} />)

    expect(markup).toBe('<p role="status" aria-live="polite">Cargando resumen de progreso.</p>')
  })

  it('muestra una alerta accesible si la carga falla', () => {
    const markup = renderToStaticMarkup(<ProgressScreenContent summary={null} hasError />)

    expect(markup).toBe('<p role="alert">No se pudo cargar el resumen de progreso.</p>')
  })
})
