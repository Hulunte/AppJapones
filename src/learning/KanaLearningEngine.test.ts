import { describe, expect, it } from 'vitest'
import { hiragana } from '../data/kana/KanaCatalog'
import { createKanaProgress, recordKanaAnswer, type KanaProgress } from '../domain/kana/KanaProgress'
import { selectNextKanaStep } from './KanaLearningEngine'

describe('selectNextKanaStep', () => {
  it('presenta primero el primer signo no visto', () => {
    expect(selectNextKanaStep(hiragana.slice(0, 2), [], null, () => 0)).toEqual({ kind: 'exposure', entry: hiragana[0] })
  })

  it('presenta bloques de tres y desbloquea el siguiente solo cuando el bloque está aprendido', () => {
    const entries = hiragana.slice(0, 4)
    const first = createKanaProgress(entries[0]!.id, 'hiragana')
    expect(selectNextKanaStep(entries, [first], null, () => 0)).toEqual({ kind: 'exposure', entry: entries[1] })
    const second = createKanaProgress(entries[1]!.id, 'hiragana')
    expect(selectNextKanaStep(entries, [first, second], null, () => 0)).toEqual({ kind: 'exposure', entry: entries[2] })
    const third = createKanaProgress(entries[2]!.id, 'hiragana')
    expect(selectNextKanaStep(entries, [first, second, third], null, () => 0)?.kind).toBe('practice')
    const learned = [first, second, third].map((item, index) => {
      let updated = item
      for (let attempt = 0; attempt < 3; attempt += 1) updated = recordKanaAnswer(updated, true, index * 3 + attempt)
      return updated
    })
    expect(selectNextKanaStep(entries, learned, null, () => 0)).toEqual({ kind: 'exposure', entry: entries[3] })
  })

  it('prioriza signos con errores y evita la repetición inmediata cuando hay alternativas', () => {
    const learned = learnedProgress(hiragana[0]!.id)
    const struggling: KanaProgress = { ...createKanaProgress(hiragana[1]!.id, 'hiragana'), incorrectCount: 3 }
    expect(selectNextKanaStep(hiragana.slice(0, 2), [learned, struggling], learned.kanaId, () => 0)).toEqual({ kind: 'practice', entry: hiragana[1] })
    expect(selectNextKanaStep(hiragana.slice(0, 2), [learned, struggling], null, () => 0.99)).toEqual({ kind: 'practice', entry: hiragana[1] })
  })

  it('continúa con repaso aleatorio cuando todos los signos están aprendidos', () => {
    const progress = hiragana.slice(0, 2).map((entry) => learnedProgress(entry.id))
    expect(selectNextKanaStep(hiragana.slice(0, 2), progress, hiragana[0]!.id, () => 0)).toEqual({ kind: 'practice', entry: hiragana[1] })
  })
})

function learnedProgress(kanaId: string): KanaProgress {
  return { ...createKanaProgress(kanaId, 'hiragana'), state: 'learned', correctStreak: 3, correctCount: 3 }
}
