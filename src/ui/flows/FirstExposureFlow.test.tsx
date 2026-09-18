import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { createInitialProgress, type KanjiProgress } from '../../domain/progress/KanjiProgress'
import { Kanji } from '../../domain/kanji/Kanji'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import {
  FirstExposureError,
  FirstExposureFlow,
  startKanaExerciseAfterFirstExposure,
} from './FirstExposureFlow'

const kanji = new Kanji({
  id: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' },
  learningOrder: 1,
  priority: 50,
})

function createRepository(progress?: KanjiProgress): ProgressRepository {
  return {
    getAll: vi.fn(),
    get: vi.fn().mockResolvedValue(progress),
    save: vi.fn().mockResolvedValue(undefined),
  }
}

describe('FirstExposureFlow', () => {
  it('renderiza FirstExposureScreen', () => {
    const markup = renderToStaticMarkup(
      <FirstExposureFlow
        kanji={kanji}
        repository={createRepository()}
        onStartKanaExercise={vi.fn()}
      />,
    )

    expect(markup).toContain('日')
    expect(markup).toContain('Continuar')
  })

  it('persiste la transición a kana antes de iniciar el ejercicio con kana', async () => {
    const repository = createRepository()
    const onStartKanaExercise = vi.fn()
    let saveCompleted = false
    repository.save = vi.fn().mockImplementation(async () => {
      saveCompleted = true
    })
    onStartKanaExercise.mockImplementation(() => {
      expect(saveCompleted).toBe(true)
    })

    await startKanaExerciseAfterFirstExposure('nichi', repository, onStartKanaExercise)

    expect(repository.save).toHaveBeenCalledWith({
      ...createInitialProgress('nichi'),
      state: 'kana',
    })
    expect(saveCompleted).toBe(true)
    expect(onStartKanaExercise).toHaveBeenCalledWith('nichi')
  })

  it('no inicia el ejercicio y muestra un error accesible si falla la transición', async () => {
    const repository = createRepository()
    const onStartKanaExercise = vi.fn()
    repository.save = vi.fn().mockRejectedValue(new Error('fallo de persistencia'))
    await expect(
      startKanaExerciseAfterFirstExposure('nichi', repository, onStartKanaExercise),
    ).rejects.toThrow('fallo de persistencia')

    expect(onStartKanaExercise).not.toHaveBeenCalled()
    expect(renderToStaticMarkup(
      <FirstExposureError message="No se pudo iniciar el ejercicio con kana. Inténtalo de nuevo." />,
    )).toContain('role="alert"')
  })
})
