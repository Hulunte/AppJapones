# Arquitectura base

## Propósito y límites

La aplicación es una PWA web mobile-first construida con TypeScript, React y
Vite. Esta arquitectura separa los datos lingüísticos de kanji, el progreso
local del usuario, las reglas de aprendizaje y la interfaz. Se mantiene dentro
del stack definido en [TECH-STACK.md](TECH-STACK.md): no hay backend,
autenticación, sincronización ni servicios externos.

La lógica de aprendizaje es código TypeScript independiente de React y del
DOM. Puede probarse con Vitest mediante datos y repositorios en memoria; React
solo presenta los estados y eventos que expone el controlador de sesión.

## Estructura definitiva

```text
src/
  main.tsx                         Composición de adaptadores y montaje React.
  domain/
    kanji.ts                       Entidad Kanji y lectura objetivo.
    progress.ts                    KanjiProgress, LearningState y AnswerRecord.
    rules/                         Reglas puras de validación y normalización.
    contracts.ts                   Puertos que consumen datos y aprendizaje.
  data/
    kanji/                         Conjunto estático validado de kanji.
    indexeddb/                     Apertura, esquema y adaptadores IndexedDB.
    repositories/                  Implementaciones de los contratos de dominio.
  learning/
    selection.ts                   Priorización de nuevos y repasos pendientes.
    scheduling.ts                  Cálculo de intervalos y próximas revisiones.
    transitions.ts                 Transiciones entre estados de aprendizaje.
    study-session.ts               Orquestación de una sesión y fachada para UI.
    types.ts                       StudyPrompt, StudyResult y comandos de sesión.
  ui/
    App.tsx                        Raíz visual de la aplicación.
    navigation/                    Navegación y estado de pantalla de React.
    screens/                       Pantallas de exposición, ejercicio y progreso.
    components/                    Componentes visuales reutilizables.
    hooks/                         Adaptadores React para StudySession.
```

Las carpetas se materializarán con los archivos de las tareas que implementen
cada responsabilidad. No se mezcla código de presentación en `domain/`,
`data/` ni `learning/`.

## Dominio (`src/domain/`)

Contiene las entidades y las reglas que no dependen de almacenamiento ni UI:

- `Kanji`: identificador estable, carácter, lectura objetivo, significado en
  español y metadatos de prioridad.
- `KanjiProgress`: estado, contadores de aciertos y errores, rachas, fecha de
  última revisión y de próxima revisión.
- `AnswerRecord`: intento, respuesta normalizada, resultado, instante y estado
  de aprendizaje asociado.
- `LearningState`: `new`, `learningWithKana`, `learningWithoutRomaji` y
  `review`.
- Reglas puras para validar datos y normalizar/comparar romaji únicamente con
  las equivalencias explícitas del modelo.

`contracts.ts` define los puertos que aíslan el dominio y el motor de los
detalles de datos:

```ts
export interface KanjiCatalog {
  list(): Promise<readonly Kanji[]>
  getById(kanjiId: string): Promise<Kanji | undefined>
}

export interface ProgressRepository {
  getAll(): Promise<readonly KanjiProgress[]>
  get(kanjiId: string): Promise<KanjiProgress | undefined>
  save(progress: KanjiProgress): Promise<void>
}

export interface AnswerHistoryRepository {
  append(record: AnswerRecord): Promise<void>
}
```

Estas interfaces usan solo tipos de `domain/`; no contienen tipos de React,
`IDBDatabase`, eventos de navegador ni componentes.

## Datos y persistencia (`src/data/`)

`data/kanji/` contiene el catálogo estático empaquetado con la PWA. Sus datos
se validan y se adaptan a `KanjiCatalog`; no se descargan durante el uso de la
aplicación. `data/repositories/` implementa `KanjiCatalog`,
`ProgressRepository` y `AnswerHistoryRepository`. `data/indexeddb/` concentra
la API nativa de IndexedDB y es el único lugar que conoce transacciones,
object stores o eventos `upgradeneeded`.

El progreso se persiste concretamente en IndexedDB con la base `app-japones`,
versión inicial `1`:

| Object store | Clave | Registros | Índices |
| --- | --- | --- | --- |
| `kanjiProgress` | `kanjiId` | `KanjiProgress` serializado | `nextReviewAt`, `learningState` |
| `answerHistory` | `id` autogenerado | `AnswerRecord` serializado | `kanjiId`, `answeredAt` |
| `appSettings` | `key` | Preferencias locales no sensibles | Ninguno |

Al iniciar una sesión, el repositorio carga el catálogo estático y todos los
progresos. Al registrar una respuesta o iniciar un kanji, una transacción
`readwrite` guarda el `KanjiProgress` actualizado y, si hubo respuesta,
agrega su `AnswerRecord`; así el avance queda disponible tras cerrar y volver
a abrir la PWA. Las futuras migraciones incrementarán la versión y actualizarán
el esquema dentro de `upgradeneeded`, preservando los datos compatibles.

## Motor de aprendizaje (`src/learning/`)

El motor recibe entidades de dominio y los contratos anteriores por inyección
de dependencias. `selection.ts`, `scheduling.ts` y `transitions.ts` son
funciones puras y deterministas: seleccionan el siguiente kanji, calculan el
repaso y actualizan el estado a partir de la respuesta, el progreso y un
`now` proporcionado por el llamador.

`study-session.ts` coordina lectura, reglas y persistencia, y publica el único
contrato que necesita la interfaz:

```ts
export interface StudySession {
  start(now: Date): Promise<StudyPrompt | null>
  submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult>
  next(now: Date): Promise<StudyPrompt | null>
}
```

`StudyPrompt` indica el kanji, el estado y qué ayudas puede mostrar; no es un
componente. `StudyResult` contiene el resultado y la información permitida tras
responder. `SubmitAnswerCommand` contiene `kanjiId` y el texto introducido. El
motor usa `KanjiCatalog`, `ProgressRepository` y `AnswerHistoryRepository`,
pero nunca importa desde `src/data/` ni `src/ui/`.

## Interfaz (`src/ui/`)

La UI implementa pantallas de primera exposición, ejercicio con kana,
ejercicio sin ayudas, resultado y resumen de progreso. `navigation/` decide
qué pantalla React renderizar; inicialmente puede ser un estado de navegación
interno, sin añadir una librería de rutas. `components/` se limita a
presentación y accesibilidad, mientras que `hooks/` transforma llamadas y
estados de `StudySession` en estado de React.

La UI solicita `start`, `submit` y `next` a `StudySession`; no consulta
IndexedDB, no elige kanji, no programa repasos ni modifica contadores por su
cuenta. Puede decidir el foco, el texto y la navegación visual, pero la
selección y las transiciones permanecen en `learning/`.

## Dirección de dependencias e integración

```text
domain  <---  data (implementa repositorios)
   ^
   |          learning (consume contratos y reglas de dominio)
   +------------------+
                      |
                      v
                    ui (consume StudySession)

main.tsx compone: catálogo + repositorios IndexedDB -> StudySession -> App
```

`main.tsx` es el punto de composición: crea las implementaciones de `data/`,
las inyecta en `StudySession` y pasa esa fachada a `ui/App.tsx`. Por tanto,
`data/` no importa componentes, `learning/` no depende de implementaciones de
datos ni de React y `ui/` no depende de IndexedDB. Este límite permite probar
el motor con dobles de los repositorios y conservar la lógica de aprendizaje
independiente de cualquier componente visual.
