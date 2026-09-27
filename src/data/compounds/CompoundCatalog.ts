import records from '../compounds.initial.json'
import { importCompoundWords } from '../../domain/compounds/CompoundWord'

/** Primer conjunto de vocabulario compuesto, verificado contra JMdict. */
export const compoundWords = importCompoundWords(records)
