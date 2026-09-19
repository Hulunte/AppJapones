import type { Kanji } from '../../domain/kanji/Kanji'
import '../accessibility/accessibility.css'

export type FirstExposureScreenProps = {
  kanji: Kanji
  onContinue: () => void
}

/** Muestra las ayudas de un kanji nuevo antes del ejercicio de recuperación. */
export function FirstExposureScreen({ kanji, onContinue }: FirstExposureScreenProps) {
  return (
    <main>
      <h1>{kanji.character}</h1>
      <p>{kanji.targetReading.kana}</p>
      <p>{kanji.targetReading.romaji}</p>
      <p>{kanji.meaningEs.text}</p>
      <button type="button" onClick={() => onContinue()}>Continuar</button>
    </main>
  )
}
