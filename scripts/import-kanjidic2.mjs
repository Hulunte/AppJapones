import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { XMLParser } from 'fast-xml-parser'
import { toHiragana, toRomaji } from 'wanakana'

const SOURCE_URL = 'https://www.edrdg.org/kanjidic/kanjidic2.xml.gz'
const INITIAL_CHARACTERS = ['日', '月', '火', '水', '木', '金', '土', '人', '大', '小']
const JOYO_GRADES = new Set([1, 2, 3, 4, 5, 6, 8])
const generatedAt = new Date().toISOString()
const sourcePath = process.argv[2]

const compressed = sourcePath
  ? await readFile(sourcePath)
  : Buffer.from(await (await fetch(SOURCE_URL)).arrayBuffer())
const sourceSha256 = createHash('sha256').update(compressed).digest('hex')
const xml = gunzipSync(compressed).toString('utf8')
const parser = new XMLParser({ ignoreAttributes: false, trimValues: true })
const parsed = parser.parse(xml)
const sourceCharacters = asArray(parsed.kanjidic2.character)
const supplement = JSON.parse(await readFile(
  new URL('./data/joyo-spanish-supplement.json', import.meta.url),
  'utf8',
))
const targetReadingOverrides = JSON.parse(await readFile(
  new URL('./data/target-reading-overrides.json', import.meta.url),
  'utf8',
))
const vocabularyAudit = JSON.parse(await readFile(
  new URL('../docs/data/kanji-vocabulary-audit.json', import.meta.url),
  'utf8',
))
const initialRecords = JSON.parse(await readFile(
  new URL('../src/data/kanji.initial.json', import.meta.url),
  'utf8',
))
const initialByCharacter = new Map(initialRecords.map((record) => [record.character, record]))

const normalized = sourceCharacters.map(normalizeSourceCharacter)
validateTargetReadingOverrides(normalized, targetReadingOverrides, vocabularyAudit)
const joyoSource = normalized.filter((item) => JOYO_GRADES.has(item.grade))
if (joyoSource.length !== 2136) {
  throw new Error(`KANJIDIC2 devolvió ${joyoSource.length} Jōyō; se esperaban 2136.`)
}
const missingSpanishJoyo = joyoSource
  .filter((item) => item.spanishMeanings.length === 0)
  .map((item) => item.character)
  .toSorted()
const supplementedCharacters = Object.keys(supplement).toSorted()
if (JSON.stringify(missingSpanishJoyo) !== JSON.stringify(supplementedCharacters)) {
  throw new Error('El suplemento español no coincide exactamente con los Jōyō sin m_lang="es".')
}

const initialOrder = new Map(INITIAL_CHARACTERS.map((character, index) => [character, index]))
const joyoOrdered = joyoSource.toSorted((left, right) => {
  const leftInitial = initialOrder.get(left.character)
  const rightInitial = initialOrder.get(right.character)
  if (leftInitial !== undefined || rightInitial !== undefined) {
    return (leftInitial ?? Number.MAX_SAFE_INTEGER) - (rightInitial ?? Number.MAX_SAFE_INTEGER)
  }
  return compareCurriculum(left, right)
})

const joyoRecords = joyoOrdered.map((item, index) => {
  const preserved = initialByCharacter.get(item.character)
  if (preserved !== undefined) {
    return applyTargetReadingOverride(
      { ...preserved, learningOrder: index + 1 },
      item.character,
    )
  }
  return applyTargetReadingOverride(toCatalogRecord(
    item,
    index + 1,
    item.spanishMeanings.length > 0 ? item.spanishMeanings : supplement[item.character],
  ), item.character)
})
const missingJoyo = joyoRecords.filter((record) => record === null)
if (missingJoyo.length > 0 || joyoRecords.some((record) => record === null)) {
  const missingCharacters = joyoOrdered
    .filter((_, index) => joyoRecords[index] === null)
    .map((item) => `${item.character}(${item.japaneseReadings.join(',')})`)
  throw new Error(`Existen Jōyō sin lectura independiente o significado español verificable: ${missingCharacters.join(' ')}`)
}

const joyoSet = new Set(joyoSource.map((item) => item.character))
const extendedCandidates = normalized
  .filter((item) => !joyoSet.has(item.character))
  .filter((item) => item.spanishMeanings.length > 0 && item.reading !== null)
  .toSorted(compareCurriculum)
const extendedRecords = extendedCandidates.map((item, index) =>
  applyTargetReadingOverride(
    toCatalogRecord(item, joyoRecords.length + index + 1, item.spanishMeanings),
    item.character,
  ),
)

