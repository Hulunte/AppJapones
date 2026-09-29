import * as React from 'react'
import {
  allKanji,
  createProgressiveKanjiCatalog,
  getUnlockedKanji,
  INITIAL_UNLOCKED_COUNT,
} from '../data/kanji/KanjiCatalog'
import { IndexedDbProgressRepository } from '../data/repositories/IndexedDbProgressRepository'
import { IndexedDbStudyRepository } from '../data/repositories/IndexedDbStudyRepository'
import { IndexedDbGameRepository } from '../data/repositories/IndexedDbGameRepository'
import { IndexedDbKanaProgressRepository } from '../data/repositories/IndexedDbKanaProgressRepository'
import { compoundWords } from '../data/compounds/CompoundCatalog'
import { getKana, type KanaScript } from '../data/kana/KanaCatalog'
import type { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { DefaultStudySession } from '../learning/DefaultStudySession'
import { createReviewEngine } from '../learning/ReviewEngine'
import type { StudySession } from '../learning/StudySession'
import { ErrorMessage } from './components/ErrorMessage'
import { StudyFlow } from './flows/StudyFlow'
import { CompoundStudyFlow } from './flows/CompoundStudyFlow'
import { KanjiGameFlow } from './flows/KanjiGameFlow'
import { KanaStudyFlow } from './flows/KanaStudyFlow'
import { HomeScreen } from './screens/HomeScreen'
import { CompoundKanjiScreen } from './screens/CompoundKanjiScreen'
import { ReviewedKanjiScreen } from './screens/ReviewedKanjiScreen'
import { SourcesScreen } from './screens/SourcesScreen'
import { KanaReferenceScreen } from './screens/KanaReferenceScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { useSettings } from './settings/SettingsContext'
import { localizeKanjiCatalog } from '../data/kanji/localizeKanjiCatalog'

const catalogItems = allKanji

type AppState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'home'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'reviewed'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'compounds'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'compound-study'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'game'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'kana-study'; script: KanaScript; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'kana-reference'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'sources'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'settings'; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }
  | { kind: 'study'; session: StudySession; progressRepository: IndexedDbProgressRepository; studyRepository: IndexedDbStudyRepository }

export type StudyAvailability = {
  hasExercise: boolean
  nextReviewAt: number | null
}

export function getStudyAvailability(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[],
  now: number,
): StudyAvailability {
  const hasExercise = createReviewEngine().selectNext(kanji, progress, [], [], now) !== undefined
  const nextReviewAt = hasExercise
    ? null
    : progress
      .map((item) => item.nextReviewAt)
      .filter((timestamp): timestamp is number => timestamp !== null && timestamp > now)
      .sort((left, right) => left - right)[0] ?? null

  return { hasExercise, nextReviewAt }
}

