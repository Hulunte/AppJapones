import type { KanaEntry } from '../../data/kana/KanaCatalog'
import { hiragana, katakana } from '../../data/kana/KanaCatalog'
import { PrimaryButton } from '../components/PrimaryButton'
import './KanaScreens.css'

export type KanaReferenceScreenProps = {
  onPracticeHiragana: () => void
  onPracticeKatakana: () => void
  onBack: () => void
}

const groups: readonly KanaEntry['group'][] = ['basic', 'voiced', 'contracted']

/** Consulta libre y accesible de los dos silabarios. */
export function KanaReferenceScreen({ onPracticeHiragana, onPracticeKatakana, onBack }: KanaReferenceScreenProps) {
  return (
    <main className="kana-reference">
      <header className="kana-reference__header">
        <p className="main-menu__eyebrow">Silabarios japoneses</p>
        <h1>Tablas de hiragana y katakana</h1>
        <p>Consulta el carácter y su lectura principal en romaji. Las combinaciones se leen como una sola sílaba.</p>
        <div className="kana-reference__actions">
          <PrimaryButton onClick={onPracticeHiragana}>Practicar hiragana</PrimaryButton>
          <PrimaryButton onClick={onPracticeKatakana}>Practicar katakana</PrimaryButton>
          <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
        </div>
      </header>

      <KanaTable title="Hiragana" entries={hiragana} />
      <KanaTable title="Katakana" entries={katakana} />

      <aside className="kana-reference__note" aria-label="Notas de lectura">
        <h2>Notas útiles</h2>
        <p><span lang="ja">を / ヲ</span> se escribe <strong>wo</strong>, aunque como partícula suele pronunciarse «o».</p>
        <p><span lang="ja">っ / ッ</span> duplica la consonante siguiente y <span lang="ja">ー</span> alarga la vocal; dependen de una palabra completa.</p>
      </aside>
    </main>
  )
}

function KanaTable({ title, entries }: { title: string; entries: readonly KanaEntry[] }) {
  return (
    <section className="kana-reference__script" aria-labelledby={`kana-${title.toLowerCase()}`}>
      <h2 id={`kana-${title.toLowerCase()}`}>{title}</h2>
      {groups.map((group) => (
        <section key={group} className="kana-reference__group" aria-labelledby={`${title}-${group}`}>
          <h3 id={`${title}-${group}`}>{groupTitle(group)}</h3>
          <ul className="kana-reference__grid">
            {entries.filter((entry) => entry.group === group).map((entry) => (
              <li key={entry.id} className="kana-reference__cell">
                <span className="kana-reference__character" lang="ja">{entry.character}</span>
                <span>{entry.romaji}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}

function groupTitle(group: KanaEntry['group']): string {
  if (group === 'basic') return 'Básicos'
  if (group === 'voiced') return 'Sonoros y semi-sonoros'
  return 'Combinaciones frecuentes'
}
