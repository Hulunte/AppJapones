import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { createReviewEngine } from './ReviewEngine'
import { createSeededRandomSource } from './selectNextKanji'

const now = 1_700_000_000_000

function createKanji(id: string, learningOrder: number): Kanji {
  return new Kanji({
    id,
    character: `字${id}`,
    targetReading: { kana: 'じ', romaji: 'ji', acceptedEquivalents: [] },
    meaningEs: { text: 'carácter' },
    priority: 50,
    learningOrder,
  })
}

function createProgress(kanjiId: string): KanjiProgress {
  return {
    kanjiId,
    state: 'review',
    correctCount: 1,
    incorrectCount: 0,
    correctStreak: 1,
    incorrectStreak: 0,
    lastReviewedAt: now - 86_400_000,
    nextReviewAt: now + 86_400_000,
  }
}

function selectRound(seed: number, kanji: readonly Kanji[], progress: readonly KanjiProgress[]): string[] {
  const engine = createReviewEngine(createSeededRandomSource(seed))
  const selections: Array<{ kanjiId: string; selectedAt: number; sequence: number }> = []
  const selected: string[] = []

  for (let index = 0; index < kanji.length; index += 1) {
    const item = engine.selectNext(kanji, progress, selections, [], now)
    if (item === undefined) throw new Error('La vuelta no puede terminar antes de tiempo.')
    selected.push(item.id)
    selections.push({ kanjiId: item.id, selectedAt: now, sequence: index + 1 })
  }

  return selected
}

describe('ReviewEngine', () => {
  const kanji = Array.from({ length: 10 }, (_, index) => createKanji(`kanji-${index + 1}`, index + 1))
  const progress = kanji.map((item) => createProgress(item.id))

  it('presenta los diez kanji exactamente una vez antes de iniciar otra vuelta', () => {
    const engine = createReviewEngine(createSeededRandomSource(1234))
    const selections: Array<{ kanjiId: string; selectedAt: number; sequence: number }> = []
    const firstRound: string[] = []

    for (let index = 0; index < kanji.length; index += 1) {
      const selected = engine.selectNext(kanji, progress, selections, [], now)!
      firstRound.push(selected.id)
      selections.push({ kanjiId: selected.id, selectedAt: now, sequence: index + 1 })
    }

    expect(new Set(firstRound)).toEqual(new Set(kanji.map((item) => item.id)))
    expect(firstRound).toHaveLength(10)

    const secondRound: string[] = []
    for (let index = 0; index < kanji.length; index += 1) {
      const selected = engine.selectNext(kanji, progress, selections, [], now)!
      secondRound.push(selected.id)
      selections.push({ kanjiId: selected.id, selectedAt: now, sequence: selections.length + 1 })
    }

    expect(new Set(secondRound)).toEqual(new Set(kanji.map((item) => item.id)))
    expect(secondRound).toHaveLength(10)
    expect(secondRound).not.toEqual(firstRound)
  })

  it('produce la misma vuelta con la misma semilla y puede cambiar con otra', () => {
    const first = selectRound(42, kanji, progress)
    const repeated = selectRound(42, kanji, progress)
    const different = selectRound(987_654, kanji, progress)

    expect(repeated).toEqual(first)
    expect(different).not.toEqual(first)
  })

  it('no usa Math.random ni modifica las entradas', () => {
    const originalKanji = [...kanji]
    const originalProgress = structuredClone(progress)
    const random = vi.spyOn(Math, 'random')

    selectRound(7, kanji, progress)

    expect(random).not.toHaveBeenCalled()
    expect(kanji).toEqual(originalKanji)
    expect(progress).toEqual(originalProgress)
    random.mockRestore()
  })

  it('cubre catálogo vacío y catálogo de un elemento', () => {
    const engine = createReviewEngine(createSeededRandomSource(1))
    const only = createKanji('único', 1)

    expect(engine.selectNext([], [], [], [], now)).toBeUndefined()
    expect(engine.selectNext([only], [], [], [], now)).toBe(only)
  })

  it('delega la programación y aplica los intervalos exactos', () => {
    const engine = createReviewEngine(createSeededRandomSource(1))

    expect(engine.schedule(1, 'correct')).toBe(2)
    expect(engine.schedule(20, 'correct')).toBe(30)
    expect(engine.schedule(20, 'incorrect')).toBe(1)
  })
})
