import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import type { AppLanguage } from '../../data/repositories/AppSettingsRepository'
import './MainMenu.css'

export type HomeScreenProps = {
  onStudy: () => void
  onReviewedKanji: () => void
  onCompoundKanji: () => void
  onCompoundStudy: () => void
  onHiraganaStudy: () => void
  onKatakanaStudy: () => void
  onKanaReference: () => void
  onGame: () => void
  onSources: () => void
  onSettings?: () => void
  language?: AppLanguage
  unlockedCount: number
}

const copy = {
  es: {
    eyebrow: 'Tu rincón de japonés', title: '¿Qué quieres hacer hoy?', intro: 'Practica a tu ritmo y vuelve a consultar los kanji que ya has repasado.', unlocked: 'kanji desbloqueados', of: 'de', note: 'Tras la primera vuelta, desbloqueas uno nuevo por cada 5 aciertos.', session: 'Tu sesión', start: 'Empieza por aquí', pace: 'Elige tu ritmo', study: 'Estudiar', studyHint: 'Continúa tu sesión de kanji', game: 'Modo juego', gameHint: 'Gana velocidad con lo aprendido', reviewed: 'Kanji repasados', reviewedHint: 'Consulta tu colección y sus lecturas', context: 'Amplía contexto', vocabulary: 'Kanji y vocabulario', compounds: 'Kanji compuestos', compoundsHint: 'Explora palabras y lecturas contextuales', compoundStudy: 'Practicar compuestos', compoundStudyHint: 'Escribe la lectura de palabras completas', foundation: 'Construye la base', kana: 'Hiragana y katakana', hiragana: 'Practicar hiragana', hiraganaHint: 'Aprende y reconoce cada signo', katakana: 'Practicar katakana', katakanaHint: 'Domina préstamos y énfasis', tables: 'Tablas de kana', tablesHint: 'Consulta ambos silabarios libremente', source: 'Datos lingüísticos adaptados de KANJIDIC2 · EDRDG · CC BY-SA 4.0.', licenses: 'Fuentes y licencias', settings: 'Configuración', settingsHint: 'Idioma, pantalla y accesibilidad', menu: 'Menú principal',
  },
  en: {
    eyebrow: 'Your Japanese corner', title: 'What would you like to do today?', intro: 'Practice at your own pace and revisit the kanji you have already reviewed.', unlocked: 'kanji unlocked', of: 'of', note: 'After the first round, you unlock one new kanji for every 5 correct answers.', session: 'Your session', start: 'Start here', pace: 'Choose your pace', study: 'Study', studyHint: 'Continue your kanji session', game: 'Game mode', gameHint: 'Build speed with what you have learned', reviewed: 'Reviewed kanji', reviewedHint: 'Browse your collection and readings', context: 'Build context', vocabulary: 'Kanji and vocabulary', compounds: 'Compound words', compoundsHint: 'Explore words and contextual readings', compoundStudy: 'Practice compounds', compoundStudyHint: 'Type complete word readings', foundation: 'Build the foundation', kana: 'Hiragana and katakana', hiragana: 'Practice hiragana', hiraganaHint: 'Learn and recognize each character', katakana: 'Practice katakana', katakanaHint: 'Master loanwords and emphasis', tables: 'Kana charts', tablesHint: 'Browse both syllabaries freely', source: 'Linguistic data adapted from KANJIDIC2 · EDRDG · CC BY-SA 4.0.', licenses: 'Sources and licenses', settings: 'Settings', settingsHint: 'Language, display and accessibility', menu: 'Main menu',
  },
} as const

