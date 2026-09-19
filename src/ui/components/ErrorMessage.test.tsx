import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ErrorMessage } from './ErrorMessage'

describe('ErrorMessage', () => {
  it('expone el mensaje como alerta textual y acciones con nombres accesibles', () => {
    const markup = renderToStaticMarkup(
      <ErrorMessage message="No se pudo recuperar la sesión." onRetry={vi.fn()} onBack={vi.fn()} />,
    )

    expect(markup).toContain('role="alert"')
    expect(markup).toContain('No se pudo recuperar la sesión.')
    expect(markup).toContain('>Volver a intentar</button>')
    expect(markup).toContain('>Volver al inicio</button>')
    expect(markup).not.toContain('Error:')
  })

  it('usa Reintentar para los demás fallos recuperables', () => {
    const markup = renderToStaticMarkup(<ErrorMessage message="Fallo controlado." onRetry={vi.fn()} />)

    expect(markup).toContain('>Reintentar</button>')
  })
})
