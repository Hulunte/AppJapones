import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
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
  unlockedCount: number
}

/** Menú principal desde el que se accede a cada área de aprendizaje. */
export function HomeScreen({ onStudy, onReviewedKanji, onCompoundKanji, onCompoundStudy, onHiraganaStudy, onKatakanaStudy, onKanaReference, onGame, onSources, unlockedCount }: HomeScreenProps) {
  return (
    <main className="main-menu">
      <section className="main-menu__hero" aria-labelledby="main-menu-title">
        <div className="main-menu__hero-copy">
          <p className="main-menu__eyebrow">Tu rincón de japonés</p>
          <h1 id="main-menu-title">¿Qué quieres hacer hoy?</h1>
          <p className="main-menu__intro">
            Practica a tu ritmo y vuelve a consultar los kanji que ya has repasado.
          </p>
          <div className="main-menu__progress-pill" aria-label={`${unlockedCount.toLocaleString('es-MX')} kanji desbloqueados de 2,578`}>
            <span className="main-menu__progress-icon" aria-hidden="true">進</span>
            <span><strong>{unlockedCount.toLocaleString('es-MX')}</strong> de 2,578 kanji desbloqueados</span>
          </div>
          <p className="main-menu__catalog-note">Tras la primera vuelta, desbloqueas uno nuevo por cada 5 aciertos.</p>
        </div>
        <div className="main-menu__hero-mascot" aria-hidden="true">
          <span className="main-menu__bubble main-menu__bubble--one" />
          <span className="main-menu__bubble main-menu__bubble--two" />
          <AxolotlMascot size="lg" mood="friendly" decorative />
        </div>
      </section>

      <nav className="main-menu__options" aria-label="Menú principal">
        <section className="main-menu__section main-menu__section--quick" aria-labelledby="quick-actions-title">
          <div className="main-menu__section-heading">
            <div><p>Tu sesión</p><h2 id="quick-actions-title">Empieza por aquí</h2></div>
            <span>Elige tu ritmo</span>
          </div>
          <div className="main-menu__quick-grid">
            <PrimaryButton className="main-menu__option main-menu__option--study" onClick={onStudy}>
              <span className="main-menu__option-icon" aria-hidden="true">学</span>
              <span><strong>Estudiar</strong><small>Continúa tu sesión de kanji</small></span>
              <span className="main-menu__option-arrow" aria-hidden="true">→</span>
            </PrimaryButton>
            <PrimaryButton className="main-menu__option main-menu__option--game" onClick={onGame}>
              <span className="main-menu__option-icon" aria-hidden="true">遊</span>
              <span><strong>Modo juego</strong><small>Gana velocidad con lo aprendido</small></span>
            </PrimaryButton>
            <PrimaryButton className="main-menu__option main-menu__option--reviewed" onClick={onReviewedKanji}>
              <span className="main-menu__option-icon" aria-hidden="true">復</span>
              <span><strong>Kanji repasados</strong><small>Consulta tu colección y sus lecturas</small></span>
            </PrimaryButton>
          </div>
        </section>

        <div className="main-menu__learning-grid">
          <section className="main-menu__section" aria-labelledby="kanji-area-title">
            <div className="main-menu__section-heading">
              <div><p>Amplía contexto</p><h2 id="kanji-area-title">Kanji y vocabulario</h2></div>
              <span className="main-menu__section-mark" aria-hidden="true">漢</span>
            </div>
            <div className="main-menu__section-options">
              <PrimaryButton className="main-menu__option main-menu__option--compound" onClick={onCompoundKanji}>
                <span className="main-menu__option-icon" aria-hidden="true">熟</span>
                <span><strong>Kanji compuestos</strong><small>Explora palabras y lecturas contextuales</small></span>
              </PrimaryButton>
              <PrimaryButton className="main-menu__option main-menu__option--compound-study" onClick={onCompoundStudy}>
                <span className="main-menu__option-icon" aria-hidden="true">練</span>
                <span><strong>Practicar compuestos</strong><small>Escribe la lectura de palabras completas</small></span>
              </PrimaryButton>
            </div>
          </section>

          <section className="main-menu__section main-menu__section--kana" aria-labelledby="kana-area-title">
            <div className="main-menu__section-heading">
              <div><p>Construye la base</p><h2 id="kana-area-title">Hiragana y katakana</h2></div>
              <span className="main-menu__section-mark" aria-hidden="true">かな</span>
            </div>
            <div className="main-menu__section-options main-menu__section-options--kana">
              <PrimaryButton className="main-menu__option main-menu__option--hiragana" onClick={onHiraganaStudy}>
                <span className="main-menu__option-icon" aria-hidden="true">あ</span>
                <span><strong>Practicar hiragana</strong><small>Aprende y reconoce cada signo</small></span>
              </PrimaryButton>
              <PrimaryButton className="main-menu__option main-menu__option--katakana" onClick={onKatakanaStudy}>
                <span className="main-menu__option-icon" aria-hidden="true">ア</span>
                <span><strong>Practicar katakana</strong><small>Domina préstamos y énfasis</small></span>
              </PrimaryButton>
              <PrimaryButton className="main-menu__option main-menu__option--kana-reference" onClick={onKanaReference}>
                <span className="main-menu__option-icon" aria-hidden="true">表</span>
                <span><strong>Tablas de kana</strong><small>Consulta ambos silabarios libremente</small></span>
              </PrimaryButton>
            </div>
          </section>
        </div>
      </nav>
      <footer className="main-menu__attribution">
        <span>Datos lingüísticos adaptados de KANJIDIC2 · EDRDG · CC BY-SA 4.0.</span>
        <button type="button" className="main-menu__sources-link" onClick={onSources}>
          Fuentes y licencias
        </button>
      </footer>
    </main>
  )
}
