import { compareKanjiForLearning, type Kanji } from '../domain/kanji/Kanji'

/**
 * Devuelve los kanji nuevos en su orden inicial de aprendizaje determinista.
 */
export function orderInitialKanji(kanji: readonly Kanji[]): Kanji[] {
  return [...kanji].sort(compareKanjiForLearning)
}
