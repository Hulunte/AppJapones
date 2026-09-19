import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../../domain/kanji/Kanji'
import { PrimaryButton } from '../components/PrimaryButton'
import { FirstExposureScreen } from './FirstExposureScreen'

const kanji = new Kanji({
  id: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' },
  learningOrder: 1,
  priority: 50,
})

function findElement(node: ReactNode, type: ReactElement['type']): ReactElement | undefined {
  if (!isValidElement(node)) return undefined
  if (node.type === type) return node
  const props = node.props as { children?: ReactNode }
  return Children.toArray(props.children).map((child) => findElement(child, type)).find(Boolean)
}

describe('FirstExposureScreen', () => {
  it('muestra el contenido principal, todas las ayudas y la acción primaria', () => {
    const markup = renderToStaticMarkup(<FirstExposureScreen kanji={kanji} onContinue={vi.fn()} />)

    expect(markup).toContain('<main class="app-shell__main"')
    expect(markup).toContain('aria-label="Kanji nuevo"')
    expect(markup).toContain('>日</p>')
    expect(markup).toContain('>ひ</dd>')
    expect(markup).toContain('>hi</dd>')
    expect(markup).toContain('>día</dd>')
    expect(markup).toContain('class="primary-button"')
    expect(markup).toContain('>Continuar</button>')
    expect(markup).not.toContain('<input')
  })

  it('llama una vez a onContinue al pulsar Continuar sin modificar el kanji', () => {
    const onContinue = vi.fn()
    const before = kanji.toJSON()
    const screen = FirstExposureScreen({ kanji, onContinue })
    const continueButton = findElement(screen, PrimaryButton)

    ;(continueButton?.props as { onClick?: () => void }).onClick?.()

    expect(onContinue).toHaveBeenCalledTimes(1)
    expect(kanji.toJSON()).toEqual(before)
  })
})
