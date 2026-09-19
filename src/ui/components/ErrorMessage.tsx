export type ErrorMessageProps = {
  message: string
  onRetry?: () => void
  onBack?: () => void
}

/** Presenta únicamente mensajes seguros y acciones explícitas de recuperación. */
export function ErrorMessage({ message, onRetry, onBack }: ErrorMessageProps) {
  const safeMessage = typeof message === 'string' ? message : 'Ocurrió un error.'
  const retryLabel = safeMessage === 'No se pudo recuperar la sesión.'
    ? 'Volver a intentar'
    : 'Reintentar'

  return (
    <div role="alert">
      <p>{safeMessage}</p>
      {onRetry === undefined ? null : <button type="button" onClick={onRetry}>{retryLabel}</button>}
      {onBack === undefined ? null : <button type="button" onClick={onBack}>Volver al inicio</button>}
    </div>
  )
}
