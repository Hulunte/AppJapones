import englishMeanings from '../kanji.meanings.en.json'
import { Kanji, type KanjiData } from '../../domain/kanji/Kanji'
import type { AppLanguage } from '../repositories/AppSettingsRepository'

type MeaningData = KanjiData['meaningEs']
const meaningsById = englishMeanings as Record<string, MeaningData>

/** Crea entidades localizadas sin modificar lecturas, orden ni reglas de aprendizaje. */
export function localizeKanjiCatalog(
  kanji: readonly Kanji[],
  language: AppLanguage,
): readonly Kanji[] {
  if (language === 'es') return kanji

  return kanji.map((item) => new Kanji({
    ...item.toJSON(),
    meaningEs: meaningsById[item.id] ?? item.meaningEs.toJSON(),
  }))
}
