export type GameStats = {
  readonly highScore: number
  readonly gamesPlayed: number
  readonly totalHits: number
  readonly totalMisses: number
  readonly maxCombo: number
}

export const emptyGameStats: GameStats = Object.freeze({
  highScore: 0,
  gamesPlayed: 0,
  totalHits: 0,
  totalMisses: 0,
  maxCombo: 0,
})

export interface GameRepository {
  getStats(): Promise<GameStats>
  saveStats(stats: GameStats): Promise<void>
  getPracticedCompoundIds(): Promise<readonly string[]>
  markCompoundPracticed(compoundId: string): Promise<void>
}