/** Menú principal desde el que se accede a cada área de aprendizaje. */
export function HomeScreen({ onStudy, onReviewedKanji, onCompoundKanji, onCompoundStudy, onHiraganaStudy, onKatakanaStudy, onKanaReference, onGame, onSources, onSettings = () => undefined, language = 'es', unlockedCount }: HomeScreenProps) {
  const text = copy[language]
  const locale = language === 'en' ? 'en-US' : 'es-MX'
  return (
    <main className="main-menu">
      <section className="main-menu__hero" aria-labelledby="main-menu-title">
        <div className="main-menu__hero-copy">
          <p className="main-menu__eyebrow">{text.eyebrow}</p>
          <h1 id="main-menu-title">{text.title}</h1>
          <p className="main-menu__intro">
            {text.intro}
          </p>
          <div className="main-menu__progress-pill" aria-label={`${unlockedCount.toLocaleString(locale)} ${text.unlocked} ${text.of} 2,578`}>
            <span className="main-menu__progress-icon" aria-hidden="true">進</span>
            <span><strong>{unlockedCount.toLocaleString(locale)}</strong> {text.of} 2,578 {text.unlocked}</span>
          </div>
          <p className="main-menu__catalog-note">{text.note}</p>
          <button type="button" className="main-menu__settings-link" onClick={onSettings}>
            <span aria-hidden="true">⚙</span> {text.settings}
            <small>{text.settingsHint}</small>
          </button>
        </div>
        <div className="main-menu__hero-mascot" aria-hidden="true">
          <span className="main-menu__bubble main-menu__bubble--one" />
          <span className="main-menu__bubble main-menu__bubble--two" />
          <AxolotlMascot size="lg" mood="friendly" decorative />
        </div>
      </section>

      <nav className="main-menu__options" aria-label={text.menu}>
        <section className="main-menu__section main-menu__section--quick" aria-labelledby="quick-actions-title">
          <div className="main-menu__section-heading">
            <div><p>{text.session}</p><h2 id="quick-actions-title">{text.start}</h2></div>
            <span>{text.pace}</span>
          </div>
          <div className="main-menu__quick-grid">
            <PrimaryButton className="main-menu__option main-menu__option--study" onClick={onStudy}>
              <span className="main-menu__option-icon" aria-hidden="true">学</span>
              <span><strong>{text.study}</strong><small>{text.studyHint}</small></span>
              <span className="main-menu__option-arrow" aria-hidden="true">→</span>
            </PrimaryButton>
            <PrimaryButton className="main-menu__option main-menu__option--game" onClick={onGame}>
              <span className="main-menu__option-icon" aria-hidden="true">遊</span>
              <span><strong>{text.game}</strong><small>{text.gameHint}</small></span>
            </PrimaryButton>
            <PrimaryButton className="main-menu__option main-menu__option--reviewed" onClick={onReviewedKanji}>
              <span className="main-menu__option-icon" aria-hidden="true">復</span>
              <span><strong>{text.reviewed}</strong><small>{text.reviewedHint}</small></span>
            </PrimaryButton>
          </div>
        </section>

        <div className="main-menu__learning-grid">
          <section className="main-menu__section" aria-labelledby="kanji-area-title">
            <div className="main-menu__section-heading">
              <div><p>{text.context}</p><h2 id="kanji-area-title">{text.vocabulary}</h2></div>
              <span className="main-menu__section-mark" aria-hidden="true">漢</span>
            </div>
            <div className="main-menu__section-options">
              <PrimaryButton className="main-menu__option main-menu__option--compound" onClick={onCompoundKanji}>
                <span className="main-menu__option-icon" aria-hidden="true">熟</span>
                <span><strong>{text.compounds}</strong><small>{text.compoundsHint}</small></span>
              </PrimaryButton>
              <PrimaryButton className="main-menu__option main-menu__option--compound-study" onClick={onCompoundStudy}>
                <span className="main-menu__option-icon" aria-hidden="true">練</span>
                <span><strong>{text.compoundStudy}</strong><small>{text.compoundStudyHint}</small></span>
              </PrimaryButton>
            </div>
          </section>

          <section className="main-menu__section main-menu__section--kana" aria-labelledby="kana-area-title">
            <div className="main-menu__section-heading">
              <div><p>{text.foundation}</p><h2 id="kana-area-title">{text.kana}</h2></div>
              <span className="main-menu__section-mark" aria-hidden="true">かな</span>
            </div>
            <div className="main-menu__section-options main-menu__section-options--kana">
              <PrimaryButton className="main-menu__option main-menu__option--hiragana" onClick={onHiraganaStudy}>
                <span className="main-menu__option-icon" aria-hidden="true">あ</span>
                <span><strong>{text.hiragana}</strong><small>{text.hiraganaHint}</small></span>
              </PrimaryButton>
              <PrimaryButton className="main-menu__option main-menu__option--katakana" onClick={onKatakanaStudy}>
                <span className="main-menu__option-icon" aria-hidden="true">ア</span>
                <span><strong>{text.katakana}</strong><small>{text.katakanaHint}</small></span>
              </PrimaryButton>
              <PrimaryButton className="main-menu__option main-menu__option--kana-reference" onClick={onKanaReference}>
                <span className="main-menu__option-icon" aria-hidden="true">表</span>
                <span><strong>{text.tables}</strong><small>{text.tablesHint}</small></span>
              </PrimaryButton>
            </div>
          </section>
        </div>
      </nav>
      <footer className="main-menu__attribution">
        <span>{text.source}</span>
        <button type="button" className="main-menu__sources-link" onClick={onSources}>
          {text.licenses}
        </button>
      </footer>
    </main>
  )
}
