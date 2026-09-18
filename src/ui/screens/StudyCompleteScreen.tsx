export type StudyCompleteScreenProps = {
  onBackToSummary: () => void
}

/** Informa que la sesión no tiene más ejercicios por presentar. */
export function StudyCompleteScreen({ onBackToSummary }: StudyCompleteScreenProps) {
  return (
    <main>
      <p>No hay más ejercicios pendientes.</p>
      <button type="button" onClick={onBackToSummary}>Volver al resumen</button>
    </main>
  )
}
