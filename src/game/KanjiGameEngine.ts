import type { CompoundWord } from '../domain/compounds/CompoundWord'
import type { Kanji } from '../domain/kanji/Kanji'
import { matchesRomajiAnswer, normalizeRomaji, type TargetReading } from '../domain/kanji/TargetReading'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'

export type GameContentKind = 'kanji' | 'compound'

export type GameContent = {
  readonly id: string
  readonly kind: GameContentKind
  readonly display: string
  readonly targetReading: TargetReading
  readonly meaning: string
}

export type FallingGameItem = GameContent & {
  readonly instanceId: string
  readonly lane: number
  readonly progress: number
  readonly fallDurationMs: number
}

export type KanjiGameState = {
  readonly status: 'ready' | 'running' | 'paused' | 'game-over'
  readonly lives: number
  readonly score: number
  readonly combo: number
  readonly maxCombo: number
  readonly hits: number
  readonly misses: number
  readonly elapsedMs: number
  readonly spawnElapsedMs: number
  readonly sequence: number
  readonly items: readonly FallingGameItem[]
  readonly feedback: 'correct' | 'incorrect' | null
}

export type RandomSource = () => number

const initialLives = 3
const maximumFallingItems = 3
const laneCount = 4
const minimumVerticalSeparation = 25

export function buildGameContentPool(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  compounds: readonly CompoundWord[],
  practicedCompoundIds: readonly string[],
): readonly GameContent[] {
  const progressById = new Map(progress.map((item) => [item.kanjiId, item]))
  const seenKanji = kanji.filter((item) => {
    const itemProgress = progressById.get(item.id)
    return itemProgress !== undefined && itemProgress.state !== 'new'
  })
  const seenCharacters = new Set(seenKanji.map((item) => item.character))
  const practiced = new Set(practicedCompoundIds)

  const individualItems = seenKanji.map<GameContent>((item) => Object.freeze({
    id: `kanji:${item.id}`,
    kind: 'kanji',
    display: item.character,
    targetReading: item.targetReading,
    meaning: item.meaningEs.displayText,
  }))
  const compoundItems = compounds
    .filter((word) => practiced.has(word.id) && word.componentKanji.every((character) => seenCharacters.has(character)))
    .map<GameContent>((word) => Object.freeze({
      id: `compound:${word.id}`,
      kind: 'compound',
      display: word.writtenForm,
      targetReading: word.targetReading,
      meaning: word.meaningEs.displayText,
    }))

  return Object.freeze([...individualItems, ...compoundItems])
}

export function createReadyGame(): KanjiGameState {
  return freezeState({
    status: 'ready',
    lives: initialLives,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hits: 0,
    misses: 0,
    elapsedMs: 0,
    spawnElapsedMs: 0,
    sequence: 0,
    items: [],
    feedback: null,
  })
}

export function startGame(pool: readonly GameContent[], random: RandomSource = Math.random): KanjiGameState {
  if (pool.length === 0) return createReadyGame()
  return spawnItem({ ...createReadyGame(), status: 'running' }, pool, random)
}

export function toggleGamePause(state: KanjiGameState): KanjiGameState {
  if (state.status === 'running') return freezeState({ ...state, status: 'paused', feedback: null })
  if (state.status === 'paused') return freezeState({ ...state, status: 'running', feedback: null })
  return state
}

