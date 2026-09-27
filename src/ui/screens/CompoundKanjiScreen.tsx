import * as React from 'react'
import type { CompoundWord } from '../../domain/compounds/CompoundWord'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import './MainMenu.css'

export type CompoundKanjiScreenProps = {
  words: readonly CompoundWord[]
  onStudy: () => void
  onBack: () => void
}

/** Consulta inicial de palabras reales formadas por dos o más kanji. */
export function CompoundKanjiScreen({ words, onStudy, onBack }: CompoundKanjiScreenProps) {
  const [query, setQuery] = React.useState('')
  const normalizedQuery = query.trim().toLocaleLowerCase('es')
  const visibleWords = normalizedQuery.length === 0
    ? words
    : words.filter((word) => searchableText(word).includes(normalizedQuery))

  return (
    <main className="compound-kanji">
      <header className="reviewed-kanji__header">
        <div>
          <p className="main-menu__eyebrow">Japonés en contexto</p>
          <h1>Kanji compuestos</h1>
          <p>
            Aprende palabras completas: su lectura puede cambiar respecto al kanji individual.
          </p>
        </div>
        <AxolotlMascot size="sm" mood="friendly" decorative />
      </header>

      <CatalogActions position="superiores" onStudy={onStudy} onBack={onBack} />

      <label className="compound-kanji__search">
        <span>Buscar por palabra, lectura o significado</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ejemplo: 学校, gakkou o escuela"
        />
      </label>

      <p className="compound-kanji__count" role="status">
        {visibleWords.length} {visibleWords.length === 1 ? 'palabra encontrada' : 'palabras encontradas'}
      </p>

      {visibleWords.length === 0 ? (
        <section className="reviewed-kanji__empty">
          <h2>No encontramos esa palabra</h2>
          <p>Prueba con kanji, kana, romaji o un significado en español.</p>
        </section>
      ) : (
        <ul className="compound-kanji__grid" aria-label="Catálogo de kanji compuestos">
          {visibleWords.map((word) => (
            <li className="compound-kanji__card" key={word.id}>
              <div className="compound-kanji__word" lang="ja">{word.writtenForm}</div>
              <div className="compound-kanji__reading">
                <span lang="ja">{word.targetReading.kana}</span>
                <span>{word.targetReading.romaji}</span>
              </div>
              <h2>{word.meaningEs.displayText}</h2>
              <p className="compound-kanji__parts" aria-label={`Componentes: ${word.componentKanji.join(', ')}`}>
                {word.componentKanji.join(' + ')}
              </p>
            </li>
          ))}
        </ul>
      )}

      <CatalogActions position="inferiores" onStudy={onStudy} onBack={onBack} />
    </main>
  )
}

function CatalogActions({ position, onStudy, onBack }: {
  position: 'superiores' | 'inferiores'
  onStudy: () => void
  onBack: () => void
}) {
  return (
    <div className="catalog-actions" aria-label={`Acciones ${position} del catálogo`}>
      <PrimaryButton onClick={onStudy}>Estudiar palabras</PrimaryButton>
      <PrimaryButton className="catalog-actions__secondary" onClick={onBack}>Volver al inicio</PrimaryButton>
    </div>
  )
}

function searchableText(word: CompoundWord): string {
  return [
    word.writtenForm,
    word.targetReading.kana,
    word.targetReading.romaji,
    ...word.targetReading.acceptedEquivalents,
    word.meaningEs.text,
    ...word.meaningEs.alternatives,
  ].join(' ').toLocaleLowerCase('es')
}
