import { describe, expect, it } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import { CompoundWord } from '../domain/compounds/CompoundWord'
import { createInitialProgress } from '../domain/progress/KanjiProgress'
import {
  advanceGame,
  buildGameContentPool,
  createReadyGame,
  startGame,
  submitGameAnswer,
  toggleGamePause,
} from './KanjiGameEngine'

const day = new Kanji({
  id: 'day', character: '日', targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' }, learningOrder: 1, priority: 50,
})
const book = new Kanji({
  id: 'book', character: '本', targetReading: { kana: 'ほん', romaji: 'hon', acceptedEquivalents: [] },
  meaningEs: { text: 'libro' }, learningOrder: 2, priority: 50,
})
const japan = new CompoundWord({
  id: 'japan', writtenForm: '日本', targetReading: { kana: 'にほん', romaji: 'nihon', acceptedEquivalents: ['nippon'] },
  meaningEs: { text: 'Japón' }, learningOrder: 1, sourceEntryId: '1',
})

describe('KanjiGameEngine', () => {
  it('incluye solo kanji vistos y compuestos practicados cuyos componentes ya se vieron', () => {
    const progress = [
      { ...createInitialProgress(day.id), state: 'kana' as const },
      createInitialProgress(book.id),
    ]
    expect(buildGameContentPool([day, book], progress, [japan], [japan.id]).map((item) => item.display)).toEqual(['日'])

    const completeProgress = progress.map((item) => ({ ...item, state: 'kana' as const }))
    expect(buildGameContentPool([day, book], completeProgress, [japan], []).map((item) => item.display)).toEqual(['日', '本'])
    expect(buildGameContentPool([day, book], completeProgress, [japan], [japan.id]).map((item) => item.display)).toEqual(['日', '本', '日本'])
  })

  it('elimina la ficha correcta, aumenta combo y no penaliza una entrada parcial', () => {
    const pool = buildGameContentPool([day], [{ ...createInitialProgress(day.id), state: 'kana' }], [], [])
    const started = startGame(pool, () => 0)
    expect(submitGameAnswer(started, 'h').lives).toBe(3)
    const answered = submitGameAnswer(started, 'HI')
    expect(answered.items).toHaveLength(0)
    expect(answered).toMatchObject({ score: 100, combo: 1, hits: 1, feedback: 'correct' })
  })

  it('pierde vidas al tocar el suelo y termina después de tres fallos', () => {
    const pool = buildGameContentPool([day], [{ ...createInitialProgress(day.id), state: 'kana' }], [], [])
    let state = startGame(pool, () => 0)
    for (let frame = 0; frame < 600 && state.status === 'running'; frame += 1) {
      state = advanceGame(state, 250, pool, () => 0)
    }
    expect(state.status).toBe('game-over')
    expect(state.lives).toBe(0)
    expect(state.misses).toBeGreaterThanOrEqual(3)
  })

  it('separa fichas cercanas para que sus tarjetas no se superpongan', () => {
    const second = new Kanji({
      id: 'moon', character: '月', targetReading: { kana: 'つき', romaji: 'tsuki', acceptedEquivalents: [] },
      meaningEs: { text: 'luna' }, learningOrder: 3, priority: 50,
    })
    const progress = [day, book, second].map((item) => ({ ...createInitialProgress(item.id), state: 'kana' as const }))
    const pool = buildGameContentPool([day, book, second], progress, [], [])
    let state = startGame(pool, () => 0)
    for (let frame = 0; frame < 120; frame += 1) state = advanceGame(state, 100, pool, () => 0)

    for (const left of state.items) {
      for (const right of state.items) {
        if (left.instanceId === right.instanceId || Math.abs(left.progress - right.progress) >= 25) continue
        expect(Math.abs(left.lane - right.lane)).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('asigna a cada ficha una duración estable para que la animación nativa no se reinicie', () => {
    const pool = buildGameContentPool([day], [{ ...createInitialProgress(day.id), state: 'kana' }], [], [])
    const started = startGame(pool, () => 0)
    const advanced = advanceGame(started, 1_000, pool, () => 0)

    expect(started.items[0]!.fallDurationMs).toBe(15_000)
    expect(advanced.items[0]!.fallDurationMs).toBe(15_000)
    expect(advanced.items[0]!.progress).toBeCloseTo(14.6667, 3)
  })

  it('pausa sin avanzar y conserva un estado inicial vacío si no hay contenido', () => {
    expect(startGame([], () => 0)).toEqual(createReadyGame())
    const pool = buildGameContentPool([day], [{ ...createInitialProgress(day.id), state: 'kana' }], [], [])
    const paused = toggleGamePause(startGame(pool, () => 0))
    expect(advanceGame(paused, 250, pool, () => 0)).toBe(paused)
    expect(toggleGamePause(paused).status).toBe('running')
  })
})
