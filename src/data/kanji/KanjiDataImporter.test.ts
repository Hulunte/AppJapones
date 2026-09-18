import { describe, expect, it } from 'vitest'
import { Kanji } from '../../domain/kanji/Kanji'
import { MeaningEs } from '../../domain/kanji/MeaningEs'
import { TargetReading } from '../../domain/kanji/TargetReading'
import { KanjiDataImportError, importKanjiRecords } from './KanjiDataImporter'
import { validateKanjiRecords, type KanjiRecord } from './KanjiDataValidator'

const validRecord: KanjiRecord = {
  id: 'kanji-ichi', character: '一',
  targetReading: { kana: 'いち', romaji: 'ichi', acceptedEquivalents: ['iti'] },
  meaningEs: { text: 'uno' }, learningOrder: 1, priority: 50,
}

describe('importKanjiRecords', () => {
  it('crea entidades de dominio sin ordenar ni mutar los registros', () => {
    const records = [validRecord, { ...validRecord, id: 'kanji-ni', character: '二', learningOrder: 2 }]
    const snapshot = structuredClone(records)
    const imported = importKanjiRecords(records)

    expect(imported.map(({ id }) => id)).toEqual(['kanji-ichi', 'kanji-ni'])
    expect(records).toEqual(snapshot)
    expect(imported[0]).toBeInstanceOf(Kanji)
    expect(imported[0].targetReading).toBeInstanceOf(TargetReading)
    expect(imported[0].meaningEs).toBeInstanceOf(MeaningEs)
  })

  it('lanza todos y exactamente los errores de validación', () => {
    const input = [{ ...validRecord, id: '', priority: 101 }]
    const expectedErrors = validateKanjiRecords(input).errors

    try {
      importKanjiRecords(input)
      throw new Error('La importación debía fallar.')
    } catch (caught) {
      expect(caught).toBeInstanceOf(KanjiDataImportError)
      expect((caught as KanjiDataImportError).errors).toEqual(expectedErrors)
    }
  })
})
