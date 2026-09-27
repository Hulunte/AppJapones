import * as React from 'react'
import type { CompoundWord } from '../../domain/compounds/CompoundWord'
import type { Kanji } from '../../domain/kanji/Kanji'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { emptyGameStats, type GameRepository, type GameStats } from '../../data/repositories/GameRepository'
import { buildGameContentPool, type KanjiGameState } from '../../game/KanjiGameEngine'
import { ErrorMessage } from '../components/ErrorMessage'
import { KanjiGameScreen } from '../screens/KanjiGameScreen'

export type KanjiGameFlowProps = {
  kanji: readonly Kanji[]
  compounds: readonly CompoundWord[]
  progressRepository: ProgressRepository
  gameRepository: GameRepository
  onBack: () => void
}

/** Carga el contenido desbloqueado y persiste solo estadísticas del modo juego. */
export function KanjiGameFlow({
  kanji,
  compounds,
  progressRepository,
  gameRepository,
  onBack,
}: KanjiGameFlowProps) {
  const [data, setData] = React.useState<{
    progress: Awaited<ReturnType<ProgressRepository['getAll']>>
    practicedCompoundIds: readonly string[]
    stats: GameStats
  } | null>(null)
  const [loadError, setLoadError] = React.useState(false)
  const [retryKey, setRetryKey] = React.useState(0)

  React.useEffect(() => {
    let current = true
    void Promise.all([
      progressRepository.getAll(),
      gameRepository.getPracticedCompoundIds(),
      gameRepository.getStats(),
    ]).then(
      ([progress, practicedCompoundIds, stats]) => {
        if (current) {
          setData({ progress, practicedCompoundIds, stats })
          setLoadError(false)
        }
      },
      () => { if (current) setLoadError(true) },
    )
    return () => { current = false }
  }, [gameRepository, progressRepository, retryKey])

  if (loadError) {
    return <ErrorMessage message="No se pudo preparar el modo juego." onRetry={() => setRetryKey((key) => key + 1)} onBack={onBack} />
  }
  if (data === null) return <p role="status">Preparando modo juego.</p>

  const pool = buildGameContentPool(kanji, data.progress, compounds, data.practicedCompoundIds)
  const saveResult = async (game: KanjiGameState) => {
    const stats: GameStats = {
      highScore: Math.max(data.stats.highScore, game.score),
      gamesPlayed: data.stats.gamesPlayed + 1,
      totalHits: data.stats.totalHits + game.hits,
      totalMisses: data.stats.totalMisses + game.misses,
      maxCombo: Math.max(data.stats.maxCombo, game.maxCombo),
    }
    await gameRepository.saveStats(stats)
    setData((current) => current === null ? current : { ...current, stats })
  }

  return (
    <KanjiGameScreen
      pool={pool}
      stats={data.stats ?? emptyGameStats}
      onGameOver={saveResult}
      onBack={onBack}
    />
  )
}
