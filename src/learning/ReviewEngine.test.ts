import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { createReviewEngine } from './ReviewEngine'
import { rankNextKanjiCandidates } from './selectNextKanji'

const now = 1_700_000_000_000

function createKanji(id: string, priority = 50, learningOrder = 1): Kanji {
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

describe('ReviewEngine', () => {
  it('es determinista, no usa Math.random y no modifica las entradas', () => {
    const engine = createReviewEngine()
    const kanji = [createKanji('segundo', 50, 2), createKanji('primero', 50, 1)]
    const progress = [
      createProgress('segundo', 'review', now),
      createProgress('primero', 'review', now),
    ]
    const selections = [{ kanjiId: 'segundo', selectedAt: now - 1, sequence: 1 }]
    const answers = [{ kanjiId: 'segundo', isCorrect: false, answeredAt: now - 1, sequence: 1 }]
    const original = structuredClone({ progress, selections, answers })
    const originalKanji = [...kanji]
    const random = vi.spyOn(Math, 'random')

    const first = engine.selectNext(kanji, progress, selections, answers, now)
    const second = engine.selectNext(kanji, progress, selections, answers, now)

    expect(first).toBe(second)
    expect(first?.id).toBe('primero')
    expect(random).not.toHaveBeenCalled()
    expect(kanji).toEqual(originalKanji)
    expect({ progress, selections, answers }).toEqual(original)
    random.mockRestore()
  })

  it('ordena antes de filtrar repeticiones y mantiene el primer candidato disponible', () => {
    const engine = createReviewEngine()
    const first = createKanji('primero', 90, 2)
    const second = createKanji('segundo', 50, 1)

    expect(rankNextKanjiCandidates([second, first], [], now)).toEqual([first, second])
    expect(
      engine.selectNext(
        [second, first],
        [],
        [{ kanjiId: 'primero', selectedAt: now - 1, sequence: 1 }],
        [],
        now,
      ),
    ).toBe(second)
  })

  it('cubre listas vacías, un único kanji y empates deterministas', () => {
    const engine = createReviewEngine()
    const only = createKanji('único')
    const tied = [createKanji('zeta'), createKanji('alfa')]

    expect(engine.selectNext([], [], [], [], now)).toBeUndefined()
    expect(engine.selectNext([only], [], [], [], now)).toBe(only)
    expect(engine.selectNext(tied, [], [], [], now)?.id).toBe('alfa')
  })

  it('delega la programación y aplica los intervalos exactos', () => {
    const engine = createReviewEngine()

    expect(engine.schedule(1, 'correct')).toBe(2)
    expect(engine.schedule(20, 'correct')).toBe(30)
    expect(engine.schedule(20, 'incorrect')).toBe(1)
  })
})
