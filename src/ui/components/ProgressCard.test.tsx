import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProgressCard, type ProgressCardStatus } from './ProgressCard'

const expectedStatus: Record<ProgressCardStatus, { icon: string; label: string }> = {
  neutral: { icon: '●', label: 'Información' },
  success: { icon: '✓', label: 'Completado' },
  warning: { icon: '!', label: 'Atención' },
  error: { icon: '×', label: 'Requiere atención' },
}

describe('ProgressCard', () => {
  it('muestra título, valor y descripción con relaciones accesibles', () => {
    const markup = renderToStaticMarkup(
      <ProgressCard
        title="Kanji dominados"
        value={8}
        description="De un total de diez"
        status="success"
      />,
    )

    expect(markup).toContain('Kanji dominados')
    expect(markup).toContain('>8</p>')
    expect(markup).toContain('De un total de diez')
    expect(markup).toMatch(/aria-labelledby="[^"]+"/)
    expect(markup).toMatch(/aria-describedby="[^"]+"/)
  })

  it.each(Object.entries(expectedStatus) as Array<[ProgressCardStatus, { icon: string; label: string }]>) (
    'comunica el estado %s mediante texto e icono además del color',
    (status, { icon, label }) => {
      const markup = renderToStaticMarkup(
        <ProgressCard title="Progreso" value="3/10" description="Estado actual" status={status} />,
      )

      expect(markup).toContain(`data-status="${status}"`)
      expect(markup).toContain(`progress-card--${status}`)
      expect(markup).toContain(icon)
      expect(markup).toContain(label)
    },
  )
})
