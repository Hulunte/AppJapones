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
    const screen = KanaExerciseScreen({ prompt: kanaPrompt, onSubmit: vi.fn() })
    const children = screen?.props.children as Array<{ type: string; props: { children?: string } }>

    const visibleText = children.map((child) => child.props.children)

    expect(visibleText).toEqual(['日', 'ひ', expect.anything()])
    expect(visibleText).not.toContain('hi')
    expect(visibleText).not.toContain('día')
  })

  it('envía una vez el kanjiId y la respuesta introducida sin modificar el prompt', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const before = structuredClone(kanaPrompt)
    const screen = KanaExerciseScreen({ prompt: kanaPrompt, onSubmit })
    const children = screen?.props.children as Array<{ type: string; props: { onSubmit?: (event: unknown) => void } }>
    const form = children.find((child) => child.type === 'form')
    const preventDefault = vi.fn()

    form?.props.onSubmit?.({
      preventDefault,
      currentTarget: {
        elements: { namedItem: () => ({ value: 'hi' }) },
      },
    })

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledWith({ kanjiId: 'nichi', answer: 'hi' })
    expect(kanaPrompt).toEqual(before)
  })

  it('no renderiza un ejercicio con kana para otro estado', () => {
    const prompt: StudyPrompt = { ...kanaPrompt, state: 'no-kana' }

    expect(KanaExerciseScreen({ prompt, onSubmit: vi.fn() })).toBeNull()
  })
})
