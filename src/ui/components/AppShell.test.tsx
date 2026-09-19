import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppShell } from './AppShell'

const navigationItems = [
  { label: 'Inicio', href: '#inicio', icon: '⌂', current: true },
  { label: 'Progreso', href: '#progreso', icon: '▥' },
] as const

describe('AppShell', () => {
  it('renderiza encabezado, contenido principal y navegación inferior', () => {
    const markup = renderToStaticMarkup(
      <AppShell title="Aprende japonés" navigationItems={navigationItems}>
        <p>Contenido de estudio</p>
      </AppShell>,
    )

    expect(markup).toContain('<header')
    expect(markup).toContain('<h1 class="app-shell__title">Aprende japonés</h1>')
    expect(markup).toContain('<main')
    expect(markup).toContain('Contenido de estudio')
    expect(markup).toContain('<nav class="app-shell__navigation" aria-label="Navegación principal">')
  })

  it('ofrece controles nativos con nombres accesibles y estado actual textual', () => {
    const markup = renderToStaticMarkup(
      <AppShell title="Inicio" navigationItems={navigationItems}>
        <p>Contenido</p>
      </AppShell>,
    )

    expect(markup).toContain('Saltar al contenido principal')
    expect(markup).toContain('aria-label="Inicio, página actual"')
    expect(markup).toContain('aria-current="page"')
    expect(markup).toContain('aria-label="Progreso"')
    expect(markup).toContain('href="#inicio"')
    expect(markup).toContain('href="#progreso"')
  })

  it('renderiza las acciones opcionales del encabezado', () => {
    const markup = renderToStaticMarkup(
      <AppShell
        title="Inicio"
        navigationItems={navigationItems}
        headerActions={<button type="button">Abrir ajustes</button>}
      >
        <p>Contenido</p>
      </AppShell>,
    )

    expect(markup).toContain('<button type="button">Abrir ajustes</button>')
  })
})
