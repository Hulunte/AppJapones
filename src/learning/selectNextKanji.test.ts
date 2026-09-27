import { describe, expect, it } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import {
  createSeededRandomSource,
  createWeightedPracticeRound,
  getPracticeWeight,
  selectNextKanji,
} from './selectNextKanji'

function createKanji(id: string, priority: number, learningOrder: number): Kanji {
  return new Kanji({
    id,
    character: `字${id}`,
    targetReading: { kana: 'じ', romaji: 'ji', acceptedEquivalents: [] },
    meaningEs: { text: 'carácter' },
    priority,
    learningOrder,
  })
}

function createProgress(
  kanjiId: string,
  state: KanjiProgress['state'],
  nextReviewAt: number | null,
): KanjiProgress {
  return {
    kanjiId,
    state,
    correctCount: 0,
    incorrectCount: 0,
    correctStreak: 0,
    incorrectStreak: 0,
    lastReviewedAt: null,
    nextReviewAt,
  }
}

describe('selectNextKanji', () => {
  const now = 1_700_000_000_000

  it('devuelve undefined para una colección vacía', () => {
    expect(selectNextKanji([], [], now)).toBeUndefined()
  })

  it('selecciona solo kanji nuevos según el orden inicial', () => {
    const result = selectNextKanji([
      createKanji('bajo', 10, 1),
      createKanji('alto', 90, 3),
      createKanji('medio', 50, 2),
    ], [], now)

    expect(result?.id).toBe('alto')
  })

  it('selecciona solo repasos pendientes por su fecha de repaso', () => {
    const result = selectNextKanji(
      [createKanji('despues', 100, 1), createKanji('antes', 0, 2)],
      [
        createProgress('despues', 'review', now - 1),
        createProgress('antes', 'kana', now - 2),
      ],
      now,
    )

    expect(result?.id).toBe('antes')
  })

  it('da prioridad a un repaso pendiente sobre un kanji nuevo', () => {
    const result = selectNextKanji(
      [createKanji('nuevo', 100, 1), createKanji('repaso', 0, 2)],
      [createProgress('repaso', 'review', now)],
      now,
    )

    expect(result?.id).toBe('repaso')
  })

  it('resuelve desempates de repasos por prioridad, learningOrder e id', () => {
    const result = selectNextKanji(
      [
        createKanji('zeta', 50, 1),
        createKanji('beta', 50, 1),
        createKanji('alfa', 50, 1),
        createKanji('orden', 50, 2),
        createKanji('prioridad', 80, 3),
      ],
      ['zeta', 'beta', 'alfa', 'orden', 'prioridad'].map((id) =>
        createProgress(id, 'review', now),
      ),
      now,
    )

    expect(result?.id).toBe('prioridad')

    const withoutHigherPriority = selectNextKanji(
      [createKanji('zeta', 50, 1), createKanji('beta', 50, 1), createKanji('orden', 50, 2)],
      ['zeta', 'beta', 'orden'].map((id) => createProgress(id, 'review', now)),
      now,
    )
    expect(withoutHigherPriority?.id).toBe('beta')
  })

  it('resuelve primero el desempate de nextReviewAt', () => {
    const result = selectNextKanji(
      [createKanji('prioritario', 100, 1), createKanji('vencido', 0, 2)],
      [
        createProgress('prioritario', 'review', now),
        createProgress('vencido', 'review', now - 1),
      ],
      now,
    )

    expect(result?.id).toBe('vencido')
  })

  it('reanuda un ejercicio iniciado sin fecha de repaso antes de presentar kanji nuevos', () => {
    const result = selectNextKanji(
      [createKanji('nuevo', 100, 1), createKanji('sin-fecha', 50, 2)],
      [
        createProgress('sin-fecha', 'kana', null),
      ],
      now,
    )

    expect(result?.id).toBe('sin-fecha')
  })

  it('mantiene la práctica activa cuando todos los repasos son futuros', () => {
    const result = selectNextKanji(
      [createKanji('futuro', 50, 1)],
      [createProgress('futuro', 'review', now + 1)],
      now,
    )

    expect(result?.id).toBe('futuro')
  })

  it('recorre el catálogo en orden determinista cuando ya no hay kanji nuevos ni repasos vencidos', () => {
    const candidates = [
      createKanji('segundo', 50, 2),
      createKanji('primero', 50, 1),
    ]
    const result = selectNextKanji(
      candidates,
      candidates.map((item) => createProgress(item.id, 'review', now + 86_400_000)),
      now,
    )

    expect(result?.id).toBe('primero')
  })

  it('completa una vuelta de kanji no vistos antes de repetir y reinicia el ciclo en orden', () => {
    const candidates = [
      createKanji('uno', 50, 1),
      createKanji('dos', 50, 2),
      createKanji('tres', 50, 3),
      createKanji('cuatro', 50, 4),
    ]
    const progress = candidates.map((item) => createProgress(item.id, 'review', now + 86_400_000))
    const firstThreeSelections = candidates.slice(0, 3).map((item, index) => ({
      kanjiId: item.id,
      selectedAt: now - (3 - index),
      sequence: index + 1,
    }))

    expect(selectNextKanji(candidates, progress, now, firstThreeSelections)?.id).toBe('cuatro')

    const completedCycle = candidates.map((item, index) => ({
      kanjiId: item.id,
      selectedAt: now - (candidates.length - index),
      sequence: index + 1,
    }))
    expect(selectNextKanji(candidates, progress, now, completedCycle)?.id).toBe('uno')
  })

  it('no se cicla en los primeros cuatro después de completar una vuelta', () => {
    const candidates = Array.from({ length: 10 }, (_, index) =>
      createKanji(`kanji-${index + 1}`, 50, index + 1),
    )
    const progress = candidates.map((item) => createProgress(item.id, 'review', now + 86_400_000))
    const selections = candidates.map((item, index) => ({
      kanjiId: item.id,
      selectedAt: now - (10 - index),
      sequence: index + 1,
    }))

    for (let index = 0; index < 6; index += 1) {
      const selected = selectNextKanji(candidates, progress, now, selections)
      expect(selected).toBeDefined()
      selections.push({
        kanjiId: selected!.id,
        selectedAt: now,
        sequence: selections.length + 1,
      })
    }

    expect(new Set(selections.slice(-6).map((item) => item.kanjiId)).size).toBe(6)
  })

  it('calcula peso base, recién repasado, vencido y muy vencido', () => {
    expect(getPracticeWeight(undefined, now)).toBe(1)
    expect(getPracticeWeight({
      ...createProgress('reciente', 'review', now + 900),
      lastReviewedAt: now - 100,
    }, now)).toBeCloseTo(1.1)
    expect(getPracticeWeight({
      ...createProgress('vencido', 'review', now),
      lastReviewedAt: now - 1_000,
    }, now)).toBe(2)
    expect(getPracticeWeight({
      ...createProgress('muy-vencido', 'review', now - 3_000),
      lastReviewedAt: now - 4_000,
    }, now)).toBe(4)
  })

  it('crea una vuelta ponderada reproducible, completa e inmutable', () => {
    const candidates = Array.from({ length: 10 }, (_, index) =>
      createKanji(`kanji-${index + 1}`, 50, index + 1),
    )
    const progress = candidates.map((item) => createProgress(item.id, 'review', now + 86_400_000))
    const originalCandidates = [...candidates]
    const originalProgress = structuredClone(progress)
    const first = createWeightedPracticeRound(candidates, progress, now, createSeededRandomSource(2026))
    const repeated = createWeightedPracticeRound(candidates, progress, now, createSeededRandomSource(2026))

    expect(repeated.map((item) => item.id)).toEqual(first.map((item) => item.id))
    expect(new Set(first.map((item) => item.id))).toEqual(new Set(candidates.map((item) => item.id)))
    expect(first).toHaveLength(10)
    expect(candidates).toEqual(originalCandidates)
    expect(progress).toEqual(originalProgress)
  })

  it('es determinista y no modifica las listas recibidas', () => {
    const kanji = [createKanji('segundo', 50, 2), createKanji('primero', 50, 1)]
    const progress = [createProgress('segundo', 'review', now), createProgress('primero', 'review', now)]
    const originalKanji = [...kanji]
    const originalProgress = progress.map((item) => ({ ...item }))

    const firstResult = selectNextKanji(kanji, progress, now)
    const secondResult = selectNextKanji(kanji, progress, now)

    expect(firstResult).toBe(secondResult)
    expect(kanji).toEqual(originalKanji)
    expect(progress).toEqual(originalProgress)
  })

  it('rechaza colecciones, timestamp, kanji y progreso inválidos', () => {
    const validKanji = createKanji('válido', 50, 1)

    expect(() => selectNextKanji({} as never, [], now)).toThrow('kanji debe ser un arreglo')
    expect(() => selectNextKanji([], {} as never, now)).toThrow('progress debe ser un arreglo')
    expect(() => selectNextKanji([], [], 0)).toThrow('now debe ser un timestamp')
    expect(() => selectNextKanji([{} as Kanji], [], now)).toThrow('kanji[0] debe ser una instancia')
    expect(() => selectNextKanji([validKanji], [{ kanjiId: '', state: 'new' } as KanjiProgress], now)).toThrow()
  })
})
