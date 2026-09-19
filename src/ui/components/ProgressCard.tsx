import { useId } from 'react'
import './ReusableComponents.css'

export type ProgressCardStatus = 'neutral' | 'success' | 'warning' | 'error'

export type ProgressCardProps = {
  title: string
  value: string | number
  description: string
  status: ProgressCardStatus
}

const statusPresentation: Record<ProgressCardStatus, { icon: string; label: string }> = {
  neutral: { icon: '●', label: 'Información' },
  success: { icon: '✓', label: 'Completado' },
  warning: { icon: '!', label: 'Atención' },
  error: { icon: '×', label: 'Requiere atención' },
}

/** Resume una métrica y expresa su estado con texto, icono y color. */
export function ProgressCard({ title, value, description, status }: ProgressCardProps) {
  const titleId = useId()
  const descriptionId = useId()
  const presentation = statusPresentation[status]

  return (
    <article
      className={`progress-card progress-card--${status}`}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      data-status={status}
    >
      <div className="progress-card__heading">
        <h2 className="progress-card__title" id={titleId}>{title}</h2>
        <p className="progress-card__status">
          <span aria-hidden="true">{presentation.icon}</span>{' '}
          {presentation.label}
        </p>
      </div>
      <p className="progress-card__value">{value}</p>
      <p className="progress-card__description" id={descriptionId}>{description}</p>
    </article>
  )
}
