import * as React from 'react'
import kanjiRecords from '../data/kanji.initial.json'
import { importKanjiRecords } from '../data/kanji/KanjiDataImporter'
import { IndexedDbProgressRepository } from '../data/repositories/IndexedDbProgressRepository'
import { IndexedDbStudyRepository } from '../data/repositories/IndexedDbStudyRepository'
import type { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { DefaultStudySession } from '../learning/DefaultStudySession'
import { createReviewEngine } from '../learning/ReviewEngine'
import type { StudySession } from '../learning/StudySession'
import { ErrorMessage } from './components/ErrorMessage'
import { FirstExposureFlow } from './flows/FirstExposureFlow'
import { StudyFlow } from './flows/StudyFlow'

const catalogItems = importKanjiRecords(kanjiRecords)
const catalog = Object.freeze({
  async list(): Promise<readonly Kanji[]> {
    return catalogItems
  },
  async getById(kanjiId: string): Promise<Kanji | undefined> {
    return catalogItems.find((item) => item.id === kanjiId)
  },
})

type AppState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'first-exposure'; kanji: Kanji }
  | { kind: 'study'; session: StudySession; progressRepository: IndexedDbProgressRepository }

/** Compone los flujos del MVP con sus repositorios persistentes reales. */
export default function App() {
  const [state, setState] = React.useState<AppState>({ kind: 'loading' })
  const [retryKey, setRetryKey] = React.useState(0)

  React.useEffect(() => {
    let isCurrent = true
    const progressRepository = new IndexedDbProgressRepository()

    void Promise.all([
      progressRepository.getAll(),
      createStudyRepository(),
    ]).then(
      ([progress, studyRepository]) => {
        if (!isCurrent) return

        const hasActiveExercise = progress.some((item) =>
          (item.state === 'kana' || item.state === 'no-kana') && item.nextReviewAt === null,
        )
        const firstNewKanji = hasActiveExercise ? undefined : findFirstNewKanji(progress)
        if (firstNewKanji !== undefined) {
          setState({ kind: 'first-exposure', kanji: firstNewKanji })
          return
        }

        setState({
          kind: 'study',
          progressRepository,
          session: new DefaultStudySession({
            catalog,
            progressRepository,
            studyRepository,
            reviewEngine: createReviewEngine(),
            answerIdGenerator: createAnswerIdGenerator(),
          }),
        })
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

  if (state.kind === 'first-exposure') {
    const progressRepository = new IndexedDbProgressRepository()
    return (
      <FirstExposureFlow
        kanji={state.kanji}
        repository={progressRepository}
        onStartKanaExercise={() => {
          void createStudyRepository().then((studyRepository) => {
            setState({
              kind: 'study',
              progressRepository,
              session: new DefaultStudySession({
                catalog,
                progressRepository,
                studyRepository,
                reviewEngine: createReviewEngine(),
                answerIdGenerator: createAnswerIdGenerator(),
              }),
            })
          })
        }}
      />
    )
  }

  return <StudyFlow session={state.session} kanji={catalogItems} repository={state.progressRepository} />
}

function findFirstNewKanji(progress: readonly KanjiProgress[]): Kanji | undefined {
  const progressById = new Map(progress.map((item) => [item.kanjiId, item]))
  return catalogItems.find((item) => {
    const itemProgress = progressById.get(item.id)
    return itemProgress === undefined || itemProgress.state === 'new'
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
