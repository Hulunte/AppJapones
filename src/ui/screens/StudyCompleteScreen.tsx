export type StudyCompleteScreenProps = {
  onBackToSummary?: () => void
}

/** Informa que la sesión no tiene más ejercicios por presentar. */
export function StudyCompleteScreen({ onBackToSummary }: StudyCompleteScreenProps) {
  return (
    <main>
      <p role="status">No hay más ejercicios pendientes.</p>
      {onBackToSummary === undefined
        ? null
        : <button type="button" onClick={onBackToSummary}>Volver al resumen</button>}
    </main>
  )
}
import '../accessibility/accessibility.css'