export function advanceGame(
  state: KanjiGameState,
  deltaMs: number,
  pool: readonly GameContent[],
  random: RandomSource = Math.random,
): KanjiGameState {
  if (state.status !== 'running') return state
  if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new RangeError('deltaMs debe ser un número no negativo.')

  const advanced = state.items.map((item) => Object.freeze({
    ...item,
    progress: item.progress + (deltaMs / item.fallDurationMs) * 100,
  }))
  const missed = advanced.filter((item) => item.progress >= 100).length
  const lives = Math.max(0, state.lives - missed)
  let next = freezeState({
    ...state,
    status: lives === 0 ? 'game-over' as const : state.status,
    lives,
    combo: missed > 0 ? 0 : state.combo,
    misses: state.misses + missed,
    elapsedMs: state.elapsedMs + deltaMs,
    spawnElapsedMs: state.spawnElapsedMs + deltaMs,
    items: advanced.filter((item) => item.progress < 100),
    feedback: missed > 0 ? 'incorrect' as const : state.feedback,
  })

  if (next.status !== 'running') return next
  const spawnInterval = Math.max(1_800, 3_500 - Math.floor(next.score / 1_000) * 180)
  if (next.spawnElapsedMs >= spawnInterval && next.items.length < maximumFallingItems) {
    next = spawnItem({ ...next, spawnElapsedMs: next.spawnElapsedMs - spawnInterval }, pool, random)
  }
  return next
}

export function submitGameAnswer(
  state: KanjiGameState,
  answer: string,
  pool?: readonly GameContent[],
  random: RandomSource = Math.random,
): KanjiGameState {
  if (state.status !== 'running' || normalizeRomaji(answer).length === 0) return state
  const match = [...state.items]
    .filter((item) => matchesRomajiAnswer(answer, item.targetReading))
    .sort((left, right) => right.progress - left.progress)[0]

  if (match === undefined) return freezeState({ ...state, feedback: 'incorrect' })

  const combo = state.combo + 1
  const answered = freezeState({
    ...state,
    score: state.score + 100 + state.combo * 20,
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
    hits: state.hits + 1,
    items: state.items.filter((item) => item.instanceId !== match.instanceId),
    feedback: 'correct',
  })
  return answered.items.length === 0 && pool !== undefined && pool.length > 0
    ? spawnItem(answered, pool, random)
    : answered
}

function spawnItem(
  state: KanjiGameState,
  pool: readonly GameContent[],
  random: RandomSource,
): KanjiGameState {
  const eligible = pool.filter((candidate) => (
    !state.items.some((item) => item.id === candidate.id)
    && !state.items.some((item) => answersOverlap(item.targetReading, candidate.targetReading))
  ))
  if (eligible.length === 0) return freezeState(state)

  const availableLanes = Array.from({ length: laneCount }, (_, lane) => lane).filter((lane) => (
    state.items.every((item) => (
      Math.abs(item.progress - 8) >= minimumVerticalSeparation
      || Math.abs(item.lane - lane) >= 2
    ))
  ))
  if (availableLanes.length === 0) return freezeState(state)

  const content = eligible[randomIndex(eligible.length, random)]!
  const sequence = state.sequence + 1
  const item: FallingGameItem = Object.freeze({
    ...content,
    instanceId: `falling-${sequence}`,
    lane: availableLanes[randomIndex(availableLanes.length, random)]!,
    progress: 8,
    fallDurationMs: fallDurationFor(content.kind, state.score),
  })
  return freezeState({ ...state, sequence, items: [...state.items, item] })
}

function fallDurationFor(kind: GameContentKind, score: number): number {
  const individualDuration = Math.max(7_000, 15_000 - Math.floor(score / 1_000) * 650)
  return kind === 'compound' ? individualDuration * 1.25 : individualDuration
}

function answersOverlap(left: TargetReading, right: TargetReading): boolean {
  const leftAnswers = new Set([left.romaji, ...left.acceptedEquivalents].map(normalizeRomaji))
  return [right.romaji, ...right.acceptedEquivalents].some((answer) => leftAnswers.has(normalizeRomaji(answer)))
}

function randomIndex(length: number, random: RandomSource): number {
  const value = random()
  const normalized = Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999) : 0
  return Math.floor(normalized * length)
}

function freezeState(state: KanjiGameState): KanjiGameState {
  return Object.freeze({ ...state, items: Object.freeze([...state.items]) })
}
