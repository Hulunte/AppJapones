/** Estados posibles de una unidad dentro de una sesión de estudio. */
export type StudyState = 'new' | 'kana' | 'no-kana' | 'review'

/** Información que el motor entrega a la interfaz para un ejercicio. */
export type StudyPrompt = {
  kanjiId: string
  character: string
  targetReading: {
    kana: string
    romaji?: string
  }
  meaningEs?: string
  state: StudyState
  showKana: boolean
  showRomaji: boolean
  showMeaning: boolean
}

/** Respuesta enviada por la interfaz; el motor normaliza su contenido. */
export type SubmitAnswerCommand = {
  kanjiId: string
  answer: string
}

/** Resultado de procesar una respuesta durante la sesión. */
export type StudyResult = {
  kanjiId: string
  isCorrect: boolean
  nextState: StudyState
  /** Datos resueltos por la sesión para mostrarlos después de persistir la respuesta. */
  character?: string
  targetReading?: {
    romaji?: string
  }
  meaningEs?: string
}

/** Contrato entre el motor de aprendizaje y la interfaz de estudio. */
export interface StudySession {
  start(now: Date): Promise<StudyPrompt | null>
  submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult>
  next(now: Date): Promise<StudyPrompt | null>
}
