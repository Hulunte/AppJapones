import type { AppLanguage, AppSettings, TextSize } from '../../data/repositories/AppSettingsRepository'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import './SettingsScreen.css'

export type SettingsScreenProps = {
  settings: AppSettings
  isSaving: boolean
  error: string | null
  onChange: (settings: AppSettings) => void
  onBack: () => void
}

const copy = {
  es: {
    eyebrow: 'Tu experiencia', title: 'Configuración', intro: 'Ajusta MizuKanji para estudiar con mayor comodidad.',
    language: 'Idioma', languageHelp: 'Cambia el menú y los significados de los kanji. El romaji permanece igual.',
    spanish: 'Español', english: 'English', display: 'Pantalla', fullscreen: 'Pantalla completa',
    fullscreenHelp: 'Oculta los bordes de la ventana para aprovechar todo el espacio.',
    accessibility: 'Comodidad visual', reducedMotion: 'Reducir movimiento',
    reducedMotionHelp: 'Disminuye animaciones y transiciones decorativas.', textSize: 'Tamaño del texto',
    normal: 'Normal', large: 'Grande', back: 'Volver al inicio', saving: 'Guardando…',
  },
  en: {
    eyebrow: 'Your experience', title: 'Settings', intro: 'Adjust MizuKanji for a more comfortable study experience.',
    language: 'Language', languageHelp: 'Changes the menu and kanji meanings. Romaji remains unchanged.',
    spanish: 'Español', english: 'English', display: 'Display', fullscreen: 'Full screen',
    fullscreenHelp: 'Hides the window borders to use all available space.',
    accessibility: 'Visual comfort', reducedMotion: 'Reduce motion',
    reducedMotionHelp: 'Reduces decorative animations and transitions.', textSize: 'Text size',
    normal: 'Normal', large: 'Large', back: 'Back to home', saving: 'Saving…',
  },
} as const

export function SettingsScreen({ settings, isSaving, error, onChange, onBack }: SettingsScreenProps) {
  const text = copy[settings.language]
  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
    onChange({ ...settings, [key]: value })

  return (
    <main className="settings-screen">
      <header className="settings-screen__hero">
        <div>
          <p className="main-menu__eyebrow">{text.eyebrow}</p>
          <h1>{text.title}</h1>
          <p>{text.intro}</p>
        </div>
        <AxolotlMascot size="sm" mood="calm" decorative />
      </header>

      <div className="settings-screen__grid">
        <SettingSection title={text.language} description={text.languageHelp}>
          <label>
            <span className="settings-screen__label">{text.language}</span>
            <select
              value={settings.language}
              onChange={(event) => update('language', event.target.value as AppLanguage)}
              disabled={isSaving}
            >
              <option value="es">{text.spanish}</option>
              <option value="en">{text.english}</option>
            </select>
          </label>
        </SettingSection>

        <SettingSection title={text.display} description={text.fullscreenHelp}>
          <Toggle
            label={text.fullscreen}
            checked={settings.fullscreen}
            disabled={isSaving}
            onChange={(checked) => update('fullscreen', checked)}
          />
        </SettingSection>

        <SettingSection title={text.accessibility} description={text.reducedMotionHelp}>
          <Toggle
            label={text.reducedMotion}
            checked={settings.reducedMotion}
            disabled={isSaving}
            onChange={(checked) => update('reducedMotion', checked)}
          />
          <label>
            <span className="settings-screen__label">{text.textSize}</span>
            <select
              value={settings.textSize}
              onChange={(event) => update('textSize', event.target.value as TextSize)}
              disabled={isSaving}
            >
              <option value="normal">{text.normal}</option>
              <option value="large">{text.large}</option>
            </select>
          </label>
        </SettingSection>
      </div>

      {error === null ? null : <p className="settings-screen__error" role="alert">{error}</p>}
      <div className="settings-screen__actions">
        <PrimaryButton onClick={onBack} disabled={isSaving}>{isSaving ? text.saving : text.back}</PrimaryButton>
      </div>
    </main>
  )
}

function SettingSection({ title, description, children }: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="settings-screen__card">
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="settings-screen__controls">{children}</div>
    </section>
  )
}

function Toggle({ label, checked, disabled, onChange }: {
  label: string
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="settings-screen__toggle">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  )
}
