import * as React from 'react'
import type { KanaEntry, KanaScript } from '../../data/kana/KanaCatalog'
import { matchesKanaRomaji } from '../../data/kana/KanaCatalog'
import type { KanaProgressRepository } from '../../data/repositories/KanaProgressRepository'
import { createKanaProgress, KANA_MASTERY_STREAK, recordKanaAnswer, type KanaProgress } from '../../domain/kana/KanaProgress'
import { KANA_UNLOCK_BATCH_SIZE, selectNextKanaStep, type KanaLearningStep } from '../../learning/KanaLearningEngine'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import { RomajiInput } from '../components/RomajiInput'
import '../screens/StudyScreens.css'
import '../screens/KanaScreens.css'

export type KanaStudyFlowProps = {
  script: KanaScript
  entries: readonly KanaEntry[]
  repository: KanaProgressRepository
  onBack: () => void
  onOpenReference: () => void
  random?: () => number
}

type AnswerResult = Readonly<{ answer: string; isCorrect: boolean; progress: KanaProgress }>

/** Aprendizaje progresivo y persistente de un silabario japonés. */
export function KanaStudyFlow({ script, entries, repository, onBack, onOpenReference, random = Math.random }: KanaStudyFlowProps) {
  const [progress, setProgress] = React.useState<readonly KanaProgress[]>([])
  const [step, setStep] = React.useState<KanaLearningStep | undefined>()
  const [answer, setAnswer] = React.useState('')
  const [result, setResult] = React.useState<AnswerResult | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const label = script === 'hiragana' ? 'Hiragana' : 'Katakana'

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const stored = await repository.getAll(script)
      setProgress(stored)
      setStep(selectNextKanaStep(entries, stored, null, random))
    } catch {
      setError('No se pudo recuperar el progreso de este silabario.')
    } finally {
      setLoading(false)
    }
  }, [entries, random, repository, script])

  React.useEffect(() => { void load() }, [load])

  const chooseNext = (updated: readonly KanaProgress[], previousId: string) => {
    setStep(selectNextKanaStep(entries, updated, previousId, random))
    setAnswer('')
    setResult(null)
  }

  const startExposure = async () => {
    if (step?.kind !== 'exposure' || saving) return
    setSaving(true)
    setError(null)
    const created = createKanaProgress(step.entry.id, script)
    try {
      await repository.save(created)
      const updated = [...progress, created]
      setProgress(updated)
      setStep(selectNextKanaStep(entries, updated, null, random))
    } catch {
      setError('No se pudo guardar el nuevo carácter. Inténtalo otra vez.')
    } finally {
      setSaving(false)
    }
  }

  const submit = async () => {
    if (step?.kind !== 'practice' || answer.trim().length === 0 || result !== null || saving) return
    const current = progress.find((item) => item.kanaId === step.entry.id)
    if (current === undefined) return
    const isCorrect = matchesKanaRomaji(step.entry, answer)
    const updatedItem = recordKanaAnswer(current, isCorrect, Date.now())
    setSaving(true)
    setError(null)
    try {
      await repository.save(updatedItem)
      const updated = progress.map((item) => item.kanaId === updatedItem.kanaId ? updatedItem : item)
      setProgress(updated)
      setResult({ answer, isCorrect, progress: updatedItem })
    } catch {
      setError('No se pudo guardar la respuesta. Inténtalo otra vez.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <AppShell title={`Practicar ${label}`} navigationItems={[]} hideNavigation><p role="status">Cargando progreso.</p></AppShell>

  if (entries.length === 0 || step === undefined) {
    return (
      <AppShell title={`Practicar ${label}`} navigationItems={[]} hideNavigation>
        <p role="status">{error ?? 'No hay caracteres disponibles.'}</p>
        {error !== null ? <PrimaryButton onClick={() => { void load() }}>Reintentar</PrimaryButton> : null}
        <PrimaryButton onClick={onBack}>Volver al inicio</PrimaryButton>
      </AppShell>
    )
  }

  const introducedCount = progress.length
  const learnedCount = progress.filter((item) => item.state === 'learned').length
  const entry = step.entry

  return (
    <AppShell title={`Practicar ${label}`} navigationItems={[]} hideNavigation>
      <div className="study-screen kana-study">
        <section className="study-screen__content" aria-label={step.kind === 'exposure' ? `Nuevo ${label.toLowerCase()}` : `Ejercicio de ${label.toLowerCase()}`}>
          <div className="study-screen__mascot"><AxolotlMascot size="sm" mood={result?.isCorrect ? 'celebrating' : 'encouraging'} /></div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">{step.kind === 'exposure' ? 'Nuevo carácter' : `¿Cómo se lee este ${label.toLowerCase()}?`}</p>
            <p className="study-screen__kanji kana-study__character" lang="ja">{entry.character}</p>
            {step.kind === 'exposure' ? <p className="kana-study__reading"><strong>{entry.romaji}</strong></p> : null}
            <p className="kana-study__progress">{learnedCount} aprendidos · {introducedCount} presentados de {entries.length}</p>
          </div>
        </section>

        {error !== null ? <p className="study-screen__error" role="alert">{error}</p> : null}

        {step.kind === 'exposure' ? (
          <>
            <section className="study-screen__help" aria-label="Presentación del carácter">
              <div className="study-screen__feedback"><AnswerFeedback status="question" /></div>
              <dl className="study-screen__details"><dt>Romaji</dt><dd>{entry.romaji}</dd><dt>Grupo</dt><dd>{groupLabel(entry.group)}</dd></dl>
              <p>Obsérvalo y memoriza su lectura antes de comenzar la práctica.</p>
            </section>
            <NavigationActions
              primaryLabel={(progress.length + 1) % KANA_UNLOCK_BATCH_SIZE === 0 || progress.length + 1 === entries.length
                ? 'Comenzar práctica'
                : 'Ver siguiente carácter'}
              primaryAction={() => { void startExposure() }}
              disabled={saving}
              onOpenReference={onOpenReference}
              onBack={onBack}
            />
          </>
        ) : result === null ? (
          <>
            <section className="study-screen__help" aria-label="Instrucciones del ejercicio">
              <div className="study-screen__feedback"><AnswerFeedback status="question" /></div>
              <p className="study-screen__meaning">Escribe su lectura en romaji.</p>
            </section>
            <div className="study-screen__action">
              <RomajiInput value={answer} onChange={setAnswer} onSubmit={() => { void submit() }} autoFocus />
              <PrimaryButton onClick={() => { void submit() }} disabled={answer.trim().length === 0 || saving}>Responder</PrimaryButton>
              <PrimaryButton className="study-home-button" onClick={onOpenReference}>Consultar tablas</PrimaryButton>
              <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
            </div>
          </>
        ) : (
          <>
            <section className="study-screen__help" aria-label="Resultado del ejercicio">
              <div className="study-screen__feedback"><AnswerFeedback status={result.isCorrect ? 'correct' : 'incorrect'} /></div>
              {!result.isCorrect ? <p className="study-screen__answer">Tu respuesta: <strong>{result.answer}</strong></p> : null}
              <dl className="study-screen__details"><dt>Carácter</dt><dd lang="ja">{entry.character}</dd><dt>Romaji</dt><dd>{entry.romaji}</dd><dt>Grupo</dt><dd>{groupLabel(entry.group)}</dd></dl>
              <p role="status">{result.progress.state === 'learned'
                ? progress.every((item) => item.state === 'learned')
                  ? 'Bloque aprendido. A continuación se presentarán caracteres nuevos.'
                  : 'Carácter aprendido. Sigue repasando los demás signos del bloque.'
                : `${result.progress.correctStreak} de ${KANA_MASTERY_STREAK} aciertos consecutivos para aprenderlo.`}</p>
            </section>
            <NavigationActions primaryLabel={result.isCorrect ? 'Continuar' : 'Seguir practicando'} primaryAction={() => chooseNext(progress, entry.id)} onOpenReference={onOpenReference} onBack={onBack} />
          </>
        )}
      </div>
    </AppShell>
  )
}

function NavigationActions({ primaryLabel, primaryAction, disabled = false, onOpenReference, onBack }: {
  primaryLabel: string; primaryAction: () => void; disabled?: boolean; onOpenReference: () => void; onBack: () => void
}) {
  return <div className="study-screen__action">
    <PrimaryButton onClick={primaryAction} disabled={disabled} autoFocus>{primaryLabel}</PrimaryButton>
    <PrimaryButton className="study-home-button" onClick={onOpenReference}>Consultar tablas</PrimaryButton>
    <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
  </div>
}

function groupLabel(group: KanaEntry['group']): string {
  if (group === 'basic') return 'Básico'
  if (group === 'voiced') return 'Sonoro'
  return 'Combinación'
}
