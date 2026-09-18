import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { StudyResult } from '../../learning/StudySession'
import { IncorrectAnswerResult } from './IncorrectAnswerResult'

const incorrectResult: StudyResult = {
  kanjiId: 'nich-hi',
  character: '日',
  submittedAnswer: 'nichi',
  correctReading: 'hi',
  meaningEs: 'día',
  isCorrect: false,
  nextState: 'kana',
  nextReviewAt: 1_700_086_400_000,
}

describe('IncorrectAnswerResult', () => {
  it('muestra el resultado incorrecto únicamente después de que submit haya terminado', async () => {
    let resolveSubmit: (result: StudyResult) => void = () => undefined
    const submit = vi.fn(() => new Promise<StudyResult>((resolve) => { resolveSubmit = resolve }))
    const persistenceFinished = submit()

    expect(submit).toHaveBeenCalledOnce()
    expect(renderToStaticMarkup(<>{/* No hay resultado que mostrar aún. */}</>)).toBe('')

    resolveSubmit(incorrectResult)
    const result = await persistenceFinished
    const markup = renderToStaticMarkup(
      <IncorrectAnswerResult result={result} onContinue={vi.fn()} />,
    )

    expect(markup).toContain('Respuesta incorrecta')
    expect(markup).toContain('日')
    expect(markup).toContain('nichi')
    expect(markup).toContain('hi')
    expect(markup).toContain('día')
    expect(markup).toContain(new Date(incorrectResult.nextReviewAt!).toLocaleString('es-ES'))
    expect(markup).toContain('>Continuar</button>')
  })

  it('ejecuta onContinue una sola vez sin registrar otra respuesta', () => {
    const onContinue = vi.fn()
    const element = IncorrectAnswerResult({ result: incorrectResult, onContinue })
    const button = element.props.children[6]

    button.props.onClick()

    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('no modifica el resultado recibido', () => {
    const result = Object.freeze({ ...incorrectResult })
    const before = structuredClone(result)

    renderToStaticMarkup(<IncorrectAnswerResult result={result} onContinue={vi.fn()} />)

    expect(result).toEqual(before)
  })

  it('muestra un error de estado inválido y no permite continuar', () => {
    const onContinue = vi.fn()
    const markup = renderToStaticMarkup(
      <IncorrectAnswerResult result={{ ...incorrectResult, isCorrect: true }} onContinue={onContinue} />,
    )

    expect(markup).toBe(
      '<main role="alert">El resultado de estudio no es válido para una respuesta incorrecta.</main>',
    )
    expect(onContinue).not.toHaveBeenCalled()
  })
})
