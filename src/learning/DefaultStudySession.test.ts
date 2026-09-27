import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import { createInitialProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import type { IndexedDbStudyRepository } from '../data/repositories/IndexedDbStudyRepository'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'
import { createReviewEngine } from './ReviewEngine'
import {
  DefaultStudySession,
  defaultAnswerIdGenerator,
  type KanjiCatalog,
} from './DefaultStudySession'
import { StudySessionBusyError, StudySessionCompletedError } from './StudySession'

const NOW = new Date(1_700_000_000_000)

describe('DefaultStudySession', () => {
  it('inicia sin prompt cuando el catálogo está vacío', async () => {
    const { session, catalog, progressRepository } = createSession([])

    await expect(session.start(NOW)).resolves.toBeNull()
    expect(catalog.list).toHaveBeenCalledOnce()
    expect(progressRepository.getAll).toHaveBeenCalledOnce()
  })

  it('selecciona un kanji nuevo y muestra todas sus ayudas sin modificar entradas', async () => {
    const kanji = createKanji()
    const source = [kanji]
    const { session, reviewEngine } = createSession(source)
    const before = structuredClone(source.map((item) => item.toJSON()))

    await expect(session.start(NOW)).resolves.toMatchObject({
      kanjiId: kanji.id, state: 'new', showKana: true, showRomaji: true, showMeaning: true,
      targetReading: { kana: 'ひ', romaji: 'hi' }, meaningEs: 'día',
    })
    expect(source.map((item) => item.toJSON())).toEqual(before)
    expect(reviewEngine.selectNext).toHaveBeenCalledOnce()
  })

  it('selecciona un repaso pendiente', async () => {
    const kanji = createKanji()
    const progress = { ...createInitialProgress(kanji.id), state: 'review' as const, lastReviewedAt: 1, nextReviewAt: NOW.getTime() }
    const { session } = createSession([kanji], [progress])

    await expect(session.start(NOW)).resolves.toMatchObject({ kanjiId: kanji.id, state: 'review' })
  })

  it('recorre todo el catálogo antes de repetir un kanji cuando los repasos aún son futuros', async () => {
    const kanji = ['uno', 'dos', 'tres', 'cuatro'].map((id) => createKanji(id))
    const futureProgress = kanji.map((item) => ({
      ...createInitialProgress(item.id),
      state: 'review' as const,
      lastReviewedAt: NOW.getTime() - 86_400_000,
      nextReviewAt: NOW.getTime() + 86_400_000,
    }))
    const { session } = createSession(kanji, futureProgress)
    let prompt = await session.start(NOW)
    const seen = new Set<string>()

    for (let index = 0; index < kanji.length; index += 1) {
      expect(prompt).not.toBeNull()
      expect(seen.has(prompt!.kanjiId)).toBe(false)
      seen.add(prompt!.kanjiId)
      await session.submit({ kanjiId: prompt!.kanjiId, answer: 'hi' }, NOW)
      prompt = await session.next(NOW)
    }

    expect(seen.size).toBe(kanji.length)
    expect(prompt).not.toBeNull()
    expect(seen.has(prompt!.kanjiId)).toBe(true)
  })

  it.each([
    ['new', true, true, true],
    ['kana', true, false, false],
    ['no-kana', false, false, false],
    ['review', false, false, false],
  ] as const)('aplica las ayudas de %s', async (state, showKana, showRomaji, showMeaning) => {
    const kanji = createKanji()
    const progress = dueProgress(kanji.id, state)
    const { session } = createSession([kanji], [progress])

    await expect(session.start(NOW)).resolves.toMatchObject({ state, showKana, showRomaji, showMeaning })
  })

  it('evalúa, programa y persiste atómicamente una respuesta correcta con ID determinista', async () => {
    const kanji = createKanji()
    const { session, studyRepository, answerIdGenerator } = createSession([kanji], [dueProgress(kanji.id, 'kana')])
    await session.start(NOW)

    await expect(session.submit({ kanjiId: kanji.id, answer: ' HI ' }, NOW)).resolves.toMatchObject({
      kanjiId: kanji.id, isCorrect: true, nextState: 'kana', nextReviewAt: NOW.getTime() + 2 * 86_400_000,
    })
    expect(answerIdGenerator.next).toHaveBeenCalledWith({ kanjiId: kanji.id, answeredAt: NOW.getTime(), sequence: 1 })
    expect(studyRepository.saveAnswerAndProgress).toHaveBeenCalledWith(
      expect.objectContaining({ id: `answer-${kanji.id}-${NOW.getTime()}-1`, isCorrect: true }),
      expect.objectContaining({ correctCount: 1, nextReviewAt: NOW.getTime() + 2 * 86_400_000 }),
    )
  })

  it('persiste un error y no resuelve el resultado antes de completar la transacción', async () => {
    const kanji = createKanji()
    let finish: () => void = () => undefined
    const saveAnswerAndProgress = vi.fn(() => new Promise<void>((resolve) => { finish = resolve }))
    const { session } = createSession([kanji], [dueProgress(kanji.id, 'kana')], saveAnswerAndProgress)
    await session.start(NOW)
    const result = session.submit({ kanjiId: kanji.id, answer: 'mal' }, NOW)
    await vi.waitFor(() => expect(saveAnswerAndProgress).toHaveBeenCalledWith(
      expect.objectContaining({ isCorrect: false }),
      expect.objectContaining({ nextReviewAt: NOW.getTime() + 86_400_000 }),
    ))
    await expect(Promise.race([result.then(() => 'resolved'), Promise.resolve('pending')])).resolves.toBe('pending')
    finish()
    await expect(result).resolves.toMatchObject({ isCorrect: false, nextState: 'kana' })
  })

  it('propaga un fallo de persistencia sin registrar la respuesta en la sesión', async () => {
    const kanji = createKanji()
    const persistenceError = new Error('falló la transacción')
    const saveAnswerAndProgress = vi.fn(async () => { throw persistenceError })
    const { session, answerIdGenerator } = createSession(
      [kanji], [dueProgress(kanji.id, 'kana')], saveAnswerAndProgress,
    )
    await session.start(NOW)

    await expect(session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)).rejects.toBe(persistenceError)
    expect(answerIdGenerator.next).toHaveBeenCalledOnce()
    await expect(session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)).rejects.toBe(persistenceError)
  })

  it('reintenta el mismo AnswerRecord sin recalcular ni incrementar dos veces', async () => {
    const kanji = createKanji()
    const saveAnswerAndProgress = vi.fn()
      .mockRejectedValueOnce(new Error('detalle interno de IndexedDB'))
      .mockResolvedValueOnce(undefined)
    const { session, answerIdGenerator } = createSession(
      [kanji], [dueProgress(kanji.id, 'kana')], saveAnswerAndProgress,
    )
    await session.start(NOW)
    const command = { kanjiId: kanji.id, answer: 'hi' }

    await expect(session.submit(command, NOW)).rejects.toThrow()
    await expect(session.submit(command, new Date(NOW.getTime() + 5_000))).resolves.toMatchObject({
      kanjiId: kanji.id,
      nextReviewAt: NOW.getTime() + 2 * 86_400_000,
    })

    expect(answerIdGenerator.next).toHaveBeenCalledOnce()
    expect(saveAnswerAndProgress).toHaveBeenCalledTimes(2)
    expect(saveAnswerAndProgress.mock.calls[1]).toEqual(saveAnswerAndProgress.mock.calls[0])
  })

  it('recupera el progreso persistido al crear una sesión después de reiniciar la aplicación', async () => {
    const kanji = createKanji()
    const persistedProgress = new Map<string, KanjiProgress>([
      [kanji.id, dueProgress(kanji.id, 'kana')],
    ])
    const catalog: KanjiCatalog = {
      list: vi.fn(async () => [kanji]),
      getById: vi.fn(async (id: string) => id === kanji.id ? kanji : undefined),
    }
    const progressRepository: ProgressRepository = {
      getAll: vi.fn(async () => [...persistedProgress.values()]),
      get: vi.fn(async (id: string) => persistedProgress.get(id)),
      save: vi.fn(async (progress: KanjiProgress) => { persistedProgress.set(progress.kanjiId, progress) }),
    }
    const studyRepository = {
      saveAnswerAndProgress: vi.fn(async (_record: unknown, progress: KanjiProgress) => {
        persistedProgress.set(progress.kanjiId, progress)
      }),
    } as unknown as IndexedDbStudyRepository
    const dependencies = {
      catalog,
      progressRepository,
      studyRepository,
      reviewEngine: createReviewEngine(),
      answerIdGenerator: defaultAnswerIdGenerator,
    }

    const firstSession = new DefaultStudySession(dependencies)
    await firstSession.start(NOW)
    const savedResult = await firstSession.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)
    if (typeof savedResult.nextReviewAt !== 'number') {
      throw new Error('El resultado debe incluir nextReviewAt.')
    }

    const restartedSession = new DefaultStudySession(dependencies)
    const recoveredPrompt = await restartedSession.start(new Date(savedResult.nextReviewAt))

    expect(persistedProgress.get(kanji.id)).toMatchObject({
      state: 'kana', correctCount: 1, correctStreak: 1, nextReviewAt: savedResult.nextReviewAt,
    })
    expect(recoveredPrompt).toMatchObject({
      kanjiId: kanji.id, state: 'kana', showKana: true, showRomaji: false, showMeaning: false,
    })
  })

  it('rechaza prompt ausente, kanji incorrecto y fechas inválidas sin persistir ni generar IDs', async () => {
    const kanji = createKanji()
    const { session, studyRepository, answerIdGenerator, catalog } = createSession([kanji])

    await expect(session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)).rejects.toThrow('prompt activo')
    await session.start(NOW)
    await expect(session.submit({ kanjiId: 'otro', answer: 'hi' }, NOW)).rejects.toThrow('no coincide')
    await expect(session.submit({ kanjiId: kanji.id, answer: 'hi' }, new Date('invalid'))).rejects.toThrow(TypeError)
    await expect(session.next(new Date('invalid'))).rejects.toThrow(TypeError)
    expect(studyRepository.saveAnswerAndProgress).not.toHaveBeenCalled()
    expect(answerIdGenerator.next).not.toHaveBeenCalled()
    expect(catalog.getById).not.toHaveBeenCalled()
  })

  it.each([
    [null, 'command debe ser un objeto'],
    [{ kanjiId: '  ', answer: 'hi' }, 'command.kanjiId debe ser un string no vacío'],
    [{ kanjiId: 'nich-hi', answer: null }, 'command.answer debe ser un string'],
  ])('rechaza comandos inválidos antes de consultar o persistir', async (command, message) => {
    const kanji = createKanji()
    const { session, catalog, studyRepository, answerIdGenerator } = createSession([kanji])
    await session.start(NOW)

    await expect(session.submit(command as never, NOW)).rejects.toThrow(message)
    expect(catalog.getById).not.toHaveBeenCalled()
    expect(studyRepository.saveAnswerAndProgress).not.toHaveBeenCalled()
    expect(answerIdGenerator.next).not.toHaveBeenCalled()
  })

  it('valida el kanji recibido con el catálogo antes de persistir', async () => {
    const kanji = createKanji()
    const { session, catalog, studyRepository } = createSession([kanji])
    await session.start(NOW)
    vi.mocked(catalog.getById).mockResolvedValueOnce(undefined)

    await expect(session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)).rejects.toThrow('No se encontró')
    expect(studyRepository.saveAnswerAndProgress).not.toHaveBeenCalled()
  })

  it('usa catalog.list en next y devuelve null sin candidatos', async () => {
    const kanji = createKanji()
    const { session, catalog } = createSession([kanji])
    await session.start(NOW)
    vi.mocked(catalog.list).mockResolvedValueOnce([])

    await expect(session.next(NOW)).resolves.toBeNull()
    expect(catalog.list).toHaveBeenCalledTimes(2)
  })

  it('finaliza una sesión activa y descarta sólo el prompt sin responder', async () => {
    const kanji = createKanji()
    const progress = dueProgress(kanji.id, 'kana')
    const beforeProgress = structuredClone(progress)
    const { session, studyRepository, answerIdGenerator, progressRepository } = createSession([kanji], [progress])
    await session.start(NOW)

    await expect(session.end(new Date(NOW.getTime() + 1))).resolves.toEqual({
      state: 'completed', completedAt: NOW.getTime() + 1, activeKanjiId: kanji.id,
    })
    expect(studyRepository.saveAnswerAndProgress).not.toHaveBeenCalled()
    expect(answerIdGenerator.next).not.toHaveBeenCalled()
    expect(progress).toEqual(beforeProgress)
    expect(progressRepository.save).not.toHaveBeenCalled()
  })

  it('finaliza sin ejercicio activo y conserva los resultados ya persistidos', async () => {
    const kanji = createKanji()
    const { session, studyRepository } = createSession([kanji], [dueProgress(kanji.id, 'kana')])
    await session.start(NOW)
    await session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)

    await expect(session.end(new Date(NOW.getTime() + 2))).resolves.toEqual({
      state: 'completed', completedAt: NOW.getTime() + 2, activeKanjiId: null,
    })
    expect(studyRepository.saveAnswerAndProgress).toHaveBeenCalledOnce()
  })

  it('finaliza una sesión sin prompt y devuelve el mismo resultado al repetir end', async () => {
    const { session, studyRepository } = createSession([])
    const first = await session.end(NOW)
    const second = await session.end(new Date(NOW.getTime() + 1))

    expect(first).toEqual({ state: 'completed', completedAt: NOW.getTime(), activeKanjiId: null })
    expect(second).toBe(first)
    expect(studyRepository.saveAnswerAndProgress).not.toHaveBeenCalled()
  })

  it('rechaza end mientras submit está pendiente sin descartar el prompt', async () => {
    const kanji = createKanji()
    let finish: () => void = () => undefined
    const saveAnswerAndProgress = vi.fn(() => new Promise<void>((resolve) => { finish = resolve }))
    const { session } = createSession([kanji], [dueProgress(kanji.id, 'kana')], saveAnswerAndProgress)
    await session.start(NOW)
    const pendingSubmit = session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)
    await vi.waitFor(() => expect(saveAnswerAndProgress).toHaveBeenCalledOnce())

    await expect(session.end(new Date(NOW.getTime() + 1))).rejects.toBeInstanceOf(StudySessionBusyError)
    finish()
    await pendingSubmit
  })

  it('rechaza start, submit y next después de finalizar', async () => {
    const kanji = createKanji()
    const { session } = createSession([kanji])
    await session.end(NOW)

    await expect(session.start(NOW)).rejects.toBeInstanceOf(StudySessionCompletedError)
    await expect(session.submit({ kanjiId: kanji.id, answer: 'hi' }, NOW)).rejects.toBeInstanceOf(StudySessionCompletedError)
    await expect(session.next(NOW)).rejects.toBeInstanceOf(StudySessionCompletedError)
  })

  it('rechaza fechas inválidas al finalizar', async () => {
    const { session } = createSession([])

    await expect(session.end(new Date('invalid'))).rejects.toThrow(TypeError)
  })

  it('no usa Math.random', async () => {
    const random = vi.spyOn(Math, 'random')
    const { session } = createSession([createKanji()])
    await session.start(NOW)
    expect(random).not.toHaveBeenCalled()
    random.mockRestore()
  })
})

