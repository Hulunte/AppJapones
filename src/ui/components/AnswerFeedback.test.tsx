import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnswerFeedback } from './AnswerFeedback'

describe('AnswerFeedback', () => {
  it('muestra la instrucción visible sin icono de resultado para una pregunta', () => {
    const markup = renderToStaticMarkup(<AnswerFeedback status="question" />)

    expect(markup).toContain('Escribe la lectura en romaji.')
    expect(markup).not.toContain('aria-hidden="true"')
    expect(markup).not.toContain('✓')
    expect(markup).not.toContain('!')
  })

  it('anuncia una respuesta correcta con texto, icono decorativo y estado cortés', () => {
    const markup = renderToStaticMarkup(<AnswerFeedback status="correct" />)

    expect(markup).toContain('role="status"')
    expect(markup).toContain('aria-live="polite"')
    expect(markup).toContain('aria-hidden="true"')
    expect(markup).toContain('✓')
    expect(markup).toContain('Respuesta correcta')
  })

  it('anuncia una respuesta incorrecta con texto, icono decorativo y alerta asertiva', () => {
    const markup = renderToStaticMarkup(<AnswerFeedback status="incorrect" />)

    expect(markup).toContain('role="alert"')
    expect(markup).toContain('aria-live="assertive"')
    expect(markup).toContain('aria-hidden="true"')
    expect(markup).toContain('!')
    expect(markup).toContain('Respuesta incorrecta')
  })

  it('mantiene visibles el texto de estado y el mensaje adicional', () => {
    const markup = renderToStaticMarkup(
      <AnswerFeedback status="incorrect" message="Revisa la lectura mostrada." />,
    )

    expect(markup).toContain('Respuesta incorrecta')
    expect(markup).toContain('Revisa la lectura mostrada.')
  })
})
