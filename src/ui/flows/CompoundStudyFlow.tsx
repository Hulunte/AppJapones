import * as React from 'react'
import type { CompoundWord } from '../../domain/compounds/CompoundWord'
import { matchesRomajiAnswer } from '../../domain/kanji/TargetReading'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import { RomajiInput } from '../components/RomajiInput'
import '../screens/StudyScreens.css'

export type CompoundStudyFlowProps = {
  words: readonly CompoundWord[]
  onBack: () => void
  onPracticed?: (compoundId: string) => Promise<void> | void
}

type AnswerResult = {
  readonly answer: string
  readonly isCorrect: boolean
}

const navigation = [{ label: 'Palabras compuestas', href: '#compuestos', current: true }] as const

/** Práctica continua de la lectura contextual de palabras completas. */
export function CompoundStudyFlow({ words, onBack, onPracticed }: CompoundStudyFlowProps) {
  const [index, setIndex] = React.useState(0)
  const [answer, setAnswer] = React.useState('')
  const [result, setResult] = React.useState<AnswerResult | null>(null)
  const [saveError, setSaveError] = React.useState(false)

  if (words.length === 0) {
    return (
      <AppShell title="Palabras compuestas" navigationItems={navigation}>
        <p role="status">No hay palabras compuestas disponibles.</p>
        <PrimaryButton onClick={onBack}>Volver al inicio</PrimaryButton>
      </AppShell>
    )
  }

  const word = words[index % words.length]
  const submit = () => {
    if (answer.trim().length === 0 || result !== null) return
    setResult({ answer, isCorrect: matchesRomajiAnswer(answer, word.targetReading) })
    setSaveError(false)
    if (onPracticed !== undefined) {
      Promise.resolve(onPracticed(word.id)).catch(() => setSaveError(true))
    }
  }
  const continueStudy = () => {
    setIndex((current) => (current + 1) % words.length)
    setAnswer('')
    setResult(null)
    setSaveError(false)
  }

  return (
    <AppShell title="Estudiar palabras compuestas" navigationItems={navigation}>
      <div className="study-screen">
        <section className="study-screen__content" aria-label="Palabra compuesta del ejercicio">
          <div className="study-screen__mascot">
            <AxolotlMascot size="sm" mood={result?.isCorrect ? 'celebrating' : 'encouraging'} />
          </div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">¿Cómo se lee esta palabra?</p>
            <p className="study-screen__kanji study-screen__compound" lang="ja">{word.writtenForm}</p>
          </div>
        </section>

        {result === null ? (
          <>
            <section className="study-screen__help" aria-label="Instrucciones del ejercicio">
              <div className="study-screen__feedback"><AnswerFeedback status="question" /></div>
              <p className="study-screen__meaning">Escribe la lectura de la palabra completa, no la de cada kanji por separado.</p>
            </section>
            <div className="study-screen__action">
              <RomajiInput value={answer} onChange={setAnswer} onSubmit={submit} autoFocus />
              <PrimaryButton onClick={submit} disabled={answer.trim().length === 0}>Responder</PrimaryButton>
              <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
            </div>
          </>
        ) : (
          <>
            <section className="study-screen__help" aria-label="Resultado de la palabra compuesta">
              <div className="study-screen__feedback">
                <AnswerFeedback status={result.isCorrect ? 'correct' : 'incorrect'} />
              </div>
              {!result.isCorrect
                ? <p className="study-screen__answer">Tu respuesta: <strong>{result.answer}</strong></p>
                : null}
              <dl className="study-screen__details">
                <dt>Lectura</dt>
                <dd><span lang="ja">{word.targetReading.kana}</span> · {word.targetReading.romaji}</dd>
                <dt>Significado</dt>
                <dd>{word.meaningEs.displayText}</dd>
                <dt>Componentes</dt>
                <dd lang="ja">{word.componentKanji.join(' + ')}</dd>
              </dl>
            </section>
            <div className="study-screen__action">
              <PrimaryButton onClick={continueStudy} autoFocus>
                {result.isCorrect ? 'Continuar' : 'Seguir practicando'}
              </PrimaryButton>
              <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
              {saveError ? <p role="alert">No se pudo registrar esta palabra para el modo juego.</p> : null}
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
