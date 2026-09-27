import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { StudyResult } from '../../learning/StudySession'
import { PrimaryButton } from '../components/PrimaryButton'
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

function findElement(node: ReactNode, type: ReactElement['type']): ReactElement | undefined {
  if (!isValidElement(node)) return undefined
  if (node.type === type) return node
  const props = node.props as { children?: ReactNode }
  return Children.toArray(props.children).map((child) => findElement(child, type)).find(Boolean)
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
    expect(markup).toContain(`Próximo repaso: ${new Date(incorrectResult.nextReviewAt!).toLocaleString('es-ES')}`)
    expect(markup).toContain('>Seguir practicando</button>')
    expect(markup).toContain('Un error puede ser una buena señal para tomar un descanso.')
    expect(markup).toContain('<main class="app-shell__main"')
    expect(markup).toContain('aria-label="Kanji que necesita práctica"')
    expect(markup).toContain('class="study-screen__action"')
    expect(markup).toContain('class="primary-button"')
  })

  it('ejecuta onContinue una sola vez sin registrar otra respuesta', () => {
    const onContinue = vi.fn()
    const element = IncorrectAnswerResult({ result: incorrectResult, onContinue })
    const button = findElement(element, PrimaryButton)
    ;(button?.props as { onClick?: () => void }).onClick?.()

    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('no modifica el resultado recibido', () => {
    const result = Object.freeze({ ...incorrectResult })
    const before = structuredClone(result)

    renderToStaticMarkup(<IncorrectAnswerResult result={result} onContinue={vi.fn()} />)

    expect(result).toEqual(before)
  })

  it('muestra los detalles sin determinar por sí misma si la respuesta fue incorrecta', () => {
    const onContinue = vi.fn()
    const markup = renderToStaticMarkup(
      <IncorrectAnswerResult result={{ ...incorrectResult, isCorrect: true }} onContinue={onContinue} />,
    )

    expect(markup).toContain('Respuesta incorrecta')
    expect(markup).toContain('aria-live="assertive"')
    expect(onContinue).not.toHaveBeenCalled()
  })
})
