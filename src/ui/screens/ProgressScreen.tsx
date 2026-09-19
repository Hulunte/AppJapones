import type { ProgressSummary } from '../../learning/getProgressSummary'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PendingReviewsIndicator } from '../components/PendingReviewsIndicator'
import { ProgressCard } from '../components/ProgressCard'
import './ProgressAndOnboarding.css'

export type ProgressScreenProps = {
  summary: ProgressSummary
}

/** Vista pura del resumen; no accede a IndexedDB ni conserva contadores propios. */
export function ProgressScreen({ summary }: ProgressScreenProps) {
  const isEmpty = summary.masteredCount === 0
    && summary.learningCount === 0
    && summary.pendingReviewsCount === 0
    && summary.totalErrors === 0

  return (
    <main className="progress-screen">
      <header className="progress-screen__intro">
        <div>
          <h1>Progreso de estudio</h1>
          <p>Consulta lo que has aprendido y los repasos que tienes disponibles.</p>
        </div>
        <div className="progress-screen__mascot" aria-hidden="true">
          <AxolotlMascot size="md" mood={isEmpty ? 'friendly' : 'encouraging'} decorative />
        </div>
      </header>

      {isEmpty ? (
        <p className="progress-screen__empty" role="status">
          Tu progreso aparecerá aquí cuando comiences a estudiar.
        </p>
      ) : null}

      <section className="progress-screen__grid" aria-label="Resumen de progreso">
        <div role="status" aria-label={`Kanji dominados: ${summary.masteredCount}`}>
          <ProgressCard
            title="Kanji dominados:"
            value={summary.masteredCount}
            description="Lecturas que ya recuerdas sin ayuda."
            status="success"
          />
        </div>
        <div role="status" aria-label={`Kanji en aprendizaje: ${summary.learningCount}`}>
          <ProgressCard
            title="Kanji en aprendizaje:"
            value={summary.learningCount}
            description="Kanji que estás practicando actualmente."
            status="neutral"
          />
        </div>
        <PendingReviewsIndicator count={summary.pendingReviewsCount} />
        <div role="status" aria-label={`Errores totales: ${summary.totalErrors}`}>
          <ProgressCard
            title="Errores totales:"
            value={summary.totalErrors}
            description="Respuestas incorrectas registradas durante tu práctica."
            status={summary.totalErrors > 0 ? 'error' : 'neutral'}
          />
        </div>
      </section>
    </main>
  )
}
