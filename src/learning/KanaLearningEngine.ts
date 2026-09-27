import type { KanaEntry } from '../data/kana/KanaCatalog'
import type { KanaProgress } from '../domain/kana/KanaProgress'

export type KanaLearningStep =
  | Readonly<{ kind: 'exposure'; entry: KanaEntry }>
  | Readonly<{ kind: 'practice'; entry: KanaEntry }>

export const KANA_UNLOCK_BATCH_SIZE = 3

/** Decide entre presentar un signo nuevo o repasar de forma ponderada los ya vistos. */
export function selectNextKanaStep(
  entries: readonly KanaEntry[],
  progress: readonly KanaProgress[],
  lastKanaId: string | null,
  random: () => number = Math.random,
): KanaLearningStep | undefined {
  if (entries.length === 0) return undefined
  const byId = new Map(progress.map((item) => [item.kanaId, item]))
  const introduced = entries.filter((entry) => byId.has(entry.id))
  const allIntroducedLearned = introduced.every((entry) => byId.get(entry.id)?.state === 'learned')
  const unseen = entries.find((entry) => !byId.has(entry.id))
  const incompleteBatch = introduced.length % KANA_UNLOCK_BATCH_SIZE !== 0

  if (unseen !== undefined && (introduced.length === 0 || incompleteBatch || allIntroducedLearned)) {
    return { kind: 'exposure', entry: unseen ?? entries[0]! }
  }

  const withoutImmediateRepeat = introduced.length > 1
    ? introduced.filter((entry) => entry.id !== lastKanaId)
    : introduced
  const candidates = withoutImmediateRepeat.length > 0 ? withoutImmediateRepeat : introduced
  const weighted = candidates.map((entry) => {
    const item = byId.get(entry.id)!
    return {
      entry,
      weight: item.state === 'learning' ? 6 + Math.min(item.incorrectCount, 4) : 1,
    }
  })
  const total = weighted.reduce((sum, item) => sum + item.weight, 0)
  let target = clampRandom(random()) * total
  for (const item of weighted) {
    target -= item.weight
    if (target < 0) return { kind: 'practice', entry: item.entry }
  }
  return { kind: 'practice', entry: weighted.at(-1)!.entry }
}

function clampRandom(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.min(value, 0.999999999999)
}
