import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { StudyPrompt, StudyResult, SubmitAnswerCommand } from '../../learning/StudySession'
import { NoKanaExerciseScreen, submitNoKanaAnswer } from './NoKanaExerciseScreen'

const noKanaPrompt: StudyPrompt = {
  kanjiId: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi' },
  meaningEs: 'día',
  state: 'no-kana',
  showKana: false,
  showRomaji: false,
  showMeaning: false,
}

const result: StudyResult = {
  kanjiId: 'nichi',
  isCorrect: true,
  nextState: 'review',
}

describe('NoKanaExerciseScreen', () => {
  it('muestra únicamente el kanji del prompt y oculta las ayudas antes de responder', () => {
    const markup = renderToStaticMarkup(
      <NoKanaExerciseScreen prompt={noKanaPrompt} onSubmit={vi.fn()} onResult={vi.fn()} />,
    )

    expect(markup).toContain('日')
    expect(markup).toContain('Escribe la lectura en romaji.')
    expect(markup).not.toContain('ひ')
    expect(markup).not.toContain('>hi<')
    expect(markup).not.toContain('>día<')
  })

  it('presenta el contenido principal y la acción primaria en regiones separadas', () => {
    const markup = renderToStaticMarkup(
      <NoKanaExerciseScreen prompt={noKanaPrompt} onSubmit={vi.fn()} onResult={vi.fn()} />,
    )

    expect(markup).toContain('<main class="app-shell__main"')
    expect(markup).toContain('aria-label="Kanji del ejercicio"')
    expect(markup).toContain('aria-label="Instrucciones del ejercicio"')
    expect(markup).toContain('class="study-screen__action"')
    expect(markup).toContain('class="primary-button"')
    expect(markup).toContain('>Responder</button>')
  })

  it('genera el comando correcto, lo entrega a onSubmit y comunica el resultado', async () => {
    const command: SubmitAnswerCommand = { kanjiId: noKanaPrompt.kanjiId, answer: '  hi  ' }
    const onSubmit = vi.fn().mockResolvedValue(result)
    const onResult = vi.fn()
    const onFailure = vi.fn()

    await submitNoKanaAnswer({ command, onSubmit, onResult, onFailure })

    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledWith({ kanjiId: 'nichi', answer: '  hi  ' })
    expect(onResult).toHaveBeenCalledOnce()
    expect(onResult).toHaveBeenCalledWith(result)
    expect(onFailure).not.toHaveBeenCalled()
  })

  it('no renderiza un ejercicio para un estado distinto y muestra la alerta exacta', () => {
    const prompt: StudyPrompt = { ...noKanaPrompt, state: 'kana' }
    const markup = renderToStaticMarkup(
      <NoKanaExerciseScreen prompt={prompt} onSubmit={vi.fn()} onResult={vi.fn()} />,
    )

    expect(markup).toContain('<main class="app-shell__main"')
    expect(markup).toContain(
      '<p role="alert">Este ejercicio no está disponible para el estado de aprendizaje actual.</p>',
    )
  })

  it('captura el rechazo, no comunica resultado y permite reintentar con el mismo comando', async () => {
    const command: SubmitAnswerCommand = { kanjiId: noKanaPrompt.kanjiId, answer: '  hi  ' }
    const onSubmit = vi.fn()
      .mockRejectedValueOnce(new Error('fallo de persistencia'))
      .mockResolvedValueOnce(result)
    const onResult = vi.fn()
    const onFailure = vi.fn()

    await expect(submitNoKanaAnswer({ command, onSubmit, onResult, onFailure })).resolves.toBeUndefined()
    expect(onFailure).toHaveBeenCalledOnce()
    expect(onResult).not.toHaveBeenCalled()

    await submitNoKanaAnswer({ command, onSubmit, onResult, onFailure })
    expect(onSubmit).toHaveBeenNthCalledWith(2, command)
    expect(onResult).toHaveBeenCalledWith(result)
  })
})
