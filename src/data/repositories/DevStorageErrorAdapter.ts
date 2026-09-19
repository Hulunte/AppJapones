import type { AnswerRecord } from '../../domain/answers/AnswerRecord'
import type { KanjiProgress } from '../../domain/progress/KanjiProgress'
import { IndexedDbStudyRepository } from './IndexedDbStudyRepository'

const simulationParameter = 'simulateStorageError'

/**
 * Adaptador exclusivo del servidor de desarrollo. Interrumpe la operación antes
 * de delegarla, por lo que nunca modifica datos cuando simula el fallo.
 */
export class DevStorageErrorAdapter extends IndexedDbStudyRepository {
  public constructor(
    private readonly repository: IndexedDbStudyRepository,
    private readonly currentUrl: () => string = () => window.location.href,
  ) {
    super()
  }

  public override async append(record: AnswerRecord): Promise<void> {
    this.rejectWhenEnabled()
    await this.repository.append(record)
  }

  public override async getAll(): Promise<readonly AnswerRecord[]> {
    this.rejectWhenEnabled()
    return this.repository.getAll()
  }

  public override async saveAnswerAndProgress(
    record: AnswerRecord,
    progress: KanjiProgress,
  ): Promise<void> {
    this.rejectWhenEnabled()
    await this.repository.saveAnswerAndProgress(record, progress)
  }

  private rejectWhenEnabled(): void {
    const url = new URL(this.currentUrl())
    if (url.searchParams.get(simulationParameter) === '1') {
      throw new DOMException('Fallo de almacenamiento simulado.', 'QuotaExceededError')
    }
  }
}

