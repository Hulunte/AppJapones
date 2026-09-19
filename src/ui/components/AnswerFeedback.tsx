export type AnswerFeedbackProps = {
  status: 'question' | 'correct' | 'incorrect'
  message?: string
}

const feedbackByStatus = {
  question: {
    text: 'Escribe la lectura en romaji.',
    icon: undefined,
    role: 'status',
    live: 'polite',
    style: { backgroundColor: '#f3f4f6', color: '#1f2937' },
  },
  correct: {
    text: 'Respuesta correcta',
    icon: '✓',
    role: 'status',
    live: 'polite',
    style: { backgroundColor: '#e7f6ec', color: '#174c2a' },
  },
  incorrect: {
    text: 'Respuesta incorrecta',
    icon: '!',
    role: 'alert',
    live: 'assertive',
    style: { backgroundColor: '#fcebea', color: '#6b1d1d' },
  },
} as const

/** Comunica el estado de la respuesta mediante texto, icono y anuncios accesibles. */
export function AnswerFeedback({ status, message }: AnswerFeedbackProps) {
  const feedback = feedbackByStatus[status]

  return (
    <p
      role={feedback.role}
      aria-live={feedback.live}
      style={{
        ...feedback.style,
        padding: '0.75rem 1rem',
        fontWeight: 600,
      }}
    >
      {feedback.icon === undefined ? null : <span aria-hidden="true">{feedback.icon} </span>}
      {feedback.text}
      {message === undefined ? null : <> {message}</>}
    </p>
  )
}
