import { describe, expect, it } from 'vitest'
import { toHiragana, toRomaji } from 'wanakana'
import vocabularyAudit from '../../../docs/data/kanji-vocabulary-audit.json'
import targetReadingOverrides from '../../../scripts/data/target-reading-overrides.json'
import extendedRecords from '../kanji.extended.json'
import joyoRecords from '../kanji.joyo.json'
import { validateKanjiRecords } from './KanjiDataValidator'

describe('datos generados del catálogo', () => {
  it('cumplen el contrato de importación registro por registro', () => {
    const result = validateKanjiRecords([...joyoRecords, ...extendedRecords])
    expect(result.errors, JSON.stringify(result.errors.slice(0, 20), null, 2)).toEqual([])
    expect(result.valid).toBe(true)
  })

  it('deriva el romaji canónico de la lectura kana mostrada', () => {
    for (const record of [...joyoRecords, ...extendedRecords]) {
      const expectedRomaji = toRomaji(toHiragana(record.targetReading.kana)).toLowerCase()
      expect(record.targetReading.romaji, record.character).toBe(expectedRomaji)
    }
  })

  it('verifica las excepciones que declaran una lectura de JMdict', () => {
    const auditByCharacter = new Map(
      vocabularyAudit.records.map((record) => [record.character, record]),
    )

    for (const [character, override] of Object.entries(targetReadingOverrides)) {
      if (!('source' in override) || override.source !== 'JMdict') continue
      const readings = (auditByCharacter.get(character)?.standaloneWords ?? [])
        .map(({ reading }) => toHiragana(reading))
      expect(readings, character).toContain(override.kana)
    }
  })
})
