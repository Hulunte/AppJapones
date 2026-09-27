import { describe, expect, it } from 'vitest'
import joyoRecords from '../kanji.joyo.json'
import extendedRecords from '../kanji.extended.json'
import initialRecords from '../kanji.initial.json'
import readingAudit from '../../../docs/data/kanji-reading-audit.json'
import vocabularyAudit from '../../../docs/data/kanji-vocabulary-audit.json'
import targetReadingOverrides from '../../../scripts/data/target-reading-overrides.json'
import type { KanjiProgress } from '../../domain/progress/KanjiProgress'
import { validateKanjiRecords } from './KanjiDataValidator'
import { allKanji, getUnlockedKanji } from './KanjiCatalog'

describe('catálogo ampliado de kanji', () => {
  it('contiene exactamente 2,136 Jōyō válidos y una ampliación sin duplicados', () => {
    expect(joyoRecords).toHaveLength(2136)
    expect(extendedRecords).toHaveLength(442)
    expect(validateKanjiRecords(joyoRecords)).toEqual({ valid: true, errors: [] })
    expect(validateKanjiRecords(extendedRecords)).toEqual({ valid: true, errors: [] })

    const characters = allKanji.map((item) => item.character)
    expect(new Set(characters).size).toBe(characters.length)
    expect(allKanji).toHaveLength(2578)
  })

  it('mantiene sincronizados todos los datos de los diez kanji iniciales', () => {
    expect(joyoRecords.slice(0, 10)).toEqual(initialRecords)
  })

  it('presenta 金 con la lectura de carácter asociada a oro', () => {
    const gold = joyoRecords.find(({ character }) => character === '金')

    expect(gold).toMatchObject({
      targetReading: { kana: 'きん', romaji: 'kin', acceptedEquivalents: [] },
      meaningEs: { text: 'oro' },
    })
  })

  it('usa las lecturas habituales de los numerales como objetivos pedagógicos', () => {
    const readings = Object.fromEntries(joyoRecords
      .filter(({ character }) => '一二三四五六七八九十百千万'.includes(character))
      .map(({ character, targetReading }) => [character, targetReading]))

    expect(readings).toEqual({
      一: { kana: 'いち', romaji: 'ichi', acceptedEquivalents: [] },
      二: { kana: 'に', romaji: 'ni', acceptedEquivalents: [] },
      三: { kana: 'さん', romaji: 'san', acceptedEquivalents: [] },
      四: { kana: 'よん', romaji: 'yon', acceptedEquivalents: ['shi'] },
      五: { kana: 'ご', romaji: 'go', acceptedEquivalents: [] },
      六: { kana: 'ろく', romaji: 'roku', acceptedEquivalents: [] },
      七: { kana: 'なな', romaji: 'nana', acceptedEquivalents: ['shichi'] },
      八: { kana: 'はち', romaji: 'hachi', acceptedEquivalents: [] },
      九: { kana: 'きゅう', romaji: 'kyuu', acceptedEquivalents: ['ku'] },
      十: { kana: 'じゅう', romaji: 'juu', acceptedEquivalents: [] },
      百: { kana: 'ひゃく', romaji: 'hyaku', acceptedEquivalents: [] },
      千: { kana: 'せん', romaji: 'sen', acceptedEquivalents: [] },
      万: { kana: 'まん', romaji: 'man', acceptedEquivalents: [] },
    })
  })

  it('presenta 円 como yen con la lectura individual en', () => {
    const yen = joyoRecords.find(({ character }) => character === '円')

    expect(yen).toMatchObject({
      targetReading: { kana: 'えん', romaji: 'en', acceptedEquivalents: [] },
      meaningEs: { text: 'yen', alternatives: ['círculo', 'redondo'] },
    })
  })

  it('presenta 学 como kanji individual gaku y no como el verbo manabu', () => {
    const study = joyoRecords.find(({ character }) => character === '学')

    expect(study).toMatchObject({
      targetReading: { kana: 'がく', romaji: 'gaku', acceptedEquivalents: [] },
    })
  })

  it('alinea 本 con libro=hon y no mezcla la lectura de origen=moto', () => {
    const book = joyoRecords.find(({ character }) => character === '本')

    expect(book).toMatchObject({
      targetReading: { kana: 'ほん', romaji: 'hon', acceptedEquivalents: [] },
      meaningEs: { text: 'libro' },
    })
  })

  it('usa ookii y chiisai individualmente, y reserva dai y shou para compuestos', () => {
    const readings = Object.fromEntries(joyoRecords
      .filter(({ character }) => character === '大' || character === '小')
      .map(({ character, targetReading }) => [character, targetReading]))

    expect(readings).toEqual({
      大: { kana: 'おおきい', romaji: 'ookii', acceptedEquivalents: [] },
      小: { kana: 'ちいさい', romaji: 'chiisai', acceptedEquivalents: [] },
    })
  })

  it('distingue el kanji individual 名=na de la palabra compuesta 名前=namae', () => {
    const name = joyoRecords.find(({ character }) => character === '名')

    expect(name).toMatchObject({
      targetReading: { kana: 'な', romaji: 'na', acceptedEquivalents: [] },
      meaningEs: { text: 'nombre' },
    })
    expect(name?.targetReading.romaji).not.toBe('namae')
  })

  it('no conserva marcadores técnicos de okurigana en las lecturas mostradas', () => {
    const generatedRecords = [...joyoRecords, ...extendedRecords]

    expect(generatedRecords).toHaveLength(joyoRecords.length + extendedRecords.length)
    for (const record of generatedRecords) {
      expect(record.targetReading.kana, record.character).not.toMatch(/[.\-]/)
      expect(record.targetReading.romaji, record.character).not.toMatch(/[.\-]/)
    }
  })

  it('identifica exhaustivamente los únicos Jōyō sin lectura independiente', () => {
    const unavoidable = readingAudit.records
      .filter(({ selection }) => selection === 'OKURIGANA_ONLY_KUN')
      .map(({ character }) => character)

    expect(unavoidable).toEqual(['込', '匂'])
  })

  it('aplica todas las correcciones pedagógicas revisadas', () => {
    const recordsByCharacter = new Map(allKanji.map((record) => [record.character, record]))

    for (const [character, override] of Object.entries(targetReadingOverrides)) {
      const expectedReading = {
        kana: override.kana,
        romaji: override.romaji,
        acceptedEquivalents: override.acceptedEquivalents,
      }
      expect(recordsByCharacter.get(character)?.targetReading, character).toEqual(expectedReading)
    }
  })

  it('deja únicamente los avisos léxicos revisados', () => {
    const reviewedWarnings = [
      '小', '出', '入', '内', '米', '験', '兵', '証', '故',
      '眼', '値', '敵', '虚', '洞', '痴', '蒼',
    ]
    const warnings = vocabularyAudit.records
      .filter(({ status }) => status === 'REVIEWED')
      .map(({ character }) => character)

    expect(warnings).toEqual(reviewedWarnings)
    for (const record of vocabularyAudit.records.filter(({ status }) => status === 'REVIEWED')) {
      expect(['UNIQUE_MISMATCH', 'AMBIGUOUS_MISMATCH']).toContain(record.lexicalStatus)
      expect(record.review).toEqual(expect.any(String))
    }
  })

  it('completa la primera vuelta y después desbloquea uno por cada cinco aciertos', () => {
    expect(getUnlockedKanji(allKanji, [])).toHaveLength(10)
    expect(getUnlockedKanji(allKanji, progressFor(joyoRecords.slice(0, 9)))).toHaveLength(10)
    expect(getUnlockedKanji(allKanji, progressFor(joyoRecords.slice(0, 10)))).toHaveLength(12)
    expect(getUnlockedKanji(allKanji, [
      ...progressFor(joyoRecords.slice(0, 10)),
      progressRecord(joyoRecords[10].id, 5),
    ])).toHaveLength(13)
  })
})

function progressFor(records: readonly { id: string }[]): KanjiProgress[] {
  return records.map(({ id }) => progressRecord(id, 1))
}

function progressRecord(id: string, correctCount: number): KanjiProgress {
  return {
    kanjiId: id,
    state: 'kana',
    correctCount,
    incorrectCount: 0,
    correctStreak: correctCount,
    incorrectStreak: 0,
    lastReviewedAt: 1,
    nextReviewAt: 2,
  }
}
