import type { KanjiProgress } from '../../domain/progress/KanjiProgress'

export interface ProgressRepository {
  getAll(): Promise<readonly KanjiProgress[]>
  get(kanjiId: string): Promise<KanjiProgress | undefined>
  save(progress: KanjiProgress): Promise<void>
}
