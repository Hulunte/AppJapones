import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { StudyCompleteScreen } from './StudyCompleteScreen'

describe('StudyCompleteScreen', () => {
  it('muestra el mensaje y el botón para volver al resumen', () => {
    const markup = renderToStaticMarkup(<StudyCompleteScreen onBackToSummary={vi.fn()} />)

    expect(markup).toContain('No hay más ejercicios pendientes.')
    expect(markup).toContain('>Volver al resumen</button>')
  })

  it('ejecuta el callback una sola vez al pulsar el botón', () => {
    const onBackToSummary = vi.fn()
    const element = StudyCompleteScreen({ onBackToSummary })

    element.props.children[1].props.onClick()

    expect(onBackToSummary).toHaveBeenCalledOnce()
  })
})
