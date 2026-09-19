import { ProgressCard } from './ProgressCard'

export type PendingReviewsIndicatorProps = {
  count: number
}

/** Presenta el contador recibido; su valor lo carga el flujo de progreso. */
export function PendingReviewsIndicator({ count }: PendingReviewsIndicatorProps) {
  return (
    <div role="status" aria-label={`Repasos pendientes: ${count}`} data-review-count={count}>
      <ProgressCard
        title="Repasos pendientes:"
        value={count}
        description="Repasos que ya están listos para practicar."
        status={count > 0 ? 'warning' : 'neutral'}
      />
    </div>
  )
}