function createSession(
  kanji: readonly Kanji[],
  progress: readonly KanjiProgress[] = [],
  saveAnswerAndProgress = vi.fn(async () => undefined),
) {
  const catalog: KanjiCatalog = { list: vi.fn(async () => kanji), getById: vi.fn(async (id: string) => kanji.find((item) => item.id === id)) }
  const progressRepository: ProgressRepository = { getAll: vi.fn(async () => progress), get: vi.fn(async (id: string) => progress.find((item) => item.kanjiId === id)), save: vi.fn(async () => undefined) }
  const studyRepository = { saveAnswerAndProgress } as unknown as IndexedDbStudyRepository
  const baseReviewEngine = createReviewEngine()
  const reviewEngine = {
    selectNext: vi.fn(baseReviewEngine.selectNext),
    schedule: vi.fn(baseReviewEngine.schedule),
  }
  const answerIdGenerator = { next: vi.fn(defaultAnswerIdGenerator.next) }
  return { session: new DefaultStudySession({ catalog, progressRepository, studyRepository, reviewEngine, answerIdGenerator }), catalog, progressRepository, studyRepository, reviewEngine, answerIdGenerator }
}

function createKanji(id = 'nich-hi'): Kanji {
  return new Kanji({ id, character: '日', targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] }, meaningEs: { text: 'día' }, learningOrder: 1, priority: 50 })
}

function dueProgress(kanjiId: string, state: KanjiProgress['state']): KanjiProgress {
  return {
    ...createInitialProgress(kanjiId),
    state,
    lastReviewedAt: NOW.getTime() - 86_400_000,
    nextReviewAt: NOW.getTime(),
  }
}