const readingAudit = [
  ...joyoOrdered.map((item, index) => readingAuditEntry(item, joyoRecords[index])),
  ...extendedCandidates.map((item, index) => readingAuditEntry(item, extendedRecords[index])),
]

const includedSet = new Set([
  ...joyoSource.map((item) => item.character),
  ...extendedCandidates.map((item) => item.character),
])
const exclusions = normalized
  .filter((item) => !includedSet.has(item.character))
  .map((item) => ({
    character: item.character,
    reason: item.reading === null
      ? item.japaneseReadings.length === 0
        ? 'NO_JAPANESE_READING'
        : 'NO_STANDALONE_READING'
      : 'NO_SPANISH_MEANING',
  }))

await mkdir(new URL('../src/data/', import.meta.url), { recursive: true })
await mkdir(new URL('../docs/data/', import.meta.url), { recursive: true })
await writeJson(
  new URL('../src/data/kanji.initial.json', import.meta.url),
  joyoRecords.slice(0, INITIAL_CHARACTERS.length),
)
await writeJson(new URL('../src/data/kanji.joyo.json', import.meta.url), joyoRecords)
await writeJson(new URL('../src/data/kanji.extended.json', import.meta.url), extendedRecords)
await writeJson(new URL('../src/data/kanji.catalog.meta.json', import.meta.url), {
  schemaVersion: 1,
  generatedAt,
  source: {
    name: 'KANJIDIC2',
    url: SOURCE_URL,
    sha256: sourceSha256,
    fileVersion: String(parsed.kanjidic2.header.file_version),
    databaseVersion: String(parsed.kanjidic2.header.database_version),
  },
  counts: {
    source: normalized.length,
    joyo: joyoRecords.length,
    extended: extendedRecords.length,
    excluded: exclusions.length,
    totalIncluded: joyoRecords.length + extendedRecords.length,
    supplementedJoyoMeanings: Object.keys(supplement).length,
  },
})
await writeJson(new URL('../docs/data/kanji-exclusions.json', import.meta.url), {
  generatedAt,
  sourceSha256,
  exclusions,
})
await writeJson(new URL('../docs/data/kanji-reading-audit.json', import.meta.url), {
  generatedAt,
  sourceSha256,
  policy: 'CURATED_OVERRIDE_KANJIDIC2_OR_JMdict_THEN_STANDALONE_KUN_THEN_ON',
  counts: Object.fromEntries(
    [...new Set(readingAudit.map((item) => item.selection))]
      .map((selection) => [selection, readingAudit.filter((item) => item.selection === selection).length]),
  ),
  records: readingAudit,
})

console.log(JSON.stringify({
  source: normalized.length,
  joyo: joyoRecords.length,
  extended: extendedRecords.length,
  excluded: exclusions.length,
  sourceSha256,
}, null, 2))

function normalizeSourceCharacter(entry) {
  const groups = asArray(entry.reading_meaning?.rmgroup)
  const readings = groups.flatMap((group) => asArray(group.reading))
  const meanings = groups.flatMap((group) => asArray(group.meaning))
  const kunReadings = unique(readings
    .filter((candidate) => attribute(candidate, 'r_type') === 'ja_kun')
    .map(text)
    .filter(Boolean))
  const onReadings = unique(readings
    .filter((candidate) => attribute(candidate, 'r_type') === 'ja_on')
    .map(text)
    .filter(Boolean))
  const standaloneKun = kunReadings.find((candidate) => !/[.\-]/.test(candidate))
  const reading = standaloneKun ?? onReadings[0] ?? kunReadings[0] ?? null
  const readingSelection = standaloneKun === reading
    ? 'STANDALONE_KUN'
    : onReadings[0] === reading
      ? 'ON_WITHOUT_STANDALONE_KUN'
      : reading !== null
        ? 'OKURIGANA_ONLY_KUN'
        : 'NO_JAPANESE_READING'
  const japaneseReadings = unique(readings
    .filter((candidate) => ['ja_kun', 'ja_on'].includes(attribute(candidate, 'r_type')))
    .map(text)
    .filter(Boolean))
  const spanishMeanings = unique(meanings
    .filter((meaning) => attribute(meaning, 'm_lang') === 'es')
    .map(text)
    .filter(Boolean))

  return {
    character: String(entry.literal),
    grade: Number(entry.misc?.grade ?? 0),
    frequency: Number(entry.misc?.freq ?? Number.MAX_SAFE_INTEGER),
    reading,
    readingSelection,
    japaneseReadings,
    spanishMeanings,
  }
}

