import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { StudyPrompt } from '../../learning/StudySession'
import { KanaExerciseScreen } from './KanaExerciseScreen'

const kanaPrompt: StudyPrompt = {
  kanjiId: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi' },
  meaningEs: 'día',
  state: 'kana',
  showKana: true,
  showRomaji: false,
  showMeaning: false,
}

describe('KanaExerciseScreen', () => {
  it('muestra el kanji y kana, y oculta romaji y significado antes de responder', () => {
    const markup = renderToStaticMarkup(<KanaExerciseScreen prompt={kanaPrompt} onSubmit={vi.fn()} />)

    expect(markup).toContain('日')
    expect(markup).toContain('ひ')
    expect(markup).toContain('Escribe la lectura en romaji.')
    expect(markup).not.toContain('>hi<')
    expect(markup).not.toContain('>día<')
  })

  it('presenta el contenido principal y la acción primaria en regiones separadas', () => {
    const markup = renderToStaticMarkup(<KanaExerciseScreen prompt={kanaPrompt} onSubmit={vi.fn()} />)

    expect(markup).toContain('<main class="app-shell__main"')
    expect(markup).toContain('aria-label="Kanji del ejercicio"')
    expect(markup).toContain('aria-label="Ayuda del ejercicio"')
    expect(markup).toContain('class="study-screen__action"')
    expect(markup).toContain('class="primary-button"')
    expect(markup).toContain('>Responder</button>')
  })

  it('conecta RomajiInput con el estado local de la pantalla', () => {
    const markup = renderToStaticMarkup(<KanaExerciseScreen prompt={kanaPrompt} onSubmit={vi.fn()} />)

    expect(markup).toContain('for="romaji-input"')
    expect(markup).toContain('id="romaji-input"')
    expect(markup).toContain('inputMode="latin"')
    expect(markup).toContain('autoComplete="off"')
    expect(markup).toContain('autofocus=""')
  })

  it('no renderiza un ejercicio con kana para otro estado', () => {
    const prompt: StudyPrompt = { ...kanaPrompt, state: 'no-kana' }

    expect(renderToStaticMarkup(<KanaExerciseScreen prompt={prompt} onSubmit={vi.fn()} />)).toBe('')
  })
})
