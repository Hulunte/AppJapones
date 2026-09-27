import { describe, expect, it } from 'vitest'
import { allKana, getKana, hiragana, katakana, matchesKanaRomaji } from './KanaCatalog'

describe('KanaCatalog', () => {
  it('incluye el inventario moderno básico, sonoro y contraído de ambos silabarios', () => {
    for (const catalog of [hiragana, katakana]) {
      expect(catalog).toHaveLength(104)
      expect(catalog.filter((entry) => entry.group === 'basic')).toHaveLength(46)
      expect(catalog.filter((entry) => entry.group === 'voiced')).toHaveLength(25)
      expect(catalog.filter((entry) => entry.group === 'contracted')).toHaveLength(33)
    }
    expect(allKana).toHaveLength(208)
    expect(new Set(allKana.map((entry) => entry.id)).size).toBe(208)
    expect(new Set(hiragana.map((entry) => entry.character)).size).toBe(104)
    expect(new Set(katakana.map((entry) => entry.character)).size).toBe(104)
  })

  it('mantiene lecturas paralelas y caracteres distintos entre hiragana y katakana', () => {
    expect(hiragana.map((entry) => entry.romaji)).toEqual(katakana.map((entry) => entry.romaji))
    expect(hiragana.every((entry, index) => entry.character !== katakana[index]!.character)).toBe(true)
    expect(getKana('hiragana')).toBe(hiragana)
    expect(getKana('katakana')).toBe(katakana)
  })

  it('contiene lecturas representativas correctas', () => {
    expect(hiragana.find((entry) => entry.character === 'し')?.romaji).toBe('shi')
    expect(hiragana.find((entry) => entry.character === 'ち')?.romaji).toBe('chi')
    expect(hiragana.find((entry) => entry.character === 'つ')?.romaji).toBe('tsu')
    expect(hiragana.find((entry) => entry.character === 'ふ')?.romaji).toBe('fu')
    expect(katakana.find((entry) => entry.character === 'キャ')?.romaji).toBe('kya')
    expect(katakana.find((entry) => entry.character === 'ジョ')?.romaji).toBe('jo')
  })

  it('acepta Hepburn y equivalencias explícitas sin aceptar aproximaciones', () => {
    const shi = hiragana.find((entry) => entry.character === 'し')!
    const dzu = hiragana.find((entry) => entry.character === 'づ')!
    expect(matchesKanaRomaji(shi, ' SHI ')).toBe(true)
    expect(matchesKanaRomaji(shi, 'si')).toBe(true)
    expect(matchesKanaRomaji(shi, 'chi')).toBe(false)
    expect(matchesKanaRomaji(dzu, 'zu')).toBe(true)
    expect(matchesKanaRomaji(dzu, 'dzu')).toBe(true)
  })
})
