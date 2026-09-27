import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { toRomaji } from 'wanakana'

const sourcePath = process.argv[2]
if (!sourcePath) throw new Error('Uso: node scripts/verify-compound-catalog.mjs <JMdict.gz>')

const records = JSON.parse(await readFile(
  new URL('../src/data/compounds.initial.json', import.meta.url),
  'utf8',
))
const xml = gunzipSync(await readFile(sourcePath)).toString('utf8')
const entriesById = new Map(
  [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((match) => {
    const block = match[1]
    return [tagValues(block, 'ent_seq')[0], block]
  }),
)

for (const record of records) {
  const entry = entriesById.get(record.sourceEntryId)
  if (!entry) throw new Error(`${record.writtenForm}: no existe JMdict ${record.sourceEntryId}.`)
  if (!tagValues(entry, 'keb').includes(record.writtenForm)) {
    throw new Error(`${record.writtenForm}: la grafía no pertenece a la entrada declarada.`)
  }

  const readings = tagValues(entry, 'reb')
  if (!readings.includes(record.targetReading.kana)) {
    throw new Error(`${record.writtenForm}: la lectura ${record.targetReading.kana} no existe en JMdict.`)
  }
  const readingRomaji = readings.map((reading) => normalizeRomaji(toRomaji(reading)))
  for (const romaji of [record.targetReading.romaji, ...record.targetReading.acceptedEquivalents]) {
    if (!readingRomaji.includes(normalizeRomaji(romaji))) {
      throw new Error(`${record.writtenForm}: el romaji ${romaji} no corresponde a una lectura de JMdict.`)
    }
  }

  const glosses = spanishGlosses(entry).map(normalize)
  for (const meaning of [record.meaningEs.text, ...(record.meaningEs.alternatives ?? [])]) {
    if (!glosses.includes(normalize(meaning))) {
      throw new Error(`${record.writtenForm}: el significado «${meaning}» no figura en JMdict.`)
    }
  }
}

console.log(`COMPUESTOS_OK ${records.length} registros verificados contra JMdict`)

function spanishGlosses(block) {
  return [...block.matchAll(/<gloss\b([^>]*)>([\s\S]*?)<\/gloss>/g)]
    .filter((match) => /xml:lang=["']spa["']/.test(match[1]))
    .map((match) => decodeXml(match[2]).trim())
}

function tagValues(block, tag) {
  const pattern = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'g')
  return [...block.matchAll(pattern)].map((match) => decodeXml(match[1]).trim())
}

function decodeXml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
}

function normalize(value) {
  return value.normalize('NFC').toLocaleLowerCase('es')
}

function normalizeRomaji(value) {
  return value.toLowerCase().replaceAll("'", '')
}
