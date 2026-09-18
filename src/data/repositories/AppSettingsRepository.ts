export type AppSettings = {
  onboardingCompleted: boolean
}

export interface AppSettingsRepository {
  get(): Promise<AppSettings>
  save(settings: AppSettings): Promise<void>
}
