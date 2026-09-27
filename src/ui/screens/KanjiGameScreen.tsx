import * as React from 'react'
import type { GameStats } from '../../data/repositories/GameRepository'
import {
  advanceGame,
  createReadyGame,
  startGame,
  submitGameAnswer,
  toggleGamePause,
  type GameContent,
  type KanjiGameState,
} from '../../game/KanjiGameEngine'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import './KanjiGameScreen.css'

export type KanjiGameScreenProps = {
  pool: readonly GameContent[]
  stats: GameStats
  onGameOver: (game: KanjiGameState) => Promise<void> | void
  onBack: () => void
}

const navigation = [{ label: 'Modo juego', href: '#juego', current: true }] as const

/** Juego de velocidad que practica contenido ya aprendido sin modificar el SRS. */
export function KanjiGameScreen({ pool, stats, onGameOver, onBack }: KanjiGameScreenProps) {
  const [game, setGame] = React.useState(createReadyGame)
  const [answer, setAnswer] = React.useState('')
  const [saveError, setSaveError] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const reportedGame = React.useRef<number | null>(null)

  React.useEffect(() => {
    if (game.status !== 'running') return
    let animationFrame = 0
    let previous = performance.now()
    const frame = (now: number) => {
      // WebView puede reiniciar el origen temporal de requestAnimationFrame al
      // crear una partida nueva. Ese primer fotograma debe durar cero, no fallar.
      const delta = Math.max(0, now - previous)
      previous = now
      setGame((current) => advanceGame(current, delta, pool))
      animationFrame = requestAnimationFrame(frame)
    }
    animationFrame = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(animationFrame)
  }, [game.status, pool])

  React.useEffect(() => {
    if (game.status !== 'game-over' || reportedGame.current === game.sequence) return
    reportedGame.current = game.sequence
    Promise.resolve(onGameOver(game)).catch(() => setSaveError(true))
  }, [game, onGameOver])

  React.useEffect(() => {
    if (game.status === 'running') inputRef.current?.focus()
  }, [game.status])

  const begin = () => {
    reportedGame.current = null
    setSaveError(false)
    setAnswer('')
    setGame(startGame(pool))
  }
  const evaluate = (value: string, force = false) => {
    const next = submitGameAnswer(game, value, pool)
    if (next.hits > game.hits) {
      setAnswer('')
      setGame(next)
    } else if (force) {
      setGame(next)
    }
  }
  const changeAnswer = (value: string) => {
    setAnswer(value)
    evaluate(value)
  }

  if (pool.length === 0) {
    return (
      <AppShell title="Modo juego" navigationItems={navigation} hideNavigation>
        <section className="kanji-game__empty">
          <AxolotlMascot size="md" mood="encouraging" />
          <h2>Primero aprende algunos kanji</h2>
          <p>El juego solo utiliza kanji que ya viste y palabras compuestas que ya practicaste.</p>
          <PrimaryButton onClick={onBack}>Volver al inicio</PrimaryButton>
        </section>
      </AppShell>
    )
  }

  if (game.status === 'ready') {
    return (
      <AppShell title="Modo juego" navigationItems={navigation} hideNavigation>
        <section className="kanji-game__welcome">
          <AxolotlMascot size="lg" mood="celebrating" />
          <div>
            <p className="kanji-game__eyebrow">Agilidad de lectura</p>
            <h2>Escribe la lectura antes de que toque el agua</h2>
            <p>Disponibles: {pool.length} elementos aprendidos. Récord: {stats.highScore.toLocaleString('es-MX')} puntos.</p>
            <p>Los kanji individuales y las palabras compuestas aparecen mezclados, pero nunca se introduce contenido nuevo.</p>
          </div>
          <div className="kanji-game__welcome-actions">
            <PrimaryButton onClick={begin}>Comenzar partida</PrimaryButton>
            <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
          </div>
        </section>
      </AppShell>
    )
  }

  if (game.status === 'game-over') {
    return (
      <AppShell title="Fin de la partida" navigationItems={navigation} hideNavigation>
        <section className="kanji-game__summary">
          <AxolotlMascot size="md" mood="encouraging" />
          <h2>¡Buen entrenamiento!</h2>
          <dl>
            <div><dt>Puntuación</dt><dd>{game.score.toLocaleString('es-MX')}</dd></div>
            <div><dt>Aciertos</dt><dd>{game.hits}</dd></div>
            <div><dt>Escaparon</dt><dd>{game.misses}</dd></div>
            <div><dt>Mejor combo</dt><dd>{game.maxCombo}</dd></div>
          </dl>
          {saveError ? <p role="alert">No se pudo guardar el récord, pero puedes volver a jugar.</p> : null}
          <div className="kanji-game__welcome-actions">
            <PrimaryButton onClick={begin}>Jugar otra vez</PrimaryButton>
            <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
          </div>
        </section>
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Modo juego"
      navigationItems={navigation}
      hideNavigation
      headerActions={(
        <PrimaryButton className="kanji-game__pause" onClick={() => setGame((current) => toggleGamePause(current))}>
          {game.status === 'paused' ? 'Reanudar' : 'Pausa'}
        </PrimaryButton>
      )}
    >
      <section className="kanji-game" aria-label="Zona de juego">
        <div className="kanji-game__hud" aria-label="Marcador">
          <span>Puntos <strong>{game.score}</strong></span>
          <span>Combo <strong>{game.combo}</strong></span>
          <span aria-label={`${game.lives} vidas`}>Vidas <strong>{'♥'.repeat(game.lives)}{'♡'.repeat(3 - game.lives)}</strong></span>
        </div>

        <div className="kanji-game__sky" aria-live="off">
          <div className="kanji-game__cloud kanji-game__cloud--one" aria-hidden="true" />
          <div className="kanji-game__cloud kanji-game__cloud--two" aria-hidden="true" />
          {game.items.map((item) => (
            <article
              className={`kanji-game__falling kanji-game__falling--${item.kind}${game.status === 'paused' ? ' kanji-game__falling--paused' : ''}`}
              key={item.instanceId}
              style={{
                left: `${15 + item.lane * 23.333}%`,
                '--fall-duration': `${item.fallDurationMs * 0.92}ms`,
              } as React.CSSProperties & { '--fall-duration': string }}
              aria-label={`${item.kind === 'kanji' ? 'Kanji' : 'Palabra compuesta'} ${item.display}`}
            >
              <span lang="ja">{item.display}</span>
              <small>{item.kind === 'kanji' ? 'Kanji' : 'Compuesto'}</small>
            </article>
          ))}
          <div className="kanji-game__water" aria-hidden="true" />
          {game.status === 'paused' ? <div className="kanji-game__paused" role="status">Partida en pausa</div> : null}
        </div>

        <form className="kanji-game__controls" onSubmit={(event) => { event.preventDefault(); evaluate(answer, true) }}>
          <label htmlFor="kanji-game-answer">Escribe la lectura en romaji</label>
          <input
            ref={inputRef}
            id="kanji-game-answer"
            value={answer}
            onChange={(event) => changeAnswer(event.target.value)}
            disabled={game.status === 'paused'}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
          />
          <PrimaryButton type="submit" disabled={game.status === 'paused' || answer.trim().length === 0}>Responder</PrimaryButton>
          <PrimaryButton className="study-home-button" onClick={onBack}>Volver al inicio</PrimaryButton>
          <p className="kanji-game__feedback" role="status">
            {game.feedback === 'correct' ? '¡Correcto!' : game.feedback === 'incorrect' ? 'Esa lectura no coincide.' : '\u00a0'}
          </p>
        </form>
      </section>
    </AppShell>
  )
}
