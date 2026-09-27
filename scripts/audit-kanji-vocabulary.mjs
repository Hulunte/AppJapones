import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { toHiragana } from 'wanakana'

const sourcePath = process.argv[2]
if (!sourcePath) throw new Error('Uso: node scripts/audit-kanji-vocabulary.mjs <JMdict.gz>')

const compressed = await readFile(sourcePath)
const xml = gunzipSync(compressed).toString('utf8')
const joyo = JSON.parse(await readFile(new URL('../src/data/kanji.joyo.json', import.meta.url), 'utf8'))
const extended = JSON.parse(await readFile(new URL('../src/data/kanji.extended.json', import.meta.url), 'utf8'))
const catalog = [...joyo, ...extended]
const reviewedWarnings = JSON.parse(await readFile(
  new URL('./data/reviewed-vocabulary-warnings.json', import.meta.url),
  'utf8',
))
const catalogCharacters = new Set(catalog.map((record) => record.character))
const standaloneWords = new Map()

for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
  const entry = match[1]
  const spellings = tagValues(entry, 'keb')
    .filter((spelling) => [...spelling].length === 1 && catalogCharacters.has(spelling))
  if (spellings.length === 0) continue

  const readings = [...entry.matchAll(/<r_ele>([\s\S]*?)<\/r_ele>/g)].map((readingMatch) => ({
    text: tagValues(readingMatch[1], 'reb')[0],
    restrictions: tagValues(readingMatch[1], 're_restr'),
  })).filter((reading) => reading.text)
  const senses = [...entry.matchAll(/<sense>([\s\S]*?)<\/sense>/g)].map((senseMatch) => ({
    spellings: tagValues(senseMatch[1], 'stagk'),
    readings: tagValues(senseMatch[1], 'stagr'),
    meanings: spanishGlosses(senseMatch[1]),
  })).filter((sense) => sense.meanings.length > 0)

  for (const spelling of spellings) {
    for (const reading of readings) {
      if (reading.restrictions.length > 0 && !reading.restrictions.includes(spelling)) continue
      for (const sense of senses) {
        if (sense.spellings.length > 0 && !sense.spellings.includes(spelling)) continue
        if (sense.readings.length > 0 && !sense.readings.includes(reading.text)) continue
        addStandaloneWord(spelling, reading.text, sense.meanings)
      }
    }
  }
}

const records = catalog.map((record) => {
  const candidates = [...(standaloneWords.get(record.character)?.values() ?? [])]
    .map((candidate) => ({
      reading: candidate.reading,
      romajiComparableKana: toHiragana(candidate.reading),
      spanishMeanings: [...candidate.meanings].toSorted((left, right) => left.localeCompare(right, 'es')),
    }))
    .toSorted((left, right) => left.reading.localeCompare(right.reading, 'ja'))
  const configuredMeaning = record.meaningEs.text
  const matchingReadings = candidates
    .filter((candidate) => candidate.spanishMeanings.some((meaning) =>
      meaningsMatch(configuredMeaning, meaning),
    ))
    .map((candidate) => candidate.romajiComparableKana)
    .filter((reading, index, values) => values.indexOf(reading) === index)
  const targetKana = toHiragana(record.targetReading.kana)
  const lexicalStatus = candidates.length === 0
    ? 'NO_EXACT_STANDALONE_WORD'
    : matchingReadings.includes(targetKana)
      ? 'MATCH'
      : matchingReadings.length === 1
        ? 'UNIQUE_MISMATCH'
        : matchingReadings.length > 1
          ? 'AMBIGUOUS_MISMATCH'
          : 'NO_SPANISH_MEANING_MATCH'
  const isReviewed = Object.prototype.hasOwnProperty.call(reviewedWarnings, record.character)
  const status = isReviewed && ['UNIQUE_MISMATCH', 'AMBIGUOUS_MISMATCH'].includes(lexicalStatus)
    ? 'REVIEWED'
    : lexicalStatus

  return {
    character: record.character,
    configuredMeaning: record.meaningEs,
    configuredReading: record.targetReading,
    status,
    ...(isReviewed ? { lexicalStatus, review: reviewedWarnings[record.character] } : {}),
    matchingReadings,
    standaloneWords: candidates,
  }
})

const statuses = [...new Set(records.map((record) => record.status))]
const report = {
  generatedAt: new Date().toISOString(),
  source: {
    name: 'JMdict',
    url: 'https://www.edrdg.org/pub/Nihongo/JMdict.gz',
    sha256: createHash('sha256').update(compressed).digest('hex'),
  },
  counts: Object.fromEntries(statuses.map((status) => [
    status,
    records.filter((record) => record.status === status).length,
  ])),
  records,
}

await writeFile(
  new URL('../docs/data/kanji-vocabulary-audit.json', import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
  'utf8',
)
console.log(JSON.stringify(report.counts, null, 2))

function addStandaloneWord(character, reading, meanings) {
  let readings = standaloneWords.get(character)
  if (!readings) {
    readings = new Map()
    standaloneWords.set(character, readings)
  }
  let candidate = readings.get(reading)
  if (!candidate) {
    candidate = { reading, meanings: new Set() }
    readings.set(reading, candidate)
  }
  for (const meaning of meanings) candidate.meanings.add(meaning)
}

function spanishGlosses(block) {
  return [...block.matchAll(/<gloss\b([^>]*)>([\s\S]*?)<\/gloss>/g)]
    .filter((match) => /xml:lang=["']spa["']/.test(match[1]))
    .map((match) => decodeXml(match[2]).trim())
    .filter(Boolean)
}

function tagValues(block, tag) {
  const pattern = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'g')
  return [...block.matchAll(pattern)].map((match) => decodeXml(match[1]).trim()).filter(Boolean)
}

function decodeXml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
}

function meaningsMatch(left, right) {
  return normalizeMeaning(left) === normalizeMeaning(right)
}

function normalizeMeaning(value) {
  return String(value)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
