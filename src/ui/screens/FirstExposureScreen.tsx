import { useEffect } from 'react'
import type { Kanji } from '../../domain/kanji/Kanji'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import { StudyHomeButton } from '../components/StudyHomeButton'
import './StudyScreens.css'

export type FirstExposureScreenProps = {
  kanji: Kanji
  onContinue: () => void
  onBackToHome?: () => void
  isReturningHome?: boolean
  returnHomeError?: string | null
}

const studyNavigation = [
  { label: 'Estudio', href: '#estudio', current: true },
] as const

/** Muestra las ayudas de un kanji nuevo antes del ejercicio de recuperación. */
export function FirstExposureScreen({
  kanji,
  onContinue,
  onBackToHome,
  isReturningHome = false,
  returnHomeError = null,
}: FirstExposureScreenProps) {
  useEffect(() => {
    const continueWithEnter = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const target = event.target
      if (target instanceof Element && target.closest('button, a, input, textarea, select')) return
      event.preventDefault()
      onContinue()
    }
    document.addEventListener('keydown', continueWithEnter)
    return () => document.removeEventListener('keydown', continueWithEnter)
  }, [onContinue])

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
            <dd>{kanji.meaningEs.displayText}</dd>
          </dl>
          <p className="study-screen__context-note">
            Esta es una lectura objetivo del kanji individual. En una palabra puede cambiar: <span lang="ja">名</span>（な / na） forma parte de <span lang="ja">名前</span>（なまえ / namae）.
          </p>
        </section>

        <div className="study-screen__action">
          <PrimaryButton onClick={onContinue} autoFocus>Continuar</PrimaryButton>
          <p className="study-screen__keyboard-hint">Presiona <kbd>Enter</kbd> para continuar rápidamente.</p>
          {onBackToHome === undefined ? null : (
            <StudyHomeButton
              onClick={onBackToHome}
              disabled={isReturningHome}
              error={returnHomeError}
            />
          )}
        </div>
      </div>
    </AppShell>
  )
}