/** Compone los flujos del MVP con sus repositorios persistentes reales. */
export default function App() {
  const { settings, isSaving, error: settingsError, updateSettings } = useSettings()
  const localizedCatalog = React.useMemo(
    () => localizeKanjiCatalog(catalogItems, settings.language),
    [settings.language],
  )
  const [state, setState] = React.useState<AppState>({ kind: 'loading' })
  const [retryKey, setRetryKey] = React.useState(0)
  const gameRepository = React.useMemo(() => new IndexedDbGameRepository(), [])
  const kanaProgressRepository = React.useMemo(() => new IndexedDbKanaProgressRepository(), [])

  React.useEffect(() => {
    let isCurrent = true
    const progressRepository = new IndexedDbProgressRepository()

    void Promise.all([
      progressRepository.getAll(),
      createStudyRepository(),
    ]).then(
      ([_progress, studyRepository]) => {
        if (!isCurrent) return

        setState({ kind: 'home', progressRepository, studyRepository })
      },
      () => { if (isCurrent) setState({ kind: 'error' }) },
    )

    return () => { isCurrent = false }
  }, [retryKey])

  if (state.kind === 'loading') return <p role="status">Cargando sesión.</p>

  if (state.kind === 'error') {
    return <ErrorMessage message="No se pudo recuperar la sesión." onRetry={() => {
      setState({ kind: 'loading' })
      setRetryKey((key) => key + 1)
    }} />
  }

  if (state.kind === 'home') {
    return (
      <HomeView
        progressRepository={state.progressRepository}
        onStudy={() => setState({
          kind: 'study',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
          session: createSession(state.progressRepository, state.studyRepository, localizedCatalog),
        })}
        onReviewedKanji={() => setState({
          kind: 'reviewed',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onCompoundKanji={() => setState({
          kind: 'compounds',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onCompoundStudy={() => setState({
          kind: 'compound-study',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onGame={() => setState({
          kind: 'game',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onHiraganaStudy={() => setState({
          kind: 'kana-study',
          script: 'hiragana',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onKatakanaStudy={() => setState({
          kind: 'kana-study',
          script: 'katakana',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onKanaReference={() => setState({
          kind: 'kana-reference',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onSources={() => setState({
          kind: 'sources',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onSettings={() => setState({
          kind: 'settings',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        language={settings.language}
      />
    )
  }

  if (state.kind === 'reviewed') {
    return (
      <ReviewedKanjiView
        kanji={localizedCatalog}
        progressRepository={state.progressRepository}
        onStudy={() => setState({
          kind: 'study',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
          session: createSession(state.progressRepository, state.studyRepository, localizedCatalog),
        })}
        onBack={() => setState({
          kind: 'home',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  if (state.kind === 'compounds') {
    return (
      <CompoundKanjiScreen
        words={compoundWords}
        onStudy={() => setState({
          kind: 'compound-study',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
        onBack={() => setState({
          kind: 'home',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  if (state.kind === 'settings') {
    return (
      <SettingsScreen
        settings={settings}
        isSaving={isSaving}
        error={settingsError}
        onChange={(next) => { void updateSettings(next) }}
        onBack={() => setState({
          kind: 'home',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  if (state.kind === 'compound-study') {
    return (
      <CompoundStudyFlow
        words={compoundWords}
        onPracticed={(compoundId) => gameRepository.markCompoundPracticed(compoundId)}
        onBack={() => setState({
          kind: 'home',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  if (state.kind === 'game') {
    return (
      <KanjiGameFlow
        kanji={localizedCatalog}
        compounds={compoundWords}
        progressRepository={state.progressRepository}
        gameRepository={gameRepository}
        onBack={() => setState({
          kind: 'home',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  if (state.kind === 'sources') {
    return (
      <SourcesScreen onBack={() => setState({
        kind: 'home',
        progressRepository: state.progressRepository,
        studyRepository: state.studyRepository,
      })} />
    )
  }

  if (state.kind === 'kana-study') {
    const toHome = () => setState({
      kind: 'home',
      progressRepository: state.progressRepository,
      studyRepository: state.studyRepository,
    })
    return (
      <KanaStudyFlow
        script={state.script}
        entries={getKana(state.script)}
        repository={kanaProgressRepository}
        onBack={toHome}
        onOpenReference={() => setState({
          kind: 'kana-reference',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  if (state.kind === 'kana-reference') {
    return (
      <KanaReferenceScreen
        onPracticeHiragana={() => setState({
          kind: 'kana-study', script: 'hiragana',
          progressRepository: state.progressRepository, studyRepository: state.studyRepository,
        })}
        onPracticeKatakana={() => setState({
          kind: 'kana-study', script: 'katakana',
          progressRepository: state.progressRepository, studyRepository: state.studyRepository,
        })}
        onBack={() => setState({
          kind: 'home',
          progressRepository: state.progressRepository,
          studyRepository: state.studyRepository,
        })}
      />
    )
  }

  return (
    <StudyFlow
      session={state.session}
      kanji={localizedCatalog}
      repository={state.progressRepository}
      onBack={() => setState({
        kind: 'home',
        progressRepository: state.progressRepository,
        studyRepository: state.studyRepository,
      })}
    />
  )
}

function HomeView({
  progressRepository,
  onStudy,
  onReviewedKanji,
  onCompoundKanji,
  onCompoundStudy,
  onHiraganaStudy,
  onKatakanaStudy,
  onKanaReference,
  onGame,
  onSources,
  onSettings,
  language,
}: {
  progressRepository: IndexedDbProgressRepository
  onStudy: () => void
  onReviewedKanji: () => void
  onCompoundKanji: () => void
  onCompoundStudy: () => void
  onHiraganaStudy: () => void
  onKatakanaStudy: () => void
  onKanaReference: () => void
  onGame: () => void
  onSources: () => void
  onSettings: () => void
  language: 'es' | 'en'
}) {
  const [unlockedCount, setUnlockedCount] = React.useState(INITIAL_UNLOCKED_COUNT)

  React.useEffect(() => {
    let isCurrent = true
    void progressRepository.getAll().then((progress) => {
      if (isCurrent) setUnlockedCount(getUnlockedKanji(allKanji, progress).length)
    })
    return () => { isCurrent = false }
  }, [progressRepository])

  return (
    <HomeScreen
      onStudy={onStudy}
      onReviewedKanji={onReviewedKanji}
      onCompoundKanji={onCompoundKanji}
      onCompoundStudy={onCompoundStudy}
      onHiraganaStudy={onHiraganaStudy}
      onKatakanaStudy={onKatakanaStudy}
      onKanaReference={onKanaReference}
      onGame={onGame}
      onSources={onSources}
      onSettings={onSettings}
      language={language}
      unlockedCount={unlockedCount}
    />
  )
}

function ReviewedKanjiView({
  kanji,
  progressRepository,
  onStudy,
  onBack,
}: {
  kanji: readonly Kanji[]
  progressRepository: IndexedDbProgressRepository
  onStudy: () => void
  onBack: () => void
}) {
  const { settings } = useSettings()
  const [progress, setProgress] = React.useState<readonly KanjiProgress[] | null>(null)
  const [hasError, setHasError] = React.useState(false)
  const [retryKey, setRetryKey] = React.useState(0)

  React.useEffect(() => {
    let isCurrent = true
    void progressRepository.getAll().then(
      (progress) => {
        if (isCurrent) {
          setProgress(progress)
          setHasError(false)
        }
      },
      () => { if (isCurrent) setHasError(true) },
    )
    return () => { isCurrent = false }
  }, [progressRepository, retryKey])

  if (progress === null && !hasError) return <p role="status">Cargando kanji repasados.</p>
  if (hasError) {
    return (
      <main>
        <ErrorMessage message="No se pudieron recuperar los kanji repasados." onRetry={() => setRetryKey((key) => key + 1)} />
        <button type="button" onClick={onBack}>Volver al inicio</button>
      </main>
    )
  }

  return <ReviewedKanjiScreen kanji={kanji} progress={progress ?? []} onStudy={onStudy} onBack={onBack} language={settings.language} />
}

function createSession(
  progressRepository: IndexedDbProgressRepository,
  studyRepository: IndexedDbStudyRepository,
  catalog: readonly Kanji[],
): StudySession {
  return new DefaultStudySession({
    catalog: createProgressiveKanjiCatalog(progressRepository, catalog),
    progressRepository,
    studyRepository,
    reviewEngine: createReviewEngine(),
    answerIdGenerator: createAnswerIdGenerator(),
  })
}

async function createStudyRepository(): Promise<IndexedDbStudyRepository> {
  const repository = new IndexedDbStudyRepository()

  if (import.meta.env.DEV) {
    const { DevStorageErrorAdapter } = await import('../data/repositories/DevStorageErrorAdapter')
    return new DevStorageErrorAdapter(repository)
  }

  return repository
}

function createAnswerIdGenerator() {
  const sessionId = crypto.randomUUID()
  return {
    next: ({ kanjiId, answeredAt, sequence }: { kanjiId: string; answeredAt: number; sequence: number }) =>
      `answer-${sessionId}-${kanjiId}-${answeredAt}-${sequence}`,
  }
}
