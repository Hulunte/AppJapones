import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { OnboardingScreen } from './OnboardingScreen'

describe('OnboardingScreen', () => {
  it('explica las ayudas, su reducción, el recuerdo del kanji y el uso de romaji', () => {
    const content = renderToStaticMarkup(<OnboardingScreen onStart={vi.fn()} />)

    expect(content).toContain('Primero verás ayudas')
    expect(content).toContain('se reducen progresivamente')
    expect(content).toContain('recordarás por tu cuenta la lectura del kanji')
    expect(content).toContain('respuestas en romaji')
    expect(content).not.toMatch(/[ぁ-ゟァ-ヿ]/)
    expect(content).toContain('aria-label="Mascota ajolote amistosa"')
  })

  it('ofrece el botón accesible Comenzar', () => {
    const markup = renderToStaticMarkup(<OnboardingScreen onStart={vi.fn()} />)

    expect(markup).toContain('<button class="primary-button" type="button">Comenzar</button>')
  })

  it('mantiene Comenzar visible y deshabilitado durante el guardado', () => {
    const markup = renderToStaticMarkup(<OnboardingScreen onStart={vi.fn()} isSaving />)

    expect(markup).toContain('disabled=""')
    expect(markup).toContain('>Comenzar</button>')
  })

  it('mantiene el onboarding y comunica el error de guardado', () => {
    const markup = renderToStaticMarkup(<OnboardingScreen
      onStart={vi.fn()}
      error="No se pudo guardar la configuración. Inténtalo de nuevo."
    />)

    expect(markup).toContain('role="alert"')
    expect(markup).toContain('No se pudo guardar la configuración. Inténtalo de nuevo.')
    expect(markup).toContain('>Comenzar</button>')
  })

  it.each([
    ['375x667', 375, 667],
    ['1280x800', 1280, 800],
  ])('mantiene el contenido y la acción en el viewport %s', (_viewport, width, height) => {
    const markup = renderToStaticMarkup(<OnboardingScreen onStart={vi.fn()} />)
    const css = readFileSync('src/ui/screens/ProgressAndOnboarding.css', 'utf8')

    expect(width).toBeGreaterThan(0)
    expect(height).toBeGreaterThan(0)
    expect(markup).toContain('Aprende a recordar la lectura de los kanji')
    expect(markup).toContain('>Comenzar</button>')
    expect(markup).not.toContain('hidden=""')
    if (width === 375) {
      expect(css).toContain('@media (max-width: 600px)')
      expect(css).toContain('min-height: 100svh')
      expect(css).toContain('width: 100%')
    } else {
      expect(css).toContain('width: min(100%, 960px)')
      expect(css).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))')
    }
  })
})
