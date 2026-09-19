export type PendingReviewsIndicatorProps = {
  count: number
}

/** Presenta el contador recibido; su valor lo carga el flujo de progreso. */
export function PendingReviewsIndicator({ count }: PendingReviewsIndicatorProps) {
  return <p role="status">Repasos pendientes: {count}</p>
}
