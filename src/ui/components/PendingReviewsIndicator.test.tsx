import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PendingReviewsIndicator } from './PendingReviewsIndicator'

describe('PendingReviewsIndicator', () => {
  it.each([0, 1, 12])('muestra el contador recibido (%i) sin calcularlo', (count) => {
    const markup = renderToStaticMarkup(<PendingReviewsIndicator count={count} />)

    expect(markup).toBe(
      `<p role="status">Repasos pendientes: ${count}</p>`
    )
  })
})