function applyTargetReadingOverride(record, character) {
  if (record === null || targetReadingOverrides[character] === undefined) return record
  const { meaningEs, source: _source, ...targetReading } = targetReadingOverrides[character]
  return {
    ...record,
    targetReading,
    ...(meaningEs === undefined ? {} : { meaningEs }),
  }
}

function validateTargetReadingOverrides(source, overrides, vocabularyAudit) {
  const sourceByCharacter = new Map(source.map((item) => [item.character, item]))
  const auditByCharacter = new Map(
    (vocabularyAudit.records ?? []).map((item) => [item.character, item]),
  )
  for (const [character, override] of Object.entries(overrides)) {
    const sourceItem = sourceByCharacter.get(character)
    if (sourceItem === undefined) {
      throw new Error(`La excepción de lectura ${character} no existe en KANJIDIC2.`)
    }
    const sourceName = override.source ?? 'KANJIDIC2'
    if (!['KANJIDIC2', 'JMdict'].includes(sourceName)) {
      throw new Error(`La fuente ${sourceName} de ${character} no está permitida.`)
    }
    const kanjidicReadings = sourceItem.japaneseReadings.map((reading) =>
      toHiragana(reading.replace(/[.\-]/g, '')),
    )
    const jmdictReadings = (auditByCharacter.get(character)?.standaloneWords ?? []).map(
      ({ reading }) => toHiragana(reading.replace(/[.\-]/g, '')),
    )
    const permittedReadings = sourceName === 'JMdict' ? jmdictReadings : kanjidicReadings
    if (!permittedReadings.includes(override.kana)) {
      throw new Error(`La lectura objetivo ${character}=${override.kana} no existe en ${sourceName}.`)
    }
    const permittedRomaji = permittedReadings.map((reading) => toRomaji(reading).toLowerCase())
    const requestedRomaji = [override.romaji, ...override.acceptedEquivalents]
    if (requestedRomaji.some((reading) => !permittedRomaji.includes(reading))) {
      throw new Error(`Una equivalencia configurada para ${character} no existe en ${sourceName}.`)
    }
  }
}

function toCatalogRecord(item, learningOrder, meanings) {
  if (item.reading === null || !Array.isArray(meanings) || meanings.length === 0) return null
  const normalizedMeanings = unique(meanings.map((meaning) => String(meaning).trim()).filter(Boolean))
  const targetKana = toHiragana(item.reading.replace(/[.\-]/g, ''))
  return {
    id: `kanji-u${item.character.codePointAt(0).toString(16)}`,
    character: item.character,
    targetReading: {
      kana: targetKana,
      romaji: toRomaji(targetKana).toLowerCase(),
      acceptedEquivalents: [],
    },
    meaningEs: {
      text: normalizedMeanings[0],
      ...(normalizedMeanings.length > 1 ? { alternatives: normalizedMeanings.slice(1) } : {}),
    },
    learningOrder,
    priority: 50,
  }
}

function readingAuditEntry(item, record) {
  const isInitial = initialByCharacter.has(item.character)
  const override = targetReadingOverrides[item.character]
  return {
    character: item.character,
    targetKana: record.targetReading.kana,
    targetRomaji: record.targetReading.romaji,
    selection: override !== undefined
      ? 'CURATED_OVERRIDE'
      : isInitial
        ? 'PRESERVED_INITIAL'
        : item.readingSelection,
    source: override?.source ?? 'KANJIDIC2',
    sourceReadings: item.japaneseReadings,
  }
}

function compareCurriculum(left, right) {
  const gradeDifference = gradeOrder(left.grade) - gradeOrder(right.grade)
  if (gradeDifference !== 0) return gradeDifference
  if (left.frequency !== right.frequency) return left.frequency - right.frequency
  return left.character.codePointAt(0) - right.character.codePointAt(0)
}

function gradeOrder(grade) {
  return JOYO_GRADES.has(grade) ? grade : 99
}

function asArray(value) {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

function text(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim()
  return value && typeof value === 'object' ? String(value['#text'] ?? '').trim() : ''
}

function attribute(value, name) {
  return value && typeof value === 'object' ? value[`@_${name}`] : undefined
}

function unique(values) {
  const seen = new Set()
  return values.filter((value) => {
    const key = value.toLocaleLowerCase('es')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

async function writeJson(url, value) {
  await writeFile(url, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}
