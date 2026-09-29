import { describe, expect, it } from 'vitest'
import { allKanji } from './KanjiCatalog'
import { localizeKanjiCatalog } from './localizeKanjiCatalog'

describe('localizeKanjiCatalog', () => {
  it('mantiene lecturas y cambia únicamente los significados al inglés', () => {
    const source = allKanji.find((item) => item.character === '日')!
    const localized = localizeKanjiCatalog([source], 'en')[0]!

    expect(localized.meaningEs.all).toContain('day')
    expect(localized.targetReading.toJSON()).toEqual(source.targetReading.toJSON())
    expect(localized.id).toBe(source.id)
  })

  it('reutiliza el catálogo original en español', () => {
    expect(localizeKanjiCatalog(allKanji, 'es')).toBe(allKanji)
  })

  it('dispone de un significado inglés válido para todo el catálogo', () => {
    const localized = localizeKanjiCatalog(allKanji, 'en')
    expect(localized).toHaveLength(allKanji.length)
    expect(localized.every((item) => item.meaningEs.text.length > 0)).toBe(true)
  })
})
