import { describe, expect, it } from 'vitest'
import { TargetReading } from '../domain/kanji/TargetReading'
import { evaluateAnswer } from './evaluateAnswer'

const targetReading = new TargetReading({
  romaji: 'shi',
  kana: 'し',
  acceptedEquivalents: ['si', 'ci'],
})

describe('evaluateAnswer', () => {
  it('acepta la lectura canónica', () => {
    expect(evaluateAnswer('shi', targetReading)).toEqual({
      isCorrect: true,
      normalizedAnswer: 'shi',
    })
  })

  it.each(['si', 'ci'])('acepta cada equivalencia explícita: %s', (answer) => {
    expect(evaluateAnswer(answer, targetReading).isCorrect).toBe(true)
  })

  it('normaliza mayúsculas y espacios laterales', () => {
    expect(evaluateAnswer('  SHI  ', targetReading)).toEqual({
      isCorrect: true,
      normalizedAnswer: 'shi',
    })
    expect(evaluateAnswer(' SI ', targetReading)).toEqual({
      isCorrect: true,
      normalizedAnswer: 'si',
    })
  })

  it('rechaza una respuesta vacía', () => {
    expect(evaluateAnswer('   ', targetReading)).toEqual({
      isCorrect: false,
      normalizedAnswer: '',
    })
  })

  it('rechaza respuestas incorrectas sin aproximarlas ni corregirlas', () => {
    expect(evaluateAnswer('sii', targetReading)).toEqual({
      isCorrect: false,
      normalizedAnswer: 'sii',
    })
  })

  it('no modifica la lectura objetivo ni produce efectos secundarios', () => {
    const before = targetReading.toJSON()

    evaluateAnswer('  SHI  ', targetReading)

    expect(targetReading.toJSON()).toEqual(before)
    expect(Object.isFrozen(targetReading)).toBe(true)
    expect(Object.isFrozen(targetReading.acceptedEquivalents)).toBe(true)
  })
})
