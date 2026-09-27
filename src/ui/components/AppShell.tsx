import type { ReactNode } from 'react'
import { useId } from 'react'
import './ReusableComponents.css'

export type AppShellNavigationItem = {
  label: string
  href: string
  icon?: ReactNode
  current?: boolean
}

export type AppShellProps = {
  title: string
  children: ReactNode
  navigationItems: readonly AppShellNavigationItem[]
  headerActions?: ReactNode
  hideNavigation?: boolean
}

/** Estructura común de página con regiones y navegación nativas. */
export function AppShell({
  title,
  children,
  navigationItems,
  headerActions,
  hideNavigation = false,
}: AppShellProps) {
  const mainId = useId()

  return (
    <div className="app-shell">
      <a className="app-shell__skip-link" href={`#${mainId}`}>
        Saltar al contenido principal
      </a>
      <header className="app-shell__header">
        <h1 className="app-shell__title">{title}</h1>
        {headerActions === undefined ? null : (
          <div className="app-shell__header-actions">{headerActions}</div>
        )}
      </header>
      <main className="app-shell__main" id={mainId} tabIndex={-1}>
        {children}
      </main>
      {hideNavigation ? null : <nav className="app-shell__navigation" aria-label="Navegación principal">
        <ul className="app-shell__navigation-list">
          {navigationItems.map(({ label, href, icon, current }) => (
            <li key={`${href}-${label}`}>
              <a
                className="app-shell__navigation-link"
                href={href}
                aria-current={current ? 'page' : undefined}
                aria-label={current ? `${label}, página actual` : label}
              >
                {icon === undefined ? null : (
                  <span className="app-shell__navigation-icon" aria-hidden="true">
                    {icon}
                  </span>
                )}
                <span>{label}</span>
                {current ? (
                  <span className="app-shell__current-marker" aria-hidden="true">●</span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      </nav>}
    </div>
  )
}
