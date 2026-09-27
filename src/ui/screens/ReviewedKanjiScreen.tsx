import type { Kanji } from '../../domain/kanji/Kanji'
import type { KanjiProgress } from '../../domain/progress/KanjiProgress'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import './MainMenu.css'

export type ReviewedKanjiScreenProps = {
  kanji: readonly Kanji[]
  progress: readonly KanjiProgress[]
  onStudy: () => void
  onBack: () => void
}

const stateLabels: Record<KanjiProgress['state'], string> = {
  new: 'Nuevo',
  kana: 'Con ayuda de kana',
  'no-kana': 'Sin ayuda de kana',
  review: 'En repaso',
}

/** Catálogo personal de kanji que ya recibieron al menos una respuesta. */
export function ReviewedKanjiScreen({ kanji, progress, onStudy, onBack }: ReviewedKanjiScreenProps) {
  const progressById = new Map(progress.map((item) => [item.kanjiId, item]))
  const reviewed = kanji
    .filter((item) => {
      const itemProgress = progressById.get(item.id)
      return itemProgress !== undefined && itemProgress.correctCount + itemProgress.incorrectCount > 0
    })
    .sort((left, right) => left.learningOrder - right.learningOrder)

  return (
    <main className="reviewed-kanji">
      <header className="reviewed-kanji__header">
        <div>
          <p className="main-menu__eyebrow">Tu recorrido</p>
          <h1>Kanji repasados</h1>
          <p>Revisa sus lecturas y todos los significados disponibles en español. La lectura mostrada es una lectura objetivo del kanji individual; las palabras compuestas pueden cambiar.</p>

        </div>
        <AxolotlMascot size="sm" mood="calm" decorative />
      </header>

      <CatalogActions position="superiores" studyLabel="Estudiar kanji" onStudy={onStudy} onBack={onBack} />

      {reviewed.length === 0 ? (
        <section className="reviewed-kanji__empty" role="status">
          <h2>Aún no hay kanji repasados</h2>
          <p>Responde tu primer ejercicio y aparecerá aquí.</p>
        </section>
      ) : (
        <ul className="reviewed-kanji__grid" aria-label={`${reviewed.length} kanji repasados`}>
          {reviewed.map((item) => {
            const itemProgress = progressById.get(item.id)!
            const attempts = itemProgress.correctCount + itemProgress.incorrectCount
            return (
              <li className="reviewed-kanji__card" key={item.id}>
                <span className="reviewed-kanji__character" lang="ja">{item.character}</span>
                <div>
                  <h2>{item.meaningEs.displayText}</h2>
                  <p>
                    <span lang="ja">{item.targetReading.kana}</span>
                    {' · '}{item.targetReading.romaji}
                  </p>
                  <p className="reviewed-kanji__meta">
                    {stateLabels[itemProgress.state]} · {attempts} {attempts === 1 ? 'respuesta' : 'respuestas'}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <CatalogActions position="inferiores" studyLabel="Estudiar kanji" onStudy={onStudy} onBack={onBack} />
    </main>
  )
}

function CatalogActions({ position, studyLabel, onStudy, onBack }: {
  position: 'superiores' | 'inferiores'
  studyLabel: string
  onStudy: () => void
  onBack: () => void
}) {
  return (
    <div className="catalog-actions" aria-label={`Acciones ${position} del catálogo`}>
      <PrimaryButton onClick={onStudy}>{studyLabel}</PrimaryButton>
      <PrimaryButton className="catalog-actions__secondary" onClick={onBack}>Volver al inicio</PrimaryButton>
    </div>
  )
}
