import type { AnswerRecord } from '../../domain/answers/AnswerRecord'

export interface AnswerHistoryRepository {
  append(record: AnswerRecord): Promise<void>
  getAll(): Promise<readonly AnswerRecord[]>
}
