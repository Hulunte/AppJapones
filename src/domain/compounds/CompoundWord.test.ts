import { describe, expect, it } from 'vitest'
import records from '../../data/compounds.initial.json'
import { CompoundWord, importCompoundWords } from './CompoundWord'

describe('CompoundWord', () => {
  it('importa el catálogo inicial como palabras japonesas ordenadas e inmutables', () => {
    const words = importCompoundWords(records)
    expect(words).toHaveLength(20)
    expect(words[0]).toMatchObject({ writtenForm: '日本', sourceEntryId: '1582710' })
    expect(words.at(-1)).toMatchObject({ writtenForm: '小学校' })
    expect(Object.isFrozen(words)).toBe(true)
    expect(Object.isFrozen(words[0])).toBe(true)
  })

  it('separa los kanji que componen la palabra', () => {
    expect(new CompoundWord(records[5]).componentKanji).toEqual(['名', '前'])
  })

  it('mantiene la lectura completa de 名前 separada de la lectura individual de 名', () => {
    const name = importCompoundWords(records).find(({ writtenForm }) => writtenForm === '名前')

    expect(name).toMatchObject({
      writtenForm: '名前',
      targetReading: { kana: 'なまえ', romaji: 'namae', acceptedEquivalents: [] },
    })
  })

  it('rechaza texto que no sea una palabra de al menos dos kanji', () => {
    expect(() => new CompoundWord({ ...records[0], writtenForm: '日' })).toThrow(/dos kanji/)
    expect(() => new CompoundWord({ ...records[0], writtenForm: '日本語かな' })).toThrow(/dos kanji/)
  })

  it('rechaza duplicados e identificadores de fuente inválidos', () => {
    expect(() => importCompoundWords([records[0], records[0]])).toThrow(/identificadores/)
    expect(() => new CompoundWord({ ...records[0], sourceEntryId: 'jmdict' })).toThrow(/JMdict/)
  })
})
