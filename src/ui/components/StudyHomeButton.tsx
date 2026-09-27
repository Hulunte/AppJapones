import { PrimaryButton } from './PrimaryButton'

export type StudyHomeButtonProps = {
  onClick: () => void
  disabled?: boolean
  error?: string | null
}

/** Salida visible y consistente desde cualquier etapa de una práctica. */
export function StudyHomeButton({
  onClick,
  disabled = false,
  error = null,
}: StudyHomeButtonProps) {
  return (
    <>
      <PrimaryButton className="study-home-button" onClick={onClick} disabled={disabled}>
        Volver al inicio
      </PrimaryButton>
      {error === null ? null : <p role="alert">{error}</p>}
    </>
  )
}
