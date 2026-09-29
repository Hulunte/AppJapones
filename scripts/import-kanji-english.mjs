import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { XMLParser } from 'fast-xml-parser'

const SOURCE_URL = 'https://www.edrdg.org/kanjidic/kanjidic2.xml.gz'
const sourcePath = process.argv[2]
const compressed = sourcePath
  ? await readFile(sourcePath)
  : Buffer.from(await (await fetch(SOURCE_URL)).arrayBuffer())
const xml = gunzipSync(compressed).toString('utf8')
const parsed = new XMLParser({ ignoreAttributes: false, trimValues: true }).parse(xml)
const sourceByCharacter = new Map(
  asArray(parsed.kanjidic2.character).map((entry) => [String(entry.literal), entry]),
)

const catalogs = await Promise.all([
  readJson(new URL('../src/data/kanji.joyo.json', import.meta.url)),
  readJson(new URL('../src/data/kanji.extended.json', import.meta.url)),
])
const meanings = {}

for (const record of catalogs.flat()) {
  const source = sourceByCharacter.get(record.character)
  const english = unique(
    asArray(source?.reading_meaning?.rmgroup)
      .flatMap((group) => asArray(group.meaning))
      .filter((meaning) => attribute(meaning, 'm_lang') === undefined)
      .map(text)
      .filter(Boolean),
  )

  const safeMeanings = english.filter((meaning) => !/^(?:TBD|UNKNOWN|N\/A|PLACEHOLDER|TEST|FIXME|TODO)$/i.test(meaning))
  if (safeMeanings.length === 0) {
    throw new Error(`No English meaning found for ${record.character}.`)
  }

  meanings[record.id] = {
    text: safeMeanings[0],
    ...(safeMeanings.length > 1 ? { alternatives: safeMeanings.slice(1) } : {}),
  }
}

await writeFile(
  new URL('../src/data/kanji.meanings.en.json', import.meta.url),
  `${JSON.stringify(meanings, null, 2)}\n`,
  'utf8',
)

console.log(`Generated ${Object.keys(meanings).length} English kanji meanings.`)

async function readJson(url) {
  return JSON.parse(await readFile(url, 'utf8'))
}

function asArray(value) {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

function attribute(value, name) {
  return value && typeof value === 'object' ? value[`@_${name}`] : undefined
}

function text(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim()
  return value && typeof value === 'object' ? String(value['#text'] ?? '').trim() : ''
}

function unique(values) {
  const seen = new Set()
  return values.filter((value) => {
    const key = value.toLocaleLowerCase('en')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
