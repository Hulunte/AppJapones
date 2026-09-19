import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AxolotlMascot } from './AxolotlMascot'

describe('AxolotlMascot', () => {
  it.each(['sm', 'md', 'lg'] as const)('renderiza el tamaño %s', (size) => {
    const markup = renderToStaticMarkup(<AxolotlMascot size={size} />)

    expect(markup).toContain(`axolotl-mascot--${size}`)
    expect(markup).toContain(`data-size="${size}"`)
    expect(markup).toContain('viewBox="0 0 200 180"')
  })

  it.each(['friendly', 'encouraging', 'celebrating', 'calm'] as const)(
    'renderiza el estado %s sin cambiar el lienzo',
    (mood) => {
      const markup = renderToStaticMarkup(<AxolotlMascot mood={mood} />)

      expect(markup).toContain(`axolotl-mascot--${mood}`)
      expect(markup).toContain(`data-mood="${mood}"`)
      expect(markup).toContain('viewBox="0 0 200 180"')
    },
  )

  it('se oculta de la tecnología asistiva cuando es decorativa', () => {
    const markup = renderToStaticMarkup(<AxolotlMascot decorative />)

    expect(markup).toContain('aria-hidden="true"')
    expect(markup).not.toContain('role="img"')
    expect(markup).not.toContain('aria-label=')
  })

  it('proporciona un nombre accesible cuando no es decorativa', () => {
    const markup = renderToStaticMarkup(
      <AxolotlMascot mood="encouraging" decorative={false} />,
    )

    expect(markup).toContain('role="img"')
    expect(markup).toContain('aria-label="Mascota ajolote animándote"')
    expect(markup).not.toContain('aria-hidden="true"')
  })

  it('usa solo formas SVG locales y no solicita recursos externos', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const markup = renderToStaticMarkup(<AxolotlMascot mood="celebrating" />)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(markup).not.toMatch(/<(?:image|use|text)\b/i)
    expect(markup).not.toMatch(/(?:href|src)\s*=/i)

    fetchSpy.mockRestore()
  })
})
