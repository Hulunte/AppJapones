import { describe, expect, it, vi } from 'vitest'
import { OnboardingScreen } from './OnboardingScreen'

describe('OnboardingScreen', () => {
  it('explica las ayudas, su reducción, el recuerdo del kanji y el uso de romaji', () => {
    const screen = OnboardingScreen({ onStart: vi.fn() })
    const children = screen.props.children as Array<{ type: string; props: { children?: string } } | null>
    const content = children
      .filter((child): child is { type: string; props: { children?: string } } => child?.type === 'p')
      .map((child) => child.props.children)
      .join(' ')

    expect(content).toContain('Primero verás ayudas')
    expect(content).toContain('se reducen progresivamente')
    expect(content).toContain('recordarás por tu cuenta la lectura del kanji')
    expect(content).toContain('respuestas en romaji')
    expect(content).not.toMatch(/[ぁ-ゟァ-ヿ]/)
  })

  it('ofrece el botón accesible Comenzar', () => {
    const onStart = vi.fn()
    const screen = OnboardingScreen({ onStart })
    const children = screen.props.children as Array<{ type: string; props: { children?: string; onClick?: () => void } }>
    const button = children.find((child) => child.type === 'button')

    expect(button?.props.children).toBe('Comenzar')
    button?.props.onClick?.()
    expect(onStart).toHaveBeenCalledOnce()
  })

  it('mantiene el onboarding y comunica el error de guardado', () => {
    const screen = OnboardingScreen({
      onStart: vi.fn(),
      error: 'No se pudo guardar la configuración. Inténtalo de nuevo.',
    })
    const children = screen.props.children as Array<{ type: string; props: { children?: string; role?: string } }>
    const alert = children.find((child) => child.props.role === 'alert')

    expect(alert?.props.children).toBe('No se pudo guardar la configuración. Inténtalo de nuevo.')
  })
})
