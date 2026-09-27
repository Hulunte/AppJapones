import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SourcesScreen } from './SourcesScreen'

describe('SourcesScreen', () => {
  it('incluye atribución, licencia y enlaces exigidos', () => {
    const html = renderToStaticMarkup(<SourcesScreen onBack={vi.fn()} />)

    expect(html).toContain('KANJIDIC2')
    expect(html).toContain('EDRDG')
    expect(html).toContain('CC BY-SA 4.0')
    expect(html).toContain('creativecommons.org/licenses/by-sa/4.0')
    expect(html).toContain('bunka.go.jp')
  })
})
