import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import './ProgressAndOnboarding.css'

export type OnboardingScreenProps = {
  onStart: () => void
  isSaving?: boolean
  error?: string | null
}

/** Explica el método antes de que la persona inicie su primera sesión. */
export function OnboardingScreen({ onStart, isSaving = false, error = null }: OnboardingScreenProps) {
  return (
    <main className="onboarding-screen">
      <section className="onboarding-screen__hero" aria-labelledby="onboarding-title">
        <div className="onboarding-screen__copy">
          <p className="onboarding-screen__eyebrow">Tu ruta de aprendizaje</p>
          <h1 id="onboarding-title">Aprende a recordar la lectura de los kanji</h1>
          <p>Primero verás ayudas para relacionar cada kanji con su lectura.</p>
        </div>
        <div className="onboarding-screen__mascot">
          <AxolotlMascot size="lg" mood="friendly" />
        </div>
      </section>

      <section className="onboarding-screen__method" aria-labelledby="onboarding-method-title">
        <h2 id="onboarding-method-title">Así funciona</h2>
        <div className="onboarding-screen__steps">
          <p><span aria-hidden="true">1</span>Con la práctica, esas ayudas se reducen progresivamente.</p>
          <p><span aria-hidden="true">2</span>Al final recordarás por tu cuenta la lectura del kanji.</p>
          <p><span aria-hidden="true">3</span>Escribe siempre tus respuestas en romaji.</p>
        </div>
      </section>

      <div className="onboarding-screen__action">
        <PrimaryButton onClick={onStart} disabled={isSaving}>Comenzar</PrimaryButton>
        {error === null ? null : <p className="onboarding-screen__error" role="alert">{error}</p>}
      </div>
    </main>
  )
}
