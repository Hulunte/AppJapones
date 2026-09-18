import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { StudyResult } from '../../learning/StudySession'
import { CorrectAnswerResult } from './CorrectAnswerResult'

const correctResult: StudyResult = {
  kanjiId: 'nichi',
  isCorrect: true,
  nextState: 'review',
  character: '日',
  targetReading: { romaji: 'hi' },
  meaningEs: 'día',
}

describe('CorrectAnswerResult', () => {
  it('muestra el mensaje y los datos del resultado correcto persistido', async () => {
    let resolveSubmit: (result: StudyResult) => void = () => undefined
    const submit = vi.fn(() => new Promise<StudyResult>((resolve) => { resolveSubmit = resolve }))
    const persistenceFinished = submit()

    expect(submit).toHaveBeenCalledOnce()

    resolveSubmit(correctResult)
    const result = await persistenceFinished
    const markup = renderToStaticMarkup(
      <CorrectAnswerResult result={result} onContinue={vi.fn()} />,
    )

    expect(markup).toContain('Respuesta correcta')
    expect(markup).toContain('日')
    expect(markup).toContain('hi')
    expect(markup).toContain('día')
    expect(markup).toContain('>Continuar</button>')
  })

  it('ejecuta onContinue una sola vez al pulsar Continuar', () => {
    const onContinue = vi.fn()
    const element = CorrectAnswerResult({ result: correctResult, onContinue })

    const button = element.props.children[4]
    button.props.onClick()

    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('no modifica el StudyResult recibido', () => {
    const result = Object.freeze({
      ...correctResult,
      targetReading: Object.freeze({ ...correctResult.targetReading }),
    })
    const before = structuredClone(result)

    renderToStaticMarkup(<CorrectAnswerResult result={result} onContinue={vi.fn()} />)

    expect(result).toEqual(before)
  })

  it('muestra un error de estado inválido para un resultado incorrecto y no ofrece continuar', () => {
    const onContinue = vi.fn()
    const markup = renderToStaticMarkup(
      <CorrectAnswerResult result={{ ...correctResult, isCorrect: false }} onContinue={onContinue} />,
    )

    expect(markup).toBe(
      '<main role="alert">El resultado de estudio no es válido para una respuesta correcta.</main>',
    )
    expect(onContinue).not.toHaveBeenCalled()
  })
})
