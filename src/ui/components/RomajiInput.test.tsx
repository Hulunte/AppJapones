import { describe, expect, it, vi } from 'vitest'
import { RomajiInput } from './RomajiInput'

function getInput(props: Parameters<typeof RomajiInput>[0]) {
  const component = RomajiInput(props)
  const children = component.props.children as Array<{ type: string; props: Record<string, unknown> }>

  return {
    label: children[0],
    input: children[1],
  }
}

describe('RomajiInput', () => {
  it('propaga el texto escrito sin modificarlo ni normalizarlo', () => {
    const onChange = vi.fn()
    const { input } = getInput({ value: '  SHI  ', onChange, onSubmit: vi.fn() })

    ;(input.props.onChange as (event: { target: { value: string } }) => void)({
      target: { value: '  SHI  ' },
    })

    expect(input.props.value).toBe('  SHI  ')
    expect(onChange).toHaveBeenCalledWith('  SHI  ')
  })

  it('envía al pulsar Enter sin Shift', () => {
    const onSubmit = vi.fn()
    const { input } = getInput({ value: '', onChange: vi.fn(), onSubmit })
    const preventDefault = vi.fn()

    ;(input.props.onKeyDown as (event: { key: string; shiftKey: boolean; preventDefault: () => void }) => void)({
      key: 'Enter',
      shiftKey: false,
      preventDefault,
    })

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('no envía al pulsar Shift+Enter', () => {
    const onSubmit = vi.fn()
    const { input } = getInput({ value: '', onChange: vi.fn(), onSubmit })

    ;(input.props.onKeyDown as (event: { key: string; shiftKey: boolean; preventDefault: () => void }) => void)({
      key: 'Enter',
      shiftKey: true,
      preventDefault: vi.fn(),
    })

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('permanece deshabilitado e ignora Enter cuando disabled es true', () => {
    const onSubmit = vi.fn()
    const { input } = getInput({ value: '', onChange: vi.fn(), onSubmit, disabled: true })

    ;(input.props.onKeyDown as (event: { key: string; shiftKey: boolean; preventDefault: () => void }) => void)({
      key: 'Enter',
      shiftKey: false,
      preventDefault: vi.fn(),
    })

    expect(input.props.disabled).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('asocia una etiqueta accesible y configura el foco automático', () => {
    const { label, input } = getInput({ value: '', onChange: vi.fn(), onSubmit: vi.fn(), autoFocus: true })

    expect(label.props.htmlFor).toBe(input.props.id)
    expect(input.props.autoFocus).toBe(true)
    expect(input.props.type).toBe('text')
    expect(input.props.inputMode).toBe('latin')
    expect(input.props.autoComplete).toBe('off')
    expect(input.props.spellCheck).toBe(false)
    expect(input.props.className).toBe('romaji-input')
    expect(input.props.style).toMatchObject({ minWidth: 44, minHeight: 44, fontSize: 16 })
  })
})
