import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PendingReviewsIndicator } from './PendingReviewsIndicator'

describe('PendingReviewsIndicator', () => {
  it.each([0, 1, 12])('muestra el contador recibido (%i) sin calcularlo', (count) => {
    const markup = renderToStaticMarkup(<PendingReviewsIndicator count={count} />)

    expect(markup).toContain(`aria-label="Repasos pendientes: ${count}"`)
    expect(markup).toContain(`data-review-count="${count}"`)
    expect(markup).toContain('>Repasos pendientes:</h2>')
    expect(markup).toContain(`>${count}</p>`)
    expect(markup).toContain(count > 0 ? 'progress-card--warning' : 'progress-card--neutral')
  })
})
