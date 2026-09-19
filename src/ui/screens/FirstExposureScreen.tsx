import type { Kanji } from '../../domain/kanji/Kanji'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import './StudyScreens.css'

export type FirstExposureScreenProps = {
  kanji: Kanji
  onContinue: () => void
}

const studyNavigation = [
  { label: 'Estudio', href: '#estudio', current: true },
] as const

/** Muestra las ayudas de un kanji nuevo antes del ejercicio de recuperación. */
export function FirstExposureScreen({ kanji, onContinue }: FirstExposureScreenProps) {
  return (
    <AppShell title="Conoce este kanji" navigationItems={studyNavigation}>
      <div className="study-screen">
        <section className="study-screen__content" aria-label="Kanji nuevo">
          <div className="study-screen__mascot">
            <AxolotlMascot size="sm" mood="friendly" />
          </div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">Kanji nuevo</p>
            <p className="study-screen__kanji" lang="ja">{kanji.character}</p>
          </div>
        </section>

        <section className="study-screen__help" aria-labelledby="first-exposure-help">
          <h2 className="study-screen__help-title" id="first-exposure-help">Pistas para recordarlo</h2>
          <dl className="study-screen__details">
            <dt>Lectura kana</dt>
            <dd lang="ja">{kanji.targetReading.kana}</dd>
            <dt>Lectura romaji</dt>
            <dd>{kanji.targetReading.romaji}</dd>
            <dt>Significado</dt>
            <dd>{kanji.meaningEs.text}</dd>
          </dl>
        </section>

        <div className="study-screen__action">
          <PrimaryButton onClick={onContinue}>Continuar</PrimaryButton>
        </div>
      </div>
    </AppShell>
  )
}
