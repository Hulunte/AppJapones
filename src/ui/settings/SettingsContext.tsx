import * as React from 'react'
import {
  defaultAppSettings,
  type AppSettings,
} from '../../data/repositories/AppSettingsRepository'
import { IndexedDbAppSettingsRepository } from '../../data/repositories/IndexedDbAppSettingsRepository'
import { closeApp, setAppFullscreen } from '../platform/windowControls'
import '../screens/SettingsScreen.css'

type SettingsContextValue = {
  settings: AppSettings
  isSaving: boolean
  error: string | null
  updateSettings: (settings: AppSettings) => Promise<void>
}

const SettingsContext = React.createContext<SettingsContextValue>({
  settings: { ...defaultAppSettings },
  isSaving: false,
  error: null,
  updateSettings: async () => undefined,
})

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const repository = React.useMemo(() => new IndexedDbAppSettingsRepository(), [])
  const [settings, setSettings] = React.useState<AppSettings>({ ...defaultAppSettings })
  const [isSaving, setIsSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let current = true
    void repository.get().then((stored) => {
      if (current) {
        setSettings(stored)
        if (stored.fullscreen) void setAppFullscreen(true).catch(() => undefined)
      }
    }, () => {
      if (current) setError('No se pudieron cargar las preferencias guardadas.')
    })
    return () => { current = false }
  }, [repository])

  React.useEffect(() => {
    document.documentElement.lang = settings.language
    document.documentElement.dataset.textSize = settings.textSize
    document.documentElement.dataset.reducedMotion = String(settings.reducedMotion)
  }, [settings.language, settings.reducedMotion, settings.textSize])

  const updateSettings = React.useCallback(async (next: AppSettings) => {
    const previous = settings
    setSettings(next)
    setIsSaving(true)
    setError(null)
    try {
      if (next.fullscreen !== previous.fullscreen) await setAppFullscreen(next.fullscreen)
      await repository.save(next)
    } catch {
      setSettings(previous)
      setError(next.language === 'en'
        ? 'The preference could not be applied. Please try again.'
        : 'No se pudo aplicar la preferencia. Inténtalo de nuevo.')
    } finally {
      setIsSaving(false)
    }
  }, [repository, settings])

  const closeLabel = settings.language === 'en' ? 'Close application' : 'Cerrar aplicación'
  return (
    <SettingsContext.Provider value={{ settings, isSaving, error, updateSettings }}>
      {children}
      {settings.fullscreen ? (
        <button className="app-close-button" type="button" onClick={() => void closeApp()} aria-label={closeLabel} title={closeLabel}>
          ×
        </button>
      ) : null}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  return React.useContext(SettingsContext)
}
