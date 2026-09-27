import type { KanaScript } from '../kana/KanaCatalog'
import type { KanaProgress } from '../../domain/kana/KanaProgress'

export interface KanaProgressRepository {
  getAll(script: KanaScript): Promise<readonly KanaProgress[]>
  save(progress: KanaProgress): Promise<void>
}
