import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../../domain/kanji/Kanji'
import { FirstExposureScreen } from './FirstExposureScreen'

const kanji = new Kanji({
  id: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' },
  learningOrder: 1,
  priority: 50,
})

describe('FirstExposureScreen', () => {
  it('muestra el kanji y todas sus ayudas, sin un campo de respuesta', () => {
    const screen = FirstExposureScreen({ kanji, onContinue: vi.fn() })
    const children = screen.props.children as Array<{ type: string; props: { children?: string } }>

    expect(children.map((child) => child.props.children)).toEqual([
      '日',
      'ひ',
      'hi',
      'día',
      'Continuar',
    ])
    expect(children.some((child) => child.type === 'input')).toBe(false)
    expect(children[3].props.children).toBe('día')
  })

  it('llama una vez a onContinue al pulsar Continuar sin modificar el kanji', () => {
    const onContinue = vi.fn()
    const before = kanji.toJSON()
    const screen = FirstExposureScreen({ kanji, onContinue })
    const children = screen.props.children as Array<{ type: string; props: { onClick?: () => void } }>

    const continueButton = children.find((child) => child.type === 'button')
    continueButton?.props.onClick?.()

    expect(onContinue).toHaveBeenCalledTimes(1)
    expect(kanji.toJSON()).toEqual(before)
  })
})
