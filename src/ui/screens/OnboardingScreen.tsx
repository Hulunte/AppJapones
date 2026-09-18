export type OnboardingScreenProps = {
  onStart: () => void
  isSaving?: boolean
  error?: string | null
}

/** Explica el método antes de que la persona inicie su primera sesión. */
export function OnboardingScreen({ onStart, isSaving = false, error = null }: OnboardingScreenProps) {
  return (
    <main>
      <h1>Aprende a recordar la lectura de los kanji</h1>
      <p>Primero verás ayudas para relacionar cada kanji con su lectura.</p>
      <p>Con la práctica, esas ayudas se reducen progresivamente.</p>
      <p>Al final recordarás por tu cuenta la lectura del kanji.</p>
      <p>Escribe siempre tus respuestas en romaji.</p>
      <button type="button" onClick={onStart} disabled={isSaving}>Comenzar</button>
      {error === null ? null : <p role="alert">{error}</p>}
    </main>
  )
}
