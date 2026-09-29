export type AppLanguage = 'es' | 'en'
export type TextSize = 'normal' | 'large'

export type AppSettings = {
  onboardingCompleted: boolean
  language: AppLanguage
  fullscreen: boolean
  reducedMotion: boolean
  textSize: TextSize
}

export const defaultAppSettings: AppSettings = Object.freeze({
  onboardingCompleted: false,
  language: 'es',
  fullscreen: false,
  reducedMotion: false,
  textSize: 'normal',
})

export interface AppSettingsRepository {
  get(): Promise<AppSettings>
  save(settings: AppSettings): Promise<void>
}
