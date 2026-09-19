// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PrimaryButton } from './PrimaryButton'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

async function renderButton(element: React.ReactNode) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(element))
  return container.querySelector('button')!
}

describe('PrimaryButton', () => {
  it('renderiza el estado normal con nombre accesible y tipo seguro', async () => {
    const button = await renderButton(<PrimaryButton>Continuar</PrimaryButton>)

    expect(button.textContent).toBe('Continuar')
    expect(button.type).toBe('button')
    expect(button.disabled).toBe(false)
    expect(button.className).toBe('primary-button')
  })

  it('usa semántica nativa y puede recibir foco para su activación por teclado', async () => {
    const onClick = vi.fn()
    const button = await renderButton(<PrimaryButton onClick={onClick}>Continuar</PrimaryButton>)

    button.focus()
    expect(document.activeElement).toBe(button)
    expect(button.tagName).toBe('BUTTON')
    expect(button.tabIndex).toBe(0)
    await act(async () => {
      button.click()
    })
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('define estilos diferenciados para normal, hover y focus-visible', () => {
    const css = readFileSync('src/ui/components/ReusableComponents.css', 'utf8')

    expect(css).toContain('.primary-button {')
    expect(css).toContain('.primary-button:hover:not(:disabled)')
    expect(css).toContain('.primary-button:focus-visible')
    expect(css).toContain('box-shadow: var(--focus-ring)')
  })

  it('expone el estado disabled y evita su activación', async () => {
    const onClick = vi.fn()
    const button = await renderButton(
      <PrimaryButton disabled onClick={onClick}>Continuar</PrimaryButton>,
    )

    expect(button.disabled).toBe(true)
    button.click()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('comunica loading con texto, aria-busy y bloqueo de interacción', async () => {
    const button = await renderButton(
      <PrimaryButton loading loadingLabel="Guardando…">Guardar</PrimaryButton>,
    )

    expect(button.textContent).toBe('Guardando…')
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(button.dataset.loading).toBe('true')
    expect(button.disabled).toBe(true)
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })
})
