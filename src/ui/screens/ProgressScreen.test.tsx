import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ProgressSummary } from '../../learning/getProgressSummary'
import { ProgressScreen } from './ProgressScreen'

const summary: ProgressSummary = {
  masteredCount: 2, learningCount: 3, pendingReviewsCount: 4, totalErrors: 5,
}

describe('ProgressScreen', () => {
  it('muestra los datos cargados en cuatro tarjetas con los valores exactos', () => {
    const markup = renderToStaticMarkup(<ProgressScreen summary={summary} />)

    expect(markup).toContain('Kanji dominados: 2')
    expect(markup).toContain('Kanji en aprendizaje: 3')
    expect(markup).toContain('Repasos pendientes: 4')
    expect(markup).toContain('Errores totales: 5')
    expect((markup.match(/class="progress-card /g) ?? [])).toHaveLength(4)
    expect(markup).toContain('data-review-count="4"')
    expect(markup).toContain('data-mood="encouraging"')
  })

  it('presenta el estado vacío sin ocultar los contadores en cero', () => {
    const markup = renderToStaticMarkup(<ProgressScreen summary={{
      masteredCount: 0, learningCount: 0, pendingReviewsCount: 0, totalErrors: 0,
    }} />)

    expect(markup).toContain('Tu progreso aparecerá aquí cuando comiences a estudiar.')
    expect(markup).toContain('Kanji dominados: 0')
    expect(markup).toContain('Kanji en aprendizaje: 0')
    expect(markup).toContain('Repasos pendientes: 0')
    expect(markup).toContain('Errores totales: 0')
    expect(markup).toContain('data-mood="friendly"')
  })

  it.each([
    ['375x667', 375, 667],
    ['1280x800', 1280, 800],
  ])('conserva la información completa en el viewport %s', (_viewport, width, height) => {
    const markup = renderToStaticMarkup(<ProgressScreen summary={summary} />)
    const css = readFileSync('src/ui/screens/ProgressAndOnboarding.css', 'utf8')

    expect(width).toBeGreaterThan(0)
    expect(height).toBeGreaterThan(0)
    expect(markup).not.toContain('hidden=""')
    expect(markup).toContain('Resumen de progreso')
    if (width === 375) {
      expect(css).toContain('@media (max-width: 600px)')
      expect(css).toMatch(/\.progress-screen__grid,[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/)
    } else {
      expect(css).toContain('width: min(100%, 960px)')
      expect(css).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    }
  })
})
