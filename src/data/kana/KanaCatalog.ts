import { normalizeRomaji } from '../../domain/kanji/TargetReading'

export type KanaScript = 'hiragana' | 'katakana'
export type KanaGroup = 'basic' | 'voiced' | 'contracted'

export type KanaEntry = Readonly<{
  id: string
  script: KanaScript
  character: string
  romaji: string
  acceptedEquivalents: readonly string[]
  group: KanaGroup
}>

const basicRomaji = [
  'a', 'i', 'u', 'e', 'o',
  'ka', 'ki', 'ku', 'ke', 'ko',
  'sa', 'shi', 'su', 'se', 'so',
  'ta', 'chi', 'tsu', 'te', 'to',
  'na', 'ni', 'nu', 'ne', 'no',
  'ha', 'hi', 'fu', 'he', 'ho',
  'ma', 'mi', 'mu', 'me', 'mo',
  'ya', 'yu', 'yo',
  'ra', 'ri', 'ru', 're', 'ro',
  'wa', 'wo', 'n',
] as const

const voicedRomaji = [
  'ga', 'gi', 'gu', 'ge', 'go',
  'za', 'ji', 'zu', 'ze', 'zo',
  'da', 'ji', 'zu', 'de', 'do',
  'ba', 'bi', 'bu', 'be', 'bo',
  'pa', 'pi', 'pu', 'pe', 'po',
] as const

const contractedRomaji = [
  'kya', 'kyu', 'kyo', 'sha', 'shu', 'sho', 'cha', 'chu', 'cho',
  'nya', 'nyu', 'nyo', 'hya', 'hyu', 'hyo', 'mya', 'myu', 'myo',
  'rya', 'ryu', 'ryo', 'gya', 'gyu', 'gyo', 'ja', 'ju', 'jo',
  'bya', 'byu', 'byo', 'pya', 'pyu', 'pyo',
] as const

const characters = {
  hiragana: {
    basic: [
      'あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ',
      'さ', 'し', 'す', 'せ', 'そ', 'た', 'ち', 'つ', 'て', 'と',
      'な', 'に', 'ぬ', 'ね', 'の', 'は', 'ひ', 'ふ', 'へ', 'ほ',
      'ま', 'み', 'む', 'め', 'も', 'や', 'ゆ', 'よ', 'ら', 'り',
      'る', 'れ', 'ろ', 'わ', 'を', 'ん',
    ],
    voiced: [
      'が', 'ぎ', 'ぐ', 'げ', 'ご', 'ざ', 'じ', 'ず', 'ぜ', 'ぞ',
      'だ', 'ぢ', 'づ', 'で', 'ど', 'ば', 'び', 'ぶ', 'べ', 'ぼ',
      'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ',
    ],
    contracted: [
      'きゃ', 'きゅ', 'きょ', 'しゃ', 'しゅ', 'しょ', 'ちゃ', 'ちゅ', 'ちょ',
      'にゃ', 'にゅ', 'にょ', 'ひゃ', 'ひゅ', 'ひょ', 'みゃ', 'みゅ', 'みょ',
      'りゃ', 'りゅ', 'りょ', 'ぎゃ', 'ぎゅ', 'ぎょ', 'じゃ', 'じゅ', 'じょ',
      'びゃ', 'びゅ', 'びょ', 'ぴゃ', 'ぴゅ', 'ぴょ',
    ],
  },
  katakana: {
    basic: [
      'ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'ク', 'ケ', 'コ',
      'サ', 'シ', 'ス', 'セ', 'ソ', 'タ', 'チ', 'ツ', 'テ', 'ト',
      'ナ', 'ニ', 'ヌ', 'ネ', 'ノ', 'ハ', 'ヒ', 'フ', 'ヘ', 'ホ',
      'マ', 'ミ', 'ム', 'メ', 'モ', 'ヤ', 'ユ', 'ヨ', 'ラ', 'リ',
      'ル', 'レ', 'ロ', 'ワ', 'ヲ', 'ン',
    ],
    voiced: [
      'ガ', 'ギ', 'グ', 'ゲ', 'ゴ', 'ザ', 'ジ', 'ズ', 'ゼ', 'ゾ',
      'ダ', 'ヂ', 'ヅ', 'デ', 'ド', 'バ', 'ビ', 'ブ', 'ベ', 'ボ',
      'パ', 'ピ', 'プ', 'ペ', 'ポ',
    ],
    contracted: [
      'キャ', 'キュ', 'キョ', 'シャ', 'シュ', 'ショ', 'チャ', 'チュ', 'チョ',
      'ニャ', 'ニュ', 'ニョ', 'ヒャ', 'ヒュ', 'ヒョ', 'ミャ', 'ミュ', 'ミョ',
      'リャ', 'リュ', 'リョ', 'ギャ', 'ギュ', 'ギョ', 'ジャ', 'ジュ', 'ジョ',
      'ビャ', 'ビュ', 'ビョ', 'ピャ', 'ピュ', 'ピョ',
    ],
  },
} as const

const equivalents: Readonly<Record<string, readonly string[]>> = Object.freeze({
  shi: ['si'], chi: ['ti'], tsu: ['tu'], fu: ['hu'], wo: ['o'],
  sha: ['sya'], shu: ['syu'], sho: ['syo'],
  cha: ['tya'], chu: ['tyu'], cho: ['tyo'],
  ja: ['jya', 'zya'], ju: ['jyu', 'zyu'], jo: ['jyo', 'zyo'],
})

export const hiragana = createCatalog('hiragana')
export const katakana = createCatalog('katakana')
export const allKana = Object.freeze([...hiragana, ...katakana])

export function getKana(script: KanaScript): readonly KanaEntry[] {
  return script === 'hiragana' ? hiragana : katakana
}

export function matchesKanaRomaji(entry: KanaEntry, answer: string): boolean {
  const normalized = normalizeRomaji(answer)
  return [entry.romaji, ...entry.acceptedEquivalents].some((candidate) => normalizeRomaji(candidate) === normalized)
}

function createCatalog(script: KanaScript): readonly KanaEntry[] {
  const groups = [
    ['basic', characters[script].basic, basicRomaji],
    ['voiced', characters[script].voiced, voicedRomaji],
    ['contracted', characters[script].contracted, contractedRomaji],
  ] as const

  return Object.freeze(groups.flatMap(([group, groupCharacters, readings]) => groupCharacters.map((character, index) => {
    const romaji = readings[index]!
    const accepted = [...(equivalents[romaji] ?? [])]
    if ((character === 'ぢ' || character === 'ヂ')) accepted.push('di', 'dzi')
    if ((character === 'づ' || character === 'ヅ')) accepted.push('du', 'dzu')
    return Object.freeze({
      id: `${script}-${group}-${index + 1}`,
      script,
      character,
      romaji,
      acceptedEquivalents: Object.freeze(accepted),
      group,
    })
  })))
}
