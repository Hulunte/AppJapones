# TASKS.md

## Reglas generales del proyecto

- Cada tarea debe modificar únicamente los archivos necesarios para cumplir su objetivo.
- Antes de implementar una tarea, inspecciona la estructura actual del proyecto y reutiliza las convenciones existentes.
- No introduzcas frameworks, librerías, servicios externos o dependencias nuevas si no son necesarios para la tarea.
- No inventes datos lingüísticos de kanji. Los datos de kanji, lecturas y significados deben provenir de una fuente definida por el proyecto.
- No implementes características pertenecientes a tareas posteriores.
- Toda tarea debe dejar el proyecto en un estado funcional.
- Ejecuta las pruebas, validaciones, lint y/o typecheck disponibles después de cada cambio relevante.
- Si una tarea no puede completarse sin tomar una decisión arquitectónica no especificada, detén la implementación y documenta el bloqueo en lugar de inventar una solución.
- No elimines funcionalidad existente para completar una tarea.
- No modifiques `TASKS.md` para marcar tareas como completadas; el controlador gestiona el estado de las tareas.

## Decisiones concretas obligatorias del MVP

- Lenguaje: TypeScript.
- Interfaz: React.
- Build: Vite.
- Pruebas: Vitest.
- Persistencia: IndexedDB mediante una capa en `src/data/`.
- Entidad de kanji: `src/domain/kanji/Kanji.ts`.
- Progreso: `src/domain/progress/KanjiProgress.ts`.
- Estados válidos: `"new"`, `"kana"`, `"no-kana"` y `"review"`.
- Motor de aprendizaje: `src/learning/`.
- Sesión de estudio: `src/learning/StudySession.ts`.
- Pantallas y componentes: `src/ui/`.
- Pruebas unitarias: junto al módulo probado con extensión `.test.ts`.
- Pruebas de integración: `src/**/*.integration.test.ts`.
- Fuente de datos: documentar proveedor, URL, licencia y fecha de consulta en `docs/DATA-SOURCE.md`.
- Datos iniciales: `src/data/kanji.initial.json`.
- Cada registro inicial debe contener:
  - `id`: string estable.
  - `character`: string no vacío.
  - `targetReading`: string no vacío.
  - `meaningEs`: string no vacío.
  - `learningOrder`: entero positivo.
  - `priority`: entero de 0 a 100.
- Orden de kanji: `priority` descendente, `learningOrder` ascendente e `id` ascendente.
- Persistencia IndexedDB:
  - base: `app-japones`;
  - versión inicial: `1`;
  - stores: `kanjiProgress`, `answerHistory` y `appSettings`.
- Dominio: un kanji se considera dominado después de 3 respuestas correctas consecutivas en estado `"no-kana"`.
- Intervalo inicial: 1 día.
- Tras un acierto: multiplicar el intervalo por 2, con máximo de 30 días.
- Tras un error: establecer el intervalo en 1 día y reiniciar la racha correcta.
- “Repaso pendiente”: `nextReviewAt <= Date.now()`.
- La selección debe seguir la política vigente de `docs/LEARNING-ORDER.md`.
- Si la política mezcla kanji pseudoaleatoriamente, debe recibir un generador
  pseudoaleatorio inyectable: la misma semilla y el mismo estado producen el
  mismo resultado; no llamar directamente a `Math.random()`.
- La primera exposición no cuenta como respuesta correcta ni incorrecta.

## Fase 0: reconocimiento y arquitectura

- [x] Analizar la estructura actual del proyecto
      Objetivo: identificar el framework, lenguaje, sistema de navegación, almacenamiento, pruebas, configuración y estructura de carpetas existentes.
      Regla: no realizar cambios funcionales en esta tarea; utilizar únicamente las tecnologías ya presentes en el proyecto.
      Entregable: crear o actualizar el archivo `docs/ARCHITECTURE.md` en formato Markdown.
      Contenido mínimo: framework, estructura de carpetas, navegación, almacenamiento, pruebas y ubicación prevista de dominio, datos, lógica de aprendizaje e interfaz.
      Validación: comprobar que `docs/ARCHITECTURE.md` exista y contenga todas esas secciones.
- [x] Definir la plataforma y tecnologías del MVP
      Objetivo: establecer el stack técnico concreto de la aplicación.
      Decisión obligatoria: implementar una aplicación web mobile-first, ejecutable en navegador y preparada para instalarse como PWA.
      Stack obligatorio: - TypeScript. - React. - Vite. - Vitest para pruebas. - Persistencia local mediante IndexedDB.
      Entregable: crear `docs/TECH-STACK.md` en formato Markdown.
      Contenido mínimo: justificación de la plataforma web mobile-first, versiones utilizadas, estructura inicial, comandos de desarrollo, build y pruebas, y esquema de persistencia en IndexedDB.
      Restricciones: - no introducir backend; - no introducir autenticación; - no usar servicios externos; - no usar otra plataforma o framework; - la aplicación debe funcionar sin conexión después de cargar sus recursos.
      Validación: comprobar que el proyecto pueda instalar dependencias, iniciar el servidor de desarrollo, ejecutar pruebas y generar un build de producción.
- [x] Definir la arquitectura base de la aplicación
      Objetivo: establecer una separación clara entre datos de kanji, progreso del usuario, motor de aprendizaje y UI.
      Entregable: actualizar `docs/ARCHITECTURE.md` con las carpetas e interfaces definitivas de cada capa.
      Contenido mínimo: - `src/domain/`: entidades y reglas de dominio. - `src/data/`: datos de kanji y persistencia. - `src/learning/`: selección, repasos y transiciones. - `src/ui/`: pantallas, componentes y navegación. - interfaces entre dominio, datos, aprendizaje e interfaz. - mecanismo concreto de persistencia del progreso.
      Regla: mantener compatibilidad con el stack documentado en `docs/TECH-STACK.md` y no introducir backend ni autenticación.
      Dependencia: completar primero "Definir la plataforma y tecnologías del MVP".
      Validación: comprobar que las carpetas, interfaces y mecanismo de persistencia estén documentados y que la lógica de aprendizaje no dependa directamente de componentes visuales.

## Fase 1: modelo de datos de kanji

- [x] Crear el modelo de kanji individual
      Objetivo: crear la entidad TypeScript que represente un kanji individual.
      Ubicación: `src/domain/kanji/Kanji.ts`.
      Campos obligatorios: - `id`: identificador estable no vacío de tipo `string`. - `character`: carácter kanji no vacío de tipo `string`. - `targetReading`: lectura objetivo no vacía de tipo `string`. - `meaningEs`: significado principal no vacío de tipo `string`. - `learningOrder`: entero positivo único de tipo `number`; determina el orden inicial ascendente. - `priority`: entero entre 0 y 100 de tipo `number`; valores mayores se estudian antes cuando `learningOrder` sea igual.
      Reglas de ordenación: - ordenar primero por `priority` descendente; - usar `learningOrder` ascendente como desempate; - usar `id` ascendente como desempate final; - el resultado debe ser determinista.
      Regla: el modelo puede conservar información adicional sobre lecturas para uso futuro, pero la interfaz MVP no debe mostrar categorías on'yomi/kun'yomi.
      Validación: crear pruebas de creación, validación y serialización/deserialización, incluyendo valores inválidos y dos registros con el mismo orden.

- [x] Crear el modelo de lectura objetivo
      Objetivo: representar la lectura que el usuario debe recordar mediante un objeto de valor inmutable.
      Ubicación: `src/domain/kanji/TargetReading.ts`.
      Integración: `Kanji.targetReading` debe utilizar el tipo `TargetReading` y no un `string` simple.
      Campos obligatorios: - `romaji`: lectura canónica que se mostrará y validará. - `kana`: lectura en kana asociada. - `acceptedEquivalents`: lista de variantes de romaji aceptadas explícitamente.
      Reglas: - todos los campos son cadenas no vacías, excepto `acceptedEquivalents`, que puede estar vacío; - las equivalencias deben declararse por registro y no inferirse automáticamente; - no se aceptan aproximaciones ni correcciones automáticas; - `romaji` y cada equivalencia deben normalizarse ignorando mayúsculas/minúsculas y espacios laterales; - no se permite duplicar la lectura canónica dentro de `acceptedEquivalents`.
      Validación: crear `src/domain/kanji/TargetReading.test.ts` con pruebas de creación, validación, serialización/deserialización y equivalencias configurables.

- [x] Implementar normalización de respuestas en romaji
      Objetivo: normalizar la respuesta escrita por el usuario antes de compararla con la lectura objetivo.
      Reglas: ignorar mayúsculas/minúsculas y espacios innecesarios; permitir únicamente equivalencias de romaji que estén explícitamente configuradas por el modelo de datos.
      Regla: no aceptar respuestas aproximadas ni realizar correcciones automáticas que conviertan una respuesta incorrecta en correcta.
      Validación: crear pruebas para respuestas correctas, diferencias de mayúsculas, espacios y respuestas incorrectas.

- [x] Crear el modelo de significado en español
      Objetivo: representar el significado principal en español mediante un objeto de valor inmutable.
      Ubicación: `src/domain/kanji/MeaningEs.ts`.
      Integración: `Kanji.meaningEs` debe utilizar el tipo `MeaningEs` y no un `string` simple.
      Campo obligatorio: - `text`: significado principal en español de tipo `string`.
      Reglas de validación: - `text` no puede estar vacío después de aplicar `trim`; - debe almacenarse sin espacios laterales; - debe tener entre 1 y 200 caracteres; - no debe contener saltos de línea; - no debe contener ninguno de estos marcadores reservados, ignorando mayúsculas/minúsculas:
      `TODO`, `TBD`, `UNKNOWN`, `N/A`, `PLACEHOLDER`, `TEST`, `FIXME`; - el modelo representa un único significado principal, no una lista de traducciones; - la procedencia y validez lingüística del texto se comprobarán en la tarea de fuente e importación de datos, no mediante heurísticas del modelo.

- [x] Documentar la política de prioridad de kanji
      Objetivo: documentar cómo se calculan y utilizan `priority` y `learningOrder` sin añadir nuevos campos al modelo `Kanji`.
      Entregable: crear `docs/LEARNING-ORDER.md` en formato Markdown.
      Reglas obligatorias: - `priority` es un entero manual entre 0 y 100; - valores mayores de `priority` se estudian primero; - `learningOrder` es un entero positivo único asignado por el conjunto de datos; - el orden final es `priority` descendente, `learningOrder` ascendente e `id` ascendente; - no existe una escala de dificultad separada en el MVP; - no se calculará prioridad automáticamente; - la fuente de los valores debe ser el archivo de datos validado del proyecto.
      Validación: comprobar que `docs/LEARNING-ORDER.md` documente la escala, la fuente, el algoritmo de ordenación y un ejemplo reproducible.

## Fase 2: datos iniciales

- [x] Definir la fuente de datos lingüísticos
      Objetivo: seleccionar una fuente concreta para kanji, lecturas kana y significados en español.
      Entregable: crear `docs/DATA-SOURCE.md`.
      Contenido mínimo: proveedor, URL, licencia, fecha de consulta, campos importados y procedimiento de importación.
      Regla: no incorporar datos al proyecto hasta documentar que la licencia permite su uso.
      Validación: revisar que la fuente, licencia y procedimiento estén documentados.

- [x] Crear el conjunto inicial de kanji
      Objetivo: crear `src/data/kanji.initial.json` con exactamente estos 10 caracteres:
      Caracteres obligatorios, expresados por punto de código Unicode: - `U+65E5` (日) - `U+6708` (月) - `U+706B` (火) - `U+6C34` (水) - `U+6728` (木) - `U+91D1` (金) - `U+571F` (土) - `U+4EBA` (人) - `U+5927` (大) - `U+5C0F` (小)

      Regla: importar exactamente el carácter correspondiente a cada punto de código desde KANJIDIC2; no utilizar `?` ni sustitutos.

      Fuente obligatoria: utilizar únicamente KANJIDIC2, documentado en `docs/DATA-SOURCE.md`.

      Regla de lectura:
        - seleccionar una única lectura objetivo japonesa por carácter;
        - preferir la primera lectura kun registrada por KANJIDIC2;
        - si no existe una lectura kun, utilizar la primera lectura on registrada;
        - conservar la lectura kana original de la fuente;
        - no inventar lecturas ni significados.

      Formato obligatorio de cada registro:
        - `id`: identificador estable;
        - `character`: uno de los 10 caracteres indicados;
        - `targetReading`: objeto conforme al modelo `TargetReading`;
        - `meaningEs`: objeto conforme al modelo `MeaningEs`;
        - `learningOrder`: entero del 1 al 10, sin repetir;
        - `priority`: entero entre 0 y 100.
      Regla de transliteración kana→romaji:
        - utilizar Hepburn modificado;
        - `し` → `shi`;
        - `ち` → `chi`;
        - `つ` → `tsu`;
        - `ふ` → `fu`;
        - `じ` y `ぢ` → `ji`;
        - `ず` y `づ` → `zu`;
        - `ん` → `n`;
        - `っ` duplica la consonante siguiente;
        - las vocales largas se escriben según la lectura canónica definida por el registro;
        - no aplicar transliteración automática durante esta tarea;
        - cada registro debe declarar explícitamente `targetReading.romaji`;
        - `acceptedEquivalents` debe ser una lista explícita por registro y puede estar vacía;
        - no aceptar variantes no incluidas en `acceptedEquivalents`.
      Validación: comprobar que cada registro tenga kana, romaji y equivalencias explícitas, y que la comparación utilice únicamente esos valores.
      Asignación del orden:
        - `learningOrder` debe seguir el orden de la lista indicada;
        - todos los registros deben tener `priority: 50`.

      Entregable adicional: documentar en `docs/DATA-SOURCE.md` los identificadores o registros de KANJIDIC2 utilizados.

      Validación:
        - comprobar que existan exactamente 10 registros;
        - comprobar que no haya caracteres repetidos;
        - comprobar que todos cumplan los modelos `Kanji`, `TargetReading` y `MeaningEs`;
        - no crear todavía un validador general; esa corresponde a una tarea posterior.

- [x] Crear el sistema de importación y validación de kanji
      Objetivo: validar cualquier conjunto de registros antes de incorporarlo a la aplicación.
      Archivos obligatorios: - `src/data/kanji/KanjiDataValidator.ts` - `src/data/kanji/KanjiDataImporter.ts` - `src/data/kanji/KanjiDataValidator.test.ts` - `src/data/kanji/KanjiDataImporter.test.ts`

      Entrada: un valor `unknown` que debe tener la forma `KanjiRecord[]`.

      API obligatoria:
        - `validateKanjiRecords(input: unknown): ValidationResult`
        - `importKanjiRecords(input: unknown): Kanji[]`
      Contrato exacto de `KanjiRecord`:

      ```typescript
      type KanjiRecord = {
        id: string;
        character: string;
        targetReading: {
          kana: string;
          romaji: string;
          acceptedEquivalents: string[];
        };
        meaningEs: {
          text: string;
        };
        learningOrder: number;
        priority: number;
      };
      ```

      Mapeo obligatorio de errores:

        - raíz que no sea un arreglo:
          `index: -1`, `field: "$"`, `code: "INVALID_ROOT"`;
        - campo ausente:
          `field` con su ruta exacta y `code: "MISSING_FIELD"`;
        - tipo incorrecto:
          `field` con su ruta exacta y `code: "INVALID_TYPE"`;
        - cadena vacía o solo espacios:
          `field` con su ruta exacta y `code: "EMPTY_VALUE"`;
        - `id` repetido:
          `field: "id"`, `code: "DUPLICATE_ID"`;
        - `character` repetido:
          `field: "character"`, `code: "DUPLICATE_CHARACTER"`;
        - `priority` que no sea entero entre 0 y 100:
          `field: "priority"`, `code: "INVALID_PRIORITY"`;
        - `learningOrder` que no sea entero positivo:
          `field: "learningOrder"`, `code: "INVALID_LEARNING_ORDER"`;
        - `targetReading` inválido o con campos inválidos:
          `field` con la ruta concreta, por ejemplo `"targetReading.kana"`,
          `"targetReading.romaji"` o `"targetReading.acceptedEquivalents"`,
          y `code: "INVALID_TARGET_READING"`;
        - `meaningEs` inválido o con `text` inválido:
          `field: "meaningEs"` o `"meaningEs.text"`,
          y `code: "INVALID_MEANING"`.

      Regla: `index` debe corresponder siempre al índice cero-based del registro inválido.
      Esquema de `ValidationResult`:
        - `valid: boolean`
        - `errors: ValidationError[]`

      Esquema de `ValidationError`:
        - `index: number`
        - `field: string`
        - `code: string`
        - `message: string`

      Códigos de error obligatorios:
        - `INVALID_ROOT`
        - `MISSING_FIELD`
        - `INVALID_TYPE`
        - `EMPTY_VALUE`
        - `DUPLICATE_ID`
        - `DUPLICATE_CHARACTER`
        - `INVALID_PRIORITY`
        - `INVALID_LEARNING_ORDER`
        - `INVALID_TARGET_READING`
        - `INVALID_MEANING`

      Reglas:
        - validar todos los registros, no detenerse en el primer error;
        - `validateKanjiRecords` nunca debe lanzar excepciones por datos inválidos;
        - `importKanjiRecords` debe lanzar `KanjiDataImportError` cuando `valid` sea `false`;
        - `KanjiDataImportError.errors` debe contener exactamente los `ValidationError` detectados;
        - los mensajes deben indicar índice, campo, código y causa;
        - no introducir dependencias externas;
        - no ordenar ni modificar los registros válidos durante la importación.

      Validación:
        - probar entrada válida;
        - probar raíz que no sea un arreglo;
        - probar campos ausentes, tipos incorrectos, valores vacíos, duplicados y rangos inválidos;
        - comprobar que se acumulen todos los errores;
        - comprobar que una entrada válida produzca instancias aceptadas por `Kanji`, `TargetReading` y `MeaningEs`.

- [x] Implementar el orden inicial de aprendizaje
      Objetivo: ordenar los kanji nuevos según la política documentada en `docs/LEARNING-ORDER.md`.
      Ubicación: `src/learning/orderInitialKanji.ts`.
      API obligatoria: - `orderInitialKanji(kanji: readonly Kanji[]): Kanji[]`
      Reglas de entrada: - recibir únicamente entidades `Kanji` ya validadas; - aceptar un arreglo vacío; - no modificar el arreglo recibido ni sus elementos.
      Reglas de salida: - devolver una nueva lista; - ordenar por `priority` descendente; - usar `learningOrder` ascendente como segundo criterio; - usar `id` ascendente como criterio final; - conservar exactamente los mismos elementos, sin duplicar ni eliminar registros.
      Validación: - probar arreglo vacío; - probar un solo kanji; - probar prioridades distintas; - probar empates de prioridad resueltos por `learningOrder`; - probar empates completos resueltos por `id`; - comprobar que la entrada original no se modifique; - comprobar que el resultado sea determinista.

## Fase 3: progreso individual del usuario

- [x] Crear el modelo de progreso de kanji
      Objetivo: crear el modelo inmutable que representa el progreso de una unidad de kanji y su repositorio persistente.

      Archivos obligatorios:
        - `src/domain/progress/KanjiProgress.ts`
        - `src/domain/progress/KanjiProgress.test.ts`
        - `src/data/repositories/ProgressRepository.ts`
        - `src/data/repositories/IndexedDbProgressRepository.ts`
        - `src/data/repositories/IndexedDbProgressRepository.test.ts`

      Tipo obligatorio:

      ```typescript
      type KanjiProgress = {
        kanjiId: string;
        state: "new" | "kana" | "no-kana" | "review";
        correctCount: number;
        incorrectCount: number;
        correctStreak: number;
        incorrectStreak: number;
        lastReviewedAt: number | null;
        nextReviewAt: number | null;
      };
      ```

      Formato de fechas:
        - utilizar timestamps Unix en milisegundos (`number`);
        - `null` significa que el kanji todavía no ha sido revisado;
        - no utilizar fechas formateadas como texto dentro del modelo.

      Valores iniciales:
        - `state: "new"`;
        - `correctCount: 0`;
        - `incorrectCount: 0`;
        - `correctStreak: 0`;
        - `incorrectStreak: 0`;
        - `lastReviewedAt: null`;
        - `nextReviewAt: null`.

      API del modelo:
        - `createInitialProgress(kanjiId: string): KanjiProgress`;
        - `serializeProgress(progress: KanjiProgress): unknown`;
        - `deserializeProgress(input: unknown): KanjiProgress`.

      Reglas del modelo:
        - `kanjiId` no puede estar vacío;
        - los contadores deben ser enteros mayores o iguales a `0`;
        - las rachas deben ser enteros mayores o iguales a `0`;
        - `nextReviewAt` no puede ser menor que `lastReviewedAt` cuando ambos no sean `null`;
        - las operaciones deben devolver nuevos objetos;
        - no se debe mutar el objeto original;
        - no implementar todavía el algoritmo de intervalos ni las transiciones de aprendizaje;
        - esas reglas pertenecen a tareas posteriores.

      Contrato único de `ProgressRepository`:

      ```typescript
      interface ProgressRepository {
        getAll(): Promise<readonly KanjiProgress[]>;
        get(kanjiId: string): Promise<KanjiProgress | undefined>;
        save(progress: KanjiProgress): Promise<void>;
      }
      ```

      Reglas del repositorio:
        - `getAll()` devuelve siempre un arreglo de solo lectura;
        - `get()` devuelve `undefined` cuando no existe el registro;
        - `get()` nunca devuelve `null`;
        - `save()` crea o reemplaza el registro usando `kanjiId` como clave;
        - no existe `delete()`;
        - no existe `list()`;
        - la implementación concreta debe estar en `src/data/repositories/IndexedDbProgressRepository.ts`;
        - utilizar la base IndexedDB `app-japones`;
        - utilizar la versión y el object store `kanjiProgress` definidos en `docs/TECH-STACK.md`;
        - el dominio no puede importar APIs de IndexedDB;
        - el repositorio debe serializar y deserializar mediante las funciones del modelo.

      Validación:
        - probar la creación con valores iniciales;
        - probar validación de `kanjiId`, contadores, rachas y timestamps;
        - probar serialización y deserialización;
        - probar `getAll()` con el store vacío;
        - probar `getAll()` con varios registros;
        - probar `get()` para un registro existente;
        - probar `get()` para un registro inexistente y comprobar que devuelve `undefined`;
        - probar `save()` y posterior lectura;
        - comprobar que la implementación coincide exactamente con `ProgressRepository`;
        - comprobar que ningún método muta el objeto original.

- [x] Definir los estados de aprendizaje
      Objetivo: implementar las transiciones entre `"new"`, `"kana"`, `"no-kana"` y `"review"`.
      Transiciones: - `new` → `kana` al completar la primera exposición. - `kana` → `no-kana` después de 2 aciertos consecutivos. - `no-kana` → `review` después de 3 aciertos consecutivos. - cualquier estado → `kana` después de un error.
      Validación: pruebas para cada transición y cada caso de error.

- [x] Implementar la transición de primera exposición a aprendizaje con kana
      Objetivo: registrar que un kanji nuevo fue presentado por primera vez y persistir la transición `new` → `kana`.

      Archivos obligatorios:
        - `src/learning/startFirstExposure.ts`
        - `src/learning/startFirstExposure.test.ts`

      API obligatoria:

      ```typescript
      startFirstExposure(
        kanjiId: string,
        now: number,
        repository: ProgressRepository
      ): Promise<KanjiProgress>
      ```

      Reglas:
        - cargar el progreso mediante `repository.get(kanjiId)`;
        - si no existe, crear el progreso inicial con `createInitialProgress(kanjiId)`;
        - aceptar únicamente un progreso cuyo estado actual sea `"new"`;
        - cambiar el estado a `"kana"`;
        - conservar todos los contadores y rachas sin incrementarlos;
        - establecer `lastReviewedAt` y `nextReviewAt` en `null`;
        - guardar el resultado mediante `repository.save(progress)`;
        - devolver el progreso actualizado;
        - no importar React ni APIs directas de IndexedDB;
        - si el estado ya es `"kana"`, `"no-kana"` o `"review"`, lanzar un error de dominio sin guardar cambios;
        - si `kanjiId` está vacío, lanzar un error de validación.

      Integración con UI:
        - la UI debe invocar únicamente `startFirstExposure`;
        - la UI no debe modificar directamente `KanjiProgress`;
        - la pantalla de primera exposición debe llamar esta API al iniciar la exposición o al pulsar “Continuar”;
        - la siguiente tarea definirá la pantalla concreta.

      Validación:
        - probar creación de progreso inexistente;
        - probar transición de `"new"` a `"kana"`;
        - comprobar que los contadores no cambien;
        - comprobar que `repository.save()` reciba el progreso actualizado;
        - probar estados ya iniciados y `kanjiId` vacío;
        - comprobar que el repositorio no se invoque cuando la validación falla.

- [x] Implementar la transición de aprendizaje con kana a recuperación sin kana
      Objetivo: persistir la transición `kana` → `no-kana` cuando el progreso cumpla la regla de aprendizaje definida.

      Archivos obligatorios:
        - `src/learning/promoteToNoKana.ts`
        - `src/learning/promoteToNoKana.test.ts`

      API obligatoria:

      ```typescript
      promoteToNoKana(
        kanjiId: string,
        now: number,
        repository: ProgressRepository
      ): Promise<KanjiProgress>
      ```

      Condición de transición:
        - el progreso debe existir;
        - el estado actual debe ser `"kana"`;
        - `correctStreak` debe ser mayor o igual a `2`;
        - solo entonces cambiar el estado a `"no-kana"`.

      Reglas de persistencia:
        - cargar mediante `repository.get(kanjiId)`;
        - conservar todos los contadores y rachas;
        - conservar `lastReviewedAt` y `nextReviewAt`;
        - guardar únicamente después de una transición válida mediante `repository.save()`;
        - devolver el progreso actualizado;
        - no mutar el progreso original.

      Errores:
        - lanzar error si `kanjiId` está vacío;
        - lanzar error si el progreso no existe;
        - lanzar error si el estado no es `"kana"`;
        - lanzar error si `correctStreak < 2`;
        - no guardar cambios cuando la transición sea inválida.

      Alcance:
        - esta tarea solo implementa la transición de dominio y su persistencia;
        - no crea pantallas ni componentes React;
        - no oculta kana ni romaji;
        - la tarea posterior `Crear ejercicio de kanji sin kana` será responsable de ocultar esas ayudas en la UI.

      Validación:
        - probar una transición válida con dos aciertos consecutivos;
        - probar estado distinto de `"kana"`;
        - probar racha menor que `2`;
        - probar kanji inexistente y `kanjiId` vacío;
        - comprobar que los datos se persistan solo en el caso válido;
        - comprobar que el progreso original no se mute.

## Fase 4: motor de repasos adaptativos

- [x] Crear el registro de resultado de una respuesta
      Objetivo: registrar cada intento de respuesta y persistirlo atómicamente junto con el progreso actualizado.

      Archivos obligatorios:
        - `src/domain/answers/AnswerRecord.ts`
        - `src/domain/answers/AnswerRecord.test.ts`
        - `src/data/repositories/AnswerHistoryRepository.ts`
        - `src/data/repositories/IndexedDbStudyRepository.ts`
        - `src/data/repositories/IndexedDbStudyRepository.test.ts`

      Esquema obligatorio de `AnswerRecord`:

      ```typescript
      type AnswerRecord = {
        id: string;
        kanjiId: string;
        submittedAnswer: string;
        isCorrect: boolean;
        answeredAt: number;
        learningState: "new" | "kana" | "no-kana" | "review";
      };
      ```

      Reglas de validación:
        - `id` y `kanjiId` son cadenas no vacías;
        - `submittedAnswer` se almacena con `trim`, pero puede ser vacío;
        - `isCorrect` debe ser booleano;
        - `answeredAt` debe ser un timestamp Unix en milisegundos mayor que `0`;
        - `learningState` debe ser uno de los cuatro estados definidos;
        - `id` debe ser único dentro de `answerHistory`.

      API obligatoria:

      ```typescript
      createAnswerRecord(input: {
        id: string;
        kanjiId: string;
        submittedAnswer: string;
        isCorrect: boolean;
        answeredAt: number;
        learningState: LearningState;
      }): AnswerRecord
      ```

      Contrato de persistencia:

      ```typescript
      interface AnswerHistoryRepository {
        append(record: AnswerRecord): Promise<void>;
      }

      interface IndexedDbStudyRepository {
        saveAnswerAndProgress(
          record: AnswerRecord,
          progress: KanjiProgress
        ): Promise<void>;
      }
      ```

      Reglas de atomicidad:
        - `saveAnswerAndProgress()` debe usar una única transacción IndexedDB;
        - la transacción debe escribir simultáneamente en `answerHistory` y `kanjiProgress`;
        - si falla cualquiera de las dos escrituras, ninguna debe quedar persistida;
        - no utilizar dos operaciones independientes que puedan producir estado parcial;
        - la clave de `answerHistory` es `id`;
        - la clave de `kanjiProgress` es `kanjiId`.

      Alcance:
        - esta tarea registra y persiste respuestas;
        - no implementa todavía el algoritmo de intervalos;
        - no selecciona el siguiente kanji;
        - no crea componentes React.

      Validación:
        - probar creación y validación de `AnswerRecord`;
        - probar `append()` con un registro válido;
        - probar escritura atómica de respuesta y progreso;
        - simular fallo en una escritura y comprobar que ninguna de las dos quede persistida;
        - comprobar rechazo de campos inválidos y estados no permitidos.

- [x] Implementar incremento de dificultad después de un error
      Objetivo: hacer que un kanji respondido incorrectamente vuelva a aparecer con mayor frecuencia.
      Regla: un error debe reducir el intervalo de repaso respecto al intervalo que habría correspondido a un acierto.
      Validación: prueba determinista que compare el siguiente intervalo después de un acierto y después de un error.

- [x] Implementar incremento progresivo del intervalo después de aciertos
      Objetivo: aumentar gradualmente el intervalo de repaso cuando el usuario responde correctamente.
      Regla: los intervalos deben aumentar de forma determinista y estar limitados por valores razonables definidos por el motor.
      Validación: prueba con una secuencia de aciertos que compruebe que los intervalos aumentan.

- [x] Implementar selección del siguiente kanji
      Objetivo: seleccionar de forma determinista el siguiente kanji para estudiar.

      Ubicación: `src/learning/selectNextKanji.ts`.
      Pruebas: `src/learning/selectNextKanji.test.ts`.

      API obligatoria:

      ```typescript
      selectNextKanji(
        kanji: readonly Kanji[],
        progress: readonly KanjiProgress[],
        now: number
      ): Kanji | undefined
      ```

      Reglas de selección:
        - considerar únicamente kanji con progreso existente o estado implícito `"new"`;
        - un repaso está pendiente cuando `nextReviewAt !== null` y `nextReviewAt <= now`;
        - si existe al menos un repaso pendiente, no introducir kanji nuevos;
        - entre repasos pendientes ordenar por:
          1. `nextReviewAt` ascendente;
          2. `priority` descendente;
          3. `learningOrder` ascendente;
          4. `id` ascendente;
        - si no hay repasos pendientes, seleccionar kanji con estado `"new"`;
        - ordenar kanji nuevos por:
          1. `priority` descendente;
          2. `learningOrder` ascendente;
          3. `id` ascendente;
        - devolver `undefined` cuando no haya repasos pendientes ni kanji nuevos;
        - no modificar las listas recibidas;
        - no utilizar aleatoriedad.

      Validación:
        - probar colección vacía;
        - probar solo kanji nuevos;
        - probar solo repasos pendientes;
        - comprobar que un repaso pendiente tenga prioridad sobre un kanji nuevo;
        - probar desempates por `nextReviewAt`, `priority`, `learningOrder` e `id`;
        - probar que se devuelva `undefined` cuando no haya candidatos;
        - comprobar determinismo e inmutabilidad.

- [x] Evitar repeticiones innecesarias dentro de una sesión
      Objetivo: evitar repeticiones consecutivas sin impedir repetir un kanji que necesite atención inmediata.

      Ubicación: `src/learning/sessionRepetition.ts`.
      Pruebas: `src/learning/sessionRepetition.test.ts`.

      Tipos obligatorios:

      ```typescript
      type SessionSelection = {
        kanjiId: string;
        selectedAt: number;
        sequence: number;
      };

      type SessionAnswer = {
        kanjiId: string;
        isCorrect: boolean;
        answeredAt: number;
        sequence: number;
      };
      ```

      Reglas de `SessionAnswer`:
        - `kanjiId` debe ser una cadena no vacía;
        - `isCorrect` debe ser booleano;
        - `answeredAt` debe ser un timestamp Unix en milisegundos mayor que `0`;
        - `sequence` debe ser un entero positivo único dentro de la sesión;
        - `sequence` aumenta en `1` por cada respuesta;
        - para determinar el error más reciente, ordenar por `answeredAt` descendente y usar `sequence` descendente como desempate;
        - un error reciente es una respuesta con `isCorrect: false` dentro de los últimos 10 minutos.

      Definición de últimas tres selecciones:
        - ordenar por `selectedAt` descendente;
        - en caso de empate, ordenar por `sequence` descendente;
        - considerar únicamente las primeras tres entradas del resultado.
      ```

      API obligatoria:

      ```typescript
      filterUnnecessaryRepetitions(
        candidates: readonly Kanji[],
        selections: readonly SessionSelection[],
        answers: readonly SessionAnswer[],
        now: number
      ): Kanji[]
      ```

      Definiciones deterministas:
        - considerar únicamente las últimas 3 selecciones ordenadas por `selectedAt` descendente;
        - una repetición es innecesaria cuando el kanji aparece en esas últimas 3 selecciones;
        - un error es reciente si existe una respuesta incorrecta del mismo kanji dentro de los últimos 10 minutos;
        - un kanji con un error reciente siempre puede repetirse;
        - si todos los candidatos están bloqueados por repetición, devolver todos los candidatos sin filtrar;
        - conservar el orden recibido;
        - no modificar ninguna lista de entrada.

      Validación:
        - probar kanji no repetido;
        - probar kanji dentro de las últimas 3 selecciones;
        - probar error reciente que permita repetir;
        - probar error fuera de la ventana de 10 minutos;
        - probar ausencia de alternativas;
        - comprobar que el orden y las entradas originales se conserven.
              Validación de `SessionSelection`:
        - `kanjiId` debe ser una cadena no vacía;
        - `selectedAt` debe ser un entero Unix en milisegundos mayor que `0`;
        - `selectedAt` no puede ser mayor que `now`;
        - `sequence` debe ser un entero positivo;
        - no puede haber dos selecciones con la misma `sequence`.

      Validación de `SessionAnswer`:
        - `kanjiId` debe ser una cadena no vacía;
        - `isCorrect` debe ser booleano;
        - `answeredAt` debe ser un entero Unix en milisegundos mayor que `0`;
        - `answeredAt` no puede ser mayor que `now`;
        - `sequence` debe ser un entero positivo;
        - no puede haber dos respuestas con la misma `sequence`.

      Comportamiento ante datos inválidos:
        - `filterUnnecessaryRepetitions` debe lanzar `SessionRepetitionError`;
        - el error debe indicar el índice, campo y motivo inválido;
        - no debe devolver resultados parciales;
        - no debe modificar ninguna entrada;
        - los arreglos vacíos son válidos y devuelven un arreglo vacío.

- [x] Hacer determinista el motor de repasos
      Objetivo: permitir reproducir mediante pruebas el resultado del algoritmo de selección y programación.
      Regla: no utilizar aleatoriedad sin una semilla controlable.
      Validación: ejecutar dos veces la misma secuencia y comprobar que produzca el mismo resultado.

## Fase 5: primera exposición del kanji

- [x] Crear pantalla de primera exposición
      Objetivo: mostrar un kanji nuevo con todas sus ayudas antes de exigir una respuesta.

      Archivo:
        - `src/ui/screens/FirstExposureScreen.tsx`
        - `src/ui/screens/FirstExposureScreen.test.tsx`

      Contrato de props:

      ```typescript
      type FirstExposureScreenProps = {
        kanji: Kanji;
        onContinue: () => void;
      };
      ```

      Reglas de datos:
        - el componente recibe el `Kanji` ya cargado como prop;
        - no consulta IndexedDB;
        - no selecciona kanji;
        - no modifica `KanjiProgress`;
        - `kanji.character` se muestra como carácter principal;
        - `kanji.targetReading.kana` se muestra como lectura kana;
        - `kanji.targetReading.romaji` se muestra como lectura romaji;
        - `kanji.meaningEs.text` se muestra como significado en español.

      Botón «Continuar»:
        - debe ser un botón accesible con texto visible `Continuar`;
        - al pulsarlo debe ejecutar exactamente `onContinue()`;
        - no debe seleccionar otro kanji;
        - no debe escribir directamente en IndexedDB;
        - el contenedor o controlador superior será responsable de llamar a `startFirstExposure` y decidir la pantalla de destino;
        - esta tarea no implementa navegación global.

      Validación:
        - renderizar los cuatro datos del kanji;
        - comprobar que no aparezca un campo de respuesta;
        - comprobar que el significado sea visible;
        - comprobar que el clic en `Continuar` invoque `onContinue` una vez;
        - comprobar que el componente no modifique el objeto `Kanji` recibido.

- [x] Implementar navegación desde primera exposición al ejercicio con kana
      Objetivo: conectar la pantalla de primera exposición con la transición de dominio y el destino del ejercicio con kana.

      Archivos obligatorios:
        - `src/ui/flows/FirstExposureFlow.tsx`
        - `src/ui/flows/FirstExposureFlow.test.tsx`

      Props obligatorias:

      ```typescript
      type FirstExposureFlowProps = {
        kanji: Kanji;
        repository: ProgressRepository;
        onStartKanaExercise: (kanjiId: string) => void;
      };
      ```

      Flujo exacto al pulsar «Continuar»:
        1. `FirstExposureFlow` recibe el `Kanji` y el `ProgressRepository`.
        2. Renderiza `FirstExposureScreen`.
        3. Al pulsar «Continuar», invoca:
           `startFirstExposure(kanji.id, Date.now(), repository)`.
        4. Solo si la promesa termina correctamente, invoca:
           `onStartKanaExercise(kanji.id)`.
        5. El callback `onStartKanaExercise` representa el destino del ejercicio con kana.
        6. Esta tarea no implementa todavía `KanaExerciseScreen`.

      Reglas:
        - no navegar antes de persistir la transición;
        - no modificar directamente `KanjiProgress` desde la UI;
        - no acceder directamente a IndexedDB;
        - si la transición falla, no invocar `onStartKanaExercise`;
        - mostrar un estado de error accesible si la transición falla;
        - el kanji debe quedar en estado `"kana"` después de continuar correctamente.

      Validación:
        - comprobar que se renderice `FirstExposureScreen`;
        - comprobar que «Continuar» invoque `startFirstExposure`;
        - comprobar que el repositorio reciba el progreso actualizado;
        - comprobar que `onStartKanaExercise` se invoque solo después de guardar;
        - comprobar que no se invoque cuando la transición falla;
        - comprobar que el error se muestre sin navegar.

## Fase 6: ejercicio con kana

- [x] Crear el contrato de sesión de estudio
      Objetivo: definir los contratos que utilizarán el motor de aprendizaje y la interfaz.

      Archivos obligatorios:
        - `src/learning/StudySession.ts`
        - `src/learning/StudySession.test.ts`

      Tipos obligatorios:

      ```typescript
      type StudyState = "new" | "kana" | "no-kana" | "review";

      type StudyPrompt = {
        kanjiId: string;
        character: string;
        targetReading: {
          kana: string;
          romaji?: string;
        };
        meaningEs?: string;
        state: StudyState;
        showKana: boolean;
        showRomaji: boolean;
        showMeaning: boolean;
      };

      type SubmitAnswerCommand = {
        kanjiId: string;
        answer: string;
      };

      type StudyResult = {
        kanjiId: string;
        isCorrect: boolean;
        nextState: StudyState;
      };
      ```

      Contrato obligatorio:

      ```typescript
      interface StudySession {
        start(now: Date): Promise<StudyPrompt | null>;
        submit(
          command: SubmitAnswerCommand,
          now: Date
        ): Promise<StudyResult>;
        next(now: Date): Promise<StudyPrompt | null>;
      }
      ```

      Reglas:
        - `StudyPrompt` no puede importar React ni APIs de IndexedDB;
        - `SubmitAnswerCommand.answer` puede contener espacios, pero el motor lo normalizará;
        - `showKana`, `showRomaji` y `showMeaning` determinan exclusivamente las ayudas visibles;
        - esta tarea define contratos y tipos, no implementa todavía el flujo completo de sesión;
        - todas las fechas recibidas por la sesión son objetos `Date` válidos.

      Validación:
        - comprobar que los tipos se puedan importar desde `src/learning/StudySession.ts`;
        - probar los cuatro estados válidos;
        - comprobar que un prompt pueda representar el ejercicio con kana;
        - comprobar que `SubmitAnswerCommand` contenga `kanjiId` y `answer`;
        - comprobar que el contrato `StudySession` exponga exactamente `start`, `submit` y `next`.

- [x] Crear ejercicio de kanji con ayuda de kana
      Objetivo: implementar la pantalla React del estado `"kana"` utilizando el contrato `StudyPrompt`.
      Dependencia: completar primero la tarea "Crear el contrato de sesión de estudio".
      Ubicación: `src/ui/screens/KanaExerciseScreen.tsx`.
      Archivos obligatorios: - `src/ui/screens/KanaExerciseScreen.tsx` - `src/ui/screens/KanaExerciseScreen.test.tsx`

      Props obligatorias:

      ```typescript
      type KanaExerciseScreenProps = {
        prompt: StudyPrompt;
        onSubmit: (command: SubmitAnswerCommand) => Promise<void>;
      };
      ```

      Datos requeridos de `prompt`:
        - `prompt.kanjiId`;
        - `prompt.character`;
        - `prompt.targetReading.kana`;
        - `prompt.state`;
        - indicador de ayudas permitidas.

      Flujo exacto:
        1. La sesión existente llama `StudySession.start()` o `StudySession.next()`.
        2. El contenedor de navegación recibe un `StudyPrompt`.
        3. Si `prompt.state === "kana"`, renderiza `KanaExerciseScreen`.
        4. La pantalla muestra el carácter y el kana.
        5. La pantalla oculta romaji y significado antes de responder.
        6. El usuario escribe una respuesta.
        7. Al enviar, la pantalla llama `onSubmit({ kanjiId: prompt.kanjiId, answer })`.
        8. El contenedor delega el comando a `StudySession.submit()`.
        9. La pantalla no selecciona kanji, no actualiza progreso y no accede a IndexedDB.

      Integración:
        - utilizar `StudyPrompt`, `SubmitAnswerCommand` y `StudySession` definidos en `docs/ARCHITECTURE.md`;
        - `src/ui/navigation/` decide cuándo renderizar esta pantalla;
        - no añadir una librería de rutas;
        - no crear todavía la pantalla sin kana ni la pantalla de resultado.

      Validación:
        - comprobar que se muestran kanji y kana;
        - comprobar que romaji y significado están ocultos antes de responder;
        - comprobar que el comando contiene el `kanjiId` correcto y la respuesta introducida;
        - comprobar que `onSubmit` se invoque una sola vez;
        - comprobar que la pantalla no modifique el `StudyPrompt`;
        - comprobar que un prompt de estado distinto de `"kana"` no se renderice como ejercicio con kana.

- [x] Implementar entrada de romaji
      Objetivo: crear el componente reutilizable de entrada y conectarlo con `KanaExerciseScreen`.

      Archivos obligatorios:
        - `src/ui/components/RomajiInput.tsx`
        - `src/ui/components/RomajiInput.test.tsx`
        - actualizar `src/ui/screens/KanaExerciseScreen.tsx`
        - actualizar `src/ui/screens/KanaExerciseScreen.test.tsx`

      Props obligatorias:

      ```typescript
      type RomajiInputProps = {
        value: string;
        onChange: (value: string) => void;
        onSubmit: () => void;
        disabled?: boolean;
        autoFocus?: boolean;
      };
      ```

      Reglas del componente:
        - utilizar un elemento `<input type="text">`;
        - establecer `inputMode="latin"`;
        - establecer `autoComplete="off"`;
        - establecer `spellCheck={false}`;
        - mostrar una etiqueta accesible asociada al campo;
        - no normalizar ni validar la respuesta dentro del componente;
        - `onChange` recibe el texto tal como lo escribe el usuario;
        - no acceder a IndexedDB ni a `StudySession`.

      Comportamiento del teclado:
        - `Enter` sin `Shift` debe invocar `onSubmit()`;
        - `Shift+Enter` no debe enviar la respuesta;
        - ignorar `Enter` cuando `disabled` sea `true`;
        - impedir el envío duplicado mientras `disabled` sea `true`;
        - aplicar `autoFocus` al montarse cuando la prop sea `true`.

      Integración:
        - `KanaExerciseScreen` mantiene el estado local `value`;
        - `KanaExerciseScreen` pasa `value`, `onChange`, `onSubmit`, `disabled` y `autoFocus` a `RomajiInput`;
        - el envío debe delegarse al callback `onSubmit` recibido por `KanaExerciseScreen`;
        - el componente no decide el resultado ni navega.

      Validación:
        - probar escritura y propagación mediante `onChange`;
        - probar envío con Enter;
        - probar que Shift+Enter no envíe;
        - probar `disabled`;
        - probar foco automático;
        - probar que el componente no modifique ni normalice el texto.

- [x] Implementar validación de respuesta
      Objetivo: comparar una respuesta de romaji con `TargetReading` y devolver un resultado explícito sin efectos secundarios.

      Archivos obligatorios:
        - `src/learning/evaluateAnswer.ts`
        - `src/learning/evaluateAnswer.test.ts`

      API obligatoria:

      ```typescript
      type AnswerEvaluation = {
        isCorrect: boolean;
        normalizedAnswer: string;
      };

      evaluateAnswer(
        answer: string,
        targetReading: TargetReading
      ): AnswerEvaluation;
      ```

      Definición exacta:
        - normalizar aplicando `trim` y minúsculas;
        - devolver `isCorrect: true` si coincide con `targetReading.romaji`;
        - devolver `isCorrect: true` si coincide con un elemento de `acceptedEquivalents`;
        - devolver `isCorrect: false` en cualquier otro caso;
        - una respuesta vacía es incorrecta;
        - no aceptar aproximaciones ni correcciones automáticas.

      Efectos:
        - esta función no modifica progreso;
        - no escribe en IndexedDB;
        - no cambia estados de aprendizaje;
        - no navega ni modifica componentes React;
        - el resultado será consumido posteriormente por `StudySession.submit()`.

      Punto de integración:
        - `KanaExerciseScreen` entrega el texto al controlador de sesión;
        - `StudySession.submit()` invoca `evaluateAnswer`;
        - las tareas de resultado correcto e incorrecto aplicarán posteriormente los efectos sobre progreso y persistencia.

      Validación:
        - probar coincidencia con `romaji`;
        - probar coincidencia con cada equivalencia explícita;
        - probar mayúsculas y espacios laterales;
        - probar respuesta vacía;
        - probar respuesta incorrecta;
        - comprobar que no haya mutaciones ni efectos secundarios.

## Fase 7: ejercicio sin ayudas

- [x] Crear ejercicio de kanji sin kana
      Objetivo: implementar la pantalla React para el estado `"no-kana"` y conectarla con `StudySession`.
      Comportamiento cuando `onSubmit` rechaza: - capturar el error sin propagarlo al árbol React; - mostrar un mensaje visible y accesible con `role="alert"`; - el mensaje debe indicar: `No se pudo registrar la respuesta. Inténtalo de nuevo.`; - conservar el texto escrito en el campo; - mantener el campo habilitado para permitir reintento; - no limpiar ni modificar la respuesta introducida; - no llamar a `onResult`; - no navegar ni seleccionar otro kanji; - permitir volver a enviar después de mostrar el error; - retirar el mensaje de error después de un envío exitoso.
      Archivos obligatorios: - `src/ui/screens/NoKanaExerciseScreen.tsx` - `src/ui/screens/NoKanaExerciseScreen.test.tsx`
      Comportamiento cuando `prompt.state` no sea `"no-kana"`: - no renderizar el campo de respuesta; - no renderizar el botón de envío; - no llamar a `onSubmit` ni a `onResult`; - mostrar un contenedor con `role="alert"`; - mostrar exactamente el mensaje:
      `Este ejercicio no está disponible para el estado de aprendizaje actual.`; - no lanzar excepciones; - no modificar el `prompt`; - dejar que el contenedor de navegación decida el destino posterior.
      Props obligatorias:

      ```typescript
      type NoKanaExerciseScreenProps = {
        prompt: StudyPrompt;
        onSubmit: (
          command: SubmitAnswerCommand
        ) => Promise<StudyResult>;
        onResult: (result: StudyResult) => void;
      };
      ```

      Reglas del `prompt`:
        - `prompt.state` debe ser `"no-kana"` o la pantalla debe mostrar un error;
        - mostrar `prompt.character`;
        - ocultar `prompt.targetReading.kana`;
        - ocultar `prompt.targetReading.romaji`;
        - ocultar `prompt.meaningEs`.

      Flujo exacto:
        1. El contenedor obtiene un `StudyPrompt` mediante `StudySession.next()`.
        2. La navegación renderiza `NoKanaExerciseScreen` cuando `prompt.state === "no-kana"`.
        3. El usuario introduce el romaji.
        4. La pantalla crea `SubmitAnswerCommand` con `prompt.kanjiId` y la respuesta escrita.
        5. La pantalla llama `onSubmit(command)`.
        6. `onSubmit` delega en `StudySession.submit(command, now)`.
        7. Cuando la promesa termina, la pantalla pasa el resultado a `onResult(result)`.
        8. La navegación posterior decidirá si muestra resultado correcto o incorrecto.

      Límites:
        - no validar la respuesta directamente;
        - no modificar `KanjiProgress`;
        - no acceder a IndexedDB;
        - no seleccionar el siguiente kanji;
        - no implementar todavía las pantallas de resultado.

      Validación:
        - comprobar que solo se muestre el kanji antes de responder;
        - comprobar que se genere el comando correcto;
        - comprobar que `onSubmit` reciba el `kanjiId` y la respuesta;
        - comprobar que `onResult` reciba el `StudyResult`;
        - comprobar que un prompt de estado diferente de `"no-kana"` no se renderice como ejercicio;
        - comprobar manejo de rechazo de `onSubmit`.

- [x] Implementar resultado correcto
      Objetivo: mostrar el resultado de una respuesta correcta después de que `StudySession.submit()` haya persistido el progreso.

      Archivos obligatorios:
        - `src/ui/screens/CorrectAnswerResult.tsx`
        - `src/ui/screens/CorrectAnswerResult.test.tsx`

      Props obligatorias:

      ```typescript
      type CorrectAnswerResultProps = {
        result: StudyResult;
        onContinue: () => void;
      };
      ```

      Flujo exacto:
        1. La pantalla de ejercicio llama `StudySession.submit()`.
        2. `StudySession.submit()` valida la respuesta y persiste el progreso antes de resolver.
        3. El contenedor recibe un `StudyResult` con `isCorrect: true`.
        4. La navegación renderiza `CorrectAnswerResult`.
        5. La pantalla muestra la información permitida del resultado.
        6. Al pulsar «Continuar», ejecuta `onContinue()`.
        7. El contenedor llamará después a `StudySession.next()`.

      Datos mostrados:
        - mensaje visible `Respuesta correcta`;
        - kanji evaluado;
        - lectura romaji;
        - significado en español;
        - botón accesible `Continuar`.

      Reglas:
        - no mostrar la pantalla antes de que `submit()` termine correctamente;
        - no escribir directamente en IndexedDB;
        - no modificar progreso;
        - no seleccionar el siguiente kanji;
        - no volver a enviar la respuesta;
        - si `result.isCorrect` no es `true`, mostrar un error de estado inválido y no ejecutar `onContinue`.

      Validación:
        - comprobar el mensaje y los datos correctos;
        - comprobar que `onContinue` se invoque una vez;
        - comprobar que no se muestre antes de persistir;
        - comprobar que no modifique `StudyResult`;
        - comprobar el comportamiento con un resultado incorrecto.

- [x] Implementar resultado incorrecto
      Objetivo: mostrar el resultado de una respuesta incorrecta después de que `StudySession.submit()` haya registrado el error y actualizado el próximo repaso.

      Archivos obligatorios:
        - `src/ui/screens/IncorrectAnswerResult.tsx`
        - `src/ui/screens/IncorrectAnswerResult.test.tsx`
        - actualizar `src/learning/StudySession.ts`
        - actualizar `src/learning/StudySession.test.ts`

      Props obligatorias:

      ```typescript
      type IncorrectAnswerResultProps = {
        result: StudyResult;
        onContinue: () => void;
      };
      ```

      `StudyResult` debe incluir:

      ```typescript
      type StudyResult = {
        kanjiId: string;
        character: string;
        submittedAnswer: string;
        correctReading: string;
        meaningEs: string;
        isCorrect: false;
        nextState: StudyState;
        nextReviewAt: number;
      };
      ```

      Flujo exacto:
        1. La pantalla de ejercicio llama `StudySession.submit()`.
        2. `StudySession.submit()` evalúa la respuesta.
        3. Si es incorrecta, crea `AnswerRecord` con `isCorrect: false`.
        4. Actualiza el progreso y establece el intervalo en 1 día.
        5. Persiste `AnswerRecord` y `KanjiProgress` en una única transacción.
        6. Solo después de persistir, resuelve `StudyResult`.
        7. La navegación renderiza `IncorrectAnswerResult`.
        8. Al pulsar `Continuar`, ejecuta `onContinue()`.
        9. El contenedor llama posteriormente a `StudySession.next()`.

      Contenido visible:
        - mensaje `Respuesta incorrecta`;
        - kanji evaluado;
        - respuesta introducida;
        - lectura correcta en romaji;
        - significado en español;
        - fecha/hora de `nextReviewAt`;
        - botón accesible `Continuar`.

      Reglas:
        - no mostrar la pantalla antes de completar la persistencia;
        - no modificar `StudyResult`;
        - no escribir directamente en IndexedDB desde la UI;
        - no volver a registrar el error al pulsar `Continuar`;
        - si `result.isCorrect` no es `false`, mostrar un error de estado inválido y no ejecutar `onContinue`.

      Validación:
        - comprobar que una respuesta incorrecta actualice `nextReviewAt` a exactamente un día después de `now`;
        - comprobar que `AnswerRecord` y `KanjiProgress` se persistan atómicamente;
        - comprobar el contenido visible de la pantalla;
        - comprobar que `onContinue` se invoque una vez;
        - comprobar que no se muestre antes de persistir;
        - comprobar resultados inválidos y errores de persistencia.

- [x] Permitir continuar después del resultado
      Objetivo: conectar las pantallas de resultado con la sesión de estudio y seleccionar el siguiente ejercicio.

      Archivos obligatorios:
        - `src/ui/flows/StudyFlow.tsx`
        - `src/ui/flows/StudyFlow.test.tsx`
        - `src/ui/screens/StudyCompleteScreen.tsx`
        - `src/ui/screens/StudyCompleteScreen.test.tsx`

      Props de `StudyFlow`:

      ```typescript
      type StudyFlowProps = {
        session: StudySession;
      };
      ```

      Flujo exacto:
        1. `StudyFlow` obtiene el primer prompt mediante `session.start(now)`.
        2. Renderiza la pantalla correspondiente al estado del prompt.
        3. Después de una respuesta, renderiza la pantalla de resultado correcta o incorrecta.
        4. El botón `Continuar` de la pantalla de resultado llama a `session.next(now)`.
        5. Si `session.next(now)` devuelve un `StudyPrompt`, renderiza el siguiente ejercicio.
        6. Si devuelve `null`, renderiza `StudyCompleteScreen`.
        7. `StudyFlow` es el único contenedor que decide entre ejercicio, resultado y finalización.
        8. La UI no selecciona kanji ni modifica progreso directamente.

      Reglas:
        - `onContinue` no debe registrar otra respuesta;
        - `session.next()` debe ejecutarse una sola vez por clic;
        - mientras `next()` esté pendiente, deshabilitar el botón;
        - si `next()` falla, mostrar un mensaje accesible con `role="alert"` y permitir reintento;
        - si no hay siguiente ejercicio, no mostrar una pantalla vacía ni volver al ejercicio anterior.

      `StudyCompleteScreen`:
        - mostrar exactamente `No hay más ejercicios pendientes.`;
        - mostrar un botón accesible `Volver al resumen`;
        - recibir `onBackToSummary: () => void`;
        - al pulsarlo, ejecutar `onBackToSummary()` una sola vez.

      Validación:
        - comprobar transición resultado → siguiente ejercicio;
        - comprobar que `session.next()` se invoque una sola vez;
        - comprobar estado de carga;
        - comprobar error y reintento;
        - comprobar `session.next() === null`;
        - comprobar renderizado de `StudyCompleteScreen` y su callback.

## Fase 8: sesión de estudio

- [x] Implementar el controlador de sesión de estudio
      Objetivo: implementar `StudySession` y coordinar selección, evaluación, transiciones y persistencia.

  Archivos obligatorios: - `src/learning/DefaultStudySession.ts` - `src/learning/DefaultStudySession.test.ts`

  Contrato de `KanjiCatalog`:

  ```typescript
  interface KanjiCatalog {
    list(): Promise<readonly Kanji[]>;
    getById(kanjiId: string): Promise<Kanji | undefined>;
  }
  ```

  Contrato de generación de IDs:

  ```typescript
  interface AnswerIdGenerator {
    next(input: {
      kanjiId: string;
      answeredAt: number;
      sequence: number;
    }): string;
  }
  ```

  Dependencias definitivas:

  ```typescript
  type StudySessionDependencies = {
    catalog: KanjiCatalog;
    progressRepository: ProgressRepository;
    studyRepository: IndexedDbStudyRepository;
    reviewEngine: ReviewEngine;
    answerIdGenerator: AnswerIdGenerator;
  };
  ```

  Implementación obligatoria:

  ```typescript
  class DefaultStudySession implements StudySession {
    constructor(dependencies: StudySessionDependencies);

    start(now: Date): Promise<StudyPrompt | null>;
    submit(command: SubmitAnswerCommand, now: Date): Promise<StudyResult>;
    next(now: Date): Promise<StudyPrompt | null>;
  }
  ```

  Reglas del catálogo: - `start()` y `next()` deben usar `catalog.list()`; - `getById()` se usa para validar el `kanjiId` recibido; - no acceder directamente a `kanji.initial.json`; - `list()` devuelve entidades `Kanji` ya validadas.

  Reglas de `start()`: - aceptar únicamente una fecha `Date` válida; - cargar catálogo y progreso; - seleccionar mediante `reviewEngine.selectNext()`; - devolver `null` si no hay candidatos; - conservar el prompt activo; - no crear respuestas ni modificar contadores; - un kanji `"new"` muestra todas las ayudas.

  Reglas de `submit()`: - exigir prompt activo; - exigir que `command.kanjiId` coincida con el prompt activo; - evaluar mediante `evaluateAnswer`; - actualizar estado mediante `LearningStateTransitions`; - calcular intervalo mediante `reviewEngine.schedule()`; - generar el ID con `answerIdGenerator.next(...)`; - incrementar `sequence` en cada respuesta; - crear `AnswerRecord`; - persistir respuesta y progreso con una única transacción; - resolver `StudyResult` solo después de persistir; - no seleccionar el siguiente kanji; - rechazar comandos inválidos sin modificar progreso.

  Reglas de `next()`: - aceptar solo fechas válidas; - seleccionar mediante `reviewEngine.selectNext()`; - devolver `null` si no hay candidatos; - actualizar el prompt activo.

  Ayudas obligatorias:

        - `"new"`: `showKana: true`, `showRomaji: true`, `showMeaning: true`;
        - `"kana"`: `showKana: true`, `showRomaji: false`, `showMeaning: false`;
        - `"no-kana"`: `showKana: false`, `showRomaji: false`, `showMeaning: false`;
        - `"review"`: `showKana: false`, `showRomaji: false`, `showMeaning: false`.

  Reglas de IDs: - no usar `Math.random()`; - no generar IDs en la UI; - el formato por defecto debe ser:
  `answer-{kanjiId}-{answeredAt}-{sequence}`; - `sequence` es único y aumenta en cada respuesta de la sesión.

  Límites: - no importar React; - no acceder directamente a IndexedDB; - no duplicar algoritmos de selección o intervalos; - `StudyFlow` será el consumidor de la UI.

  Validación: - probar `start()` con catálogo vacío, kanji nuevo y repaso pendiente; - probar `submit()` correcto e incorrecto; - comprobar ayudas para los cuatro estados; - comprobar generación determinista de IDs; - comprobar persistencia atómica; - probar `kanjiId` incorrecto y fechas inválidas; - probar `next()` sin candidatos; - comprobar que no se muten entradas ni se use `Math.random()`.

- [x] Implementar inicio de sesión
      Objetivo: iniciar una sesión utilizando el motor de selección existente.
      Validación: la sesión debe comenzar con un kanji válido según las reglas de prioridad.

- [x] Implementar finalización de sesión
      Objetivo: permitir finalizar explícitamente una sesión y representar su estado terminado.

      Archivos obligatorios:
        - actualizar `src/learning/StudySession.ts`
        - actualizar `src/learning/DefaultStudySession.ts`
        - actualizar `src/learning/DefaultStudySession.test.ts`
        - actualizar `src/ui/flows/StudyFlow.tsx`
        - actualizar `src/ui/flows/StudyFlow.test.tsx`

      API obligatoria:

      ```typescript
      type StudySessionState = "idle" | "active" | "completed";

      type StudyCompletion = {
        state: "completed";
        completedAt: number;
        activeKanjiId: string | null;
      };

      interface StudySession {
        start(now: Date): Promise<StudyPrompt | null>;
        submit(
          command: SubmitAnswerCommand,
          now: Date
        ): Promise<StudyResult>;
        next(now: Date): Promise<StudyPrompt | null>;
        end(now: Date): Promise<StudyCompletion>;
      }
      ```

      Flujo exacto:
        1. `StudyFlow` muestra un botón accesible `Volver al inicio` dentro de cada pantalla de práctica.
        2. Al pulsarlo, llama `session.end(new Date())`.
        3. `end()` debe aceptar únicamente una fecha válida.
        4. Debe cambiar el estado interno a `"completed"`.
        5. Debe limpiar el ejercicio activo sin borrar datos persistidos.
        6. Debe devolver `StudyCompletion`.
        7. `StudyFlow` debe navegar a `StudyCompleteScreen`.
        8. No debe iniciar otro ejercicio después de finalizar.

      Ejercicio activo:
        - si existe un prompt activo sin respuesta, se descarta solo de la memoria de la sesión;
        - no se crea `AnswerRecord`;
        - no se incrementan contadores;
        - no se modifica el progreso;
        - los resultados ya persistidos se conservan;
        - si existe una operación `submit()` pendiente, `end()` debe rechazar con `StudySessionBusyError`.

      Reglas posteriores:
        - `start()`, `submit()` y `next()` deben rechazar después de `end()`;
        - el rechazo debe ser `StudySessionCompletedError`;
        - llamar `end()` dos veces debe devolver el mismo estado final sin duplicar efectos;
        - la navegación debe mostrar la pantalla final y no una pantalla de ejercicio.

      Validación:
        - finalizar una sesión activa;
        - finalizar una sesión sin ejercicio activo;
        - finalizar con ejercicio sin responder;
        - comprobar que no se cree un `AnswerRecord`;
        - comprobar que el progreso no cambie;
        - comprobar que los resultados anteriores permanezcan;
        - probar `StudySessionBusyError`;
        - probar llamadas posteriores a `start`, `submit` y `next`;
        - comprobar navegación a `StudyCompleteScreen`.

- [x] Implementar recuperación de sesión
      Objetivo: permitir que la aplicación continúe utilizando el progreso persistido después de cerrarse y volver a abrirse.
      Validación: guardar progreso, reiniciar la aplicación y comprobar que el estado anterior continúe disponible.

## Fase 9: progreso del usuario

- [x] Crear resumen de progreso
      Objetivo: calcular y mostrar un resumen basado exclusivamente en datos persistidos.

      Archivos obligatorios:
        - `src/learning/getProgressSummary.ts`
        - `src/learning/getProgressSummary.test.ts`
        - `src/ui/screens/ProgressScreen.tsx`
        - `src/ui/screens/ProgressScreen.test.tsx`
        - actualizar `src/data/repositories/AnswerHistoryRepository.ts`

      Contrato de datos:

      ```typescript
      type ProgressSummary = {
        masteredCount: number;
        learningCount: number;
        pendingReviewsCount: number;
        totalErrors: number;
      };
      ```

      Definiciones exactas:
        - `masteredCount`: cantidad de progresos con `state === "review"`;
        - `learningCount`: cantidad de progresos con `state === "new"`, `"kana"` o `"no-kana"`;
        - `pendingReviewsCount`: cantidad de progresos con `nextReviewAt !== null` y `nextReviewAt <= now`;
        - `totalErrors`: suma de `incorrectCount` de todos los progresos;
        - no contar valores simulados ni datos del estado visual de React.

      API obligatoria:

      ```typescript
      getProgressSummary(
        progressRepository: ProgressRepository,
        answerHistoryRepository: AnswerHistoryRepository,
        now: number
      ): Promise<ProgressSummary>
      ```

      Contrato adicional:

      ```typescript
      interface AnswerHistoryRepository {
        append(record: AnswerRecord): Promise<void>;
        getAll(): Promise<readonly AnswerRecord[]>;
      }
      ```

      Reglas:
        - obtener progresos mediante `ProgressRepository.getAll()`;
        - obtener historial mediante `AnswerHistoryRepository.getAll()`;
        - calcular `totalErrors` desde `KanjiProgress.incorrectCount`;
        - no sumar dos veces errores del historial;
        - rechazar timestamps `now` inválidos;
        - devolver ceros cuando no existan registros;
        - no modificar ningún registro recibido.

      Integración de UI:
        - `ProgressScreen` recibe `summary: ProgressSummary` como prop;
        - no consulta IndexedDB;
        - muestra exactamente los cuatro contadores;
        - el contenedor de navegación llama a `getProgressSummary()` antes de renderizar;
        - mostrar un estado accesible de carga y un `role="alert"` si la carga falla.

      Validación:
        - probar colección vacía;
        - probar cada estado de aprendizaje;
        - probar repasos pendientes y futuros;
        - probar suma de errores;
        - probar `now` inválido;
        - comprobar que los repositorios se consulten;
        - comprobar renderizado de los cuatro contadores;
        - comprobar carga y error de la pantalla.

- [x] Integrar la actualización del contador de kanji dominados
      Objetivo: garantizar que `masteredCount` mostrado por `ProgressScreen` se recalcule después de cambios de progreso.

      Archivos obligatorios:
        - `src/ui/flows/ProgressFlow.tsx`
        - `src/ui/flows/ProgressFlow.test.tsx`
        - actualizar `src/ui/screens/ProgressScreen.tsx`

      Flujo:
        1. `ProgressFlow` recibe `ProgressRepository` y `AnswerHistoryRepository`.
        2. Al montarse, llama a `getProgressSummary()`.
        3. Pasa `summary.masteredCount` a `ProgressScreen`.
        4. Después de volver de una sesión de estudio, vuelve a ejecutar `getProgressSummary()`.
        5. `ProgressScreen` muestra el valor actualizado sin calcularlo por sí misma.

      Reglas:
        - no crear otro campo de dominio para el contador;
        - no duplicar el cálculo de `masteredCount`;
        - usar únicamente el valor devuelto por `getProgressSummary()`;
        - mostrar estado de carga y error accesible.

      Validación:
        - comprobar carga inicial;
        - comprobar actualización después de cambiar un progreso a `"review"`;
        - comprobar que `ProgressScreen` renderice el valor recibido;
        - comprobar que la pantalla no calcule el contador localmente;
        - comprobar manejo de carga y error.

- [x] Crear indicador de repasos pendientes
      Objetivo: mostrar y actualizar el número real de repasos pendientes.

      Archivos obligatorios:
        - `src/ui/components/PendingReviewsIndicator.tsx`
        - `src/ui/components/PendingReviewsIndicator.test.tsx`
        - actualizar `src/ui/screens/ProgressScreen.tsx`
        - actualizar `src/ui/screens/ProgressScreen.test.tsx`
        - actualizar `src/ui/flows/ProgressFlow.tsx`
        - actualizar `src/ui/flows/ProgressFlow.test.tsx`

      Props obligatorias:

      ```typescript
      type PendingReviewsIndicatorProps = {
        count: number;
      };
      ```

      Ubicación:
        - mostrar `PendingReviewsIndicator` dentro de `ProgressScreen`;
        - el indicador debe mostrar `pendingReviewsCount` recibido en props;
        - no debe calcular el valor por sí mismo.

      Flujo de carga:
        1. `ProgressFlow` solicita `getProgressSummary()` al montarse.
        2. Pasa `summary.pendingReviewsCount` a `ProgressScreen`.
        3. `ProgressScreen` pasa ese valor a `PendingReviewsIndicator`.
        4. Al volver de una sesión, `ProgressFlow` vuelve a solicitar el resumen.
        5. Un repaso vence cuando `nextReviewAt <= now`; el valor se recalcula al cargar o actualizar el flujo.
        6. Al completar un repaso, el flujo vuelve a cargar el resumen para reflejar el nuevo valor.

      Reglas:
        - mostrar exactamente `Repasos pendientes: {count}`;
        - usar datos reales de `getProgressSummary()`;
        - no usar temporizadores ni valores simulados;
        - no acceder a IndexedDB desde el componente;
        - mostrar estado de carga y error mediante `ProgressFlow`;
        - el valor debe actualizarse al volver de `StudyFlow`.

      Validación:
        - comprobar renderizado con `0`, `1` y varios repasos;
        - comprobar carga inicial;
        - comprobar actualización cuando un repaso vence;
        - comprobar actualización después de completar un repaso;
        - comprobar que el componente no calcule ni modifique el contador;
        - comprobar manejo de carga y error.

## Fase 10: experiencia de usuario

- [x] Crear onboarding de la metodología
      Objetivo: explicar el flujo de aprendizaje la primera vez que se abre la aplicación.

      Archivos obligatorios:
        - `src/ui/screens/OnboardingScreen.tsx`
        - `src/ui/screens/OnboardingScreen.test.tsx`
        - `src/ui/flows/OnboardingFlow.tsx`
        - `src/ui/flows/OnboardingFlow.test.tsx`
        - `src/data/repositories/AppSettingsRepository.ts`
        - `src/data/repositories/IndexedDbAppSettingsRepository.ts`
        - `src/data/repositories/IndexedDbAppSettingsRepository.test.ts`

      Contrato de configuración:

      ```typescript
      type AppSettings = {
        onboardingCompleted: boolean;
      };

      interface AppSettingsRepository {
        get(): Promise<AppSettings>;
        save(settings: AppSettings): Promise<void>;
      }
      ```

      Cuándo se muestra:
        - mostrar `OnboardingScreen` únicamente cuando `onboardingCompleted === false`;
        - mostrarla al abrir la aplicación antes de `StudyFlow`;
        - si no existe configuración, tratarla como `onboardingCompleted: false`.

      Contenido obligatorio:
        - explicar que primero se muestran ayudas;
        - explicar que las ayudas se reducen progresivamente;
        - explicar que finalmente se recuerda la lectura del kanji;
        - indicar que las respuestas se escriben en romaji;
        - no enseñar hiragana ni katakana como contenido principal.

      Cierre:
        - mostrar un botón accesible con texto exacto `Comenzar`;
        - al pulsarlo, guardar `{ onboardingCompleted: true }`;
        - solo después de guardar, ocultar el onboarding y mostrar `StudyFlow`;
        - si el guardado falla, mantener la pantalla visible y mostrar un mensaje `No se pudo guardar la configuración. Inténtalo de nuevo.` con `role="alert"`;
        - permitir reintentar;
        - no mostrar de nuevo el onboarding después de una confirmación guardada;
        - persistir la configuración en el object store `appSettings`.

      Validación:
        - probar primera apertura sin configuración;
        - probar configuración ya completada;
        - comprobar el contenido obligatorio;
        - comprobar que el botón guarde antes de cerrar;
        - comprobar que un error mantenga la pantalla visible;
        - comprobar que no se repita después de guardar correctamente.

- [x] Implementar estados visuales claros de respuesta
      Objetivo: comunicar pregunta, respuesta correcta e incorrecta sin depender únicamente del color.

      Archivos obligatorios:
        - `src/ui/components/AnswerFeedback.tsx`
        - `src/ui/components/AnswerFeedback.test.tsx`
        - actualizar `src/ui/screens/KanaExerciseScreen.tsx`
        - actualizar `src/ui/screens/NoKanaExerciseScreen.tsx`
        - actualizar `src/ui/screens/CorrectAnswerResult.tsx`
        - actualizar `src/ui/screens/IncorrectAnswerResult.tsx`

      Props obligatorias:

      ```typescript
      type AnswerFeedbackProps = {
        status: "question" | "correct" | "incorrect";
        message?: string;
      };
      ```

      Textos exactos:
        - `question`: `Escribe la lectura en romaji.`;
        - `correct`: `Respuesta correcta`;
        - `incorrect`: `Respuesta incorrecta`.

      Reglas visuales:
        - usar texto visible y no solo color;
        - usar un icono acompañado de texto;
        - `correct` debe mostrar `✓`;
        - `incorrect` debe mostrar `!`;
        - `question` no debe mostrar icono de resultado;
        - el feedback debe tener `role="status"` para respuestas correctas;
        - el feedback debe tener `role="alert"` para respuestas incorrectas;
        - usar `aria-live="polite"` en correcto y `aria-live="assertive"` en incorrecto;
        - mantener el mensaje visible hasta la navegación siguiente.

      Integración:
        - `KanaExerciseScreen` y `NoKanaExerciseScreen` muestran el estado `question`;
        - `CorrectAnswerResult` usa `status="correct"`;
        - `IncorrectAnswerResult` usa `status="incorrect"`;
        - ningún componente debe determinar por sí mismo si la respuesta es correcta.

      Criterios verificables:
        - todos los estados contienen texto visible;
        - los iconos tienen `aria-hidden="true"`;
        - el contenido es navegable por teclado;
        - el foco permanece en un elemento visible;
        - no se comunica información únicamente mediante color;
        - el contraste entre texto y fondo cumple WCAG AA;
        - las pruebas comprueban roles, textos e iconos;
        - ejecutar las pruebas de accesibilidad disponibles para estos componentes.

- [x] Optimizar el flujo para teclado móvil
      Objetivo: garantizar que la entrada de romaji funcione correctamente en pantallas táctiles y teclados móviles.

      Componentes afectados:
        - `src/ui/components/RomajiInput.tsx`
        - `src/ui/screens/KanaExerciseScreen.tsx`
        - `src/ui/screens/NoKanaExerciseScreen.tsx`
        - `src/ui/flows/StudyFlow.tsx`

      Criterios obligatorios del campo:
        - `type="text"`;
        - `inputMode="latin"`;
        - `autoComplete="off"`;
        - `spellCheck={false}`;
        - etiqueta accesible asociada;
        - área táctil mínima de 44 × 44 píxeles;
        - foco automático al mostrar un nuevo ejercicio;
        - el foco debe permanecer visible;
        - no bloquear zoom del navegador.

      Comportamiento del teclado:
        - `Enter` envía la respuesta;
        - `Shift+Enter` no envía;
        - deshabilitar el campo durante el envío;
        - conservar el texto mientras el envío está pendiente;
        - reactivar el campo si el envío falla;
        - limpiar el campo únicamente después de un envío exitoso.

      Avance:
        - después de un resultado, `StudyFlow` debe enfocar el botón `Continuar`;
        - al avanzar al siguiente ejercicio, `RomajiInput` debe recuperar el foco;
        - no seleccionar el siguiente kanji desde el campo;
        - no enviar dos veces la misma respuesta.

      Validación:
        - comprobar atributos `type`, `inputMode`, `autoComplete` y `spellCheck`;
        - comprobar foco automático;
        - comprobar envío con `Enter`;
        - comprobar que `Shift+Enter` no envíe;
        - comprobar deshabilitación durante envío;
        - comprobar reintento tras error;
        - comprobar foco en `Continuar` y posterior retorno al campo;
        - comprobar área táctil mínima mediante estilos computados o configuración CSS;
        - probar los flujos en viewport móvil de 375 × 667 píxeles.

  - [x] Implementar accesibilidad básica
        Objetivo: aplicar accesibilidad verificable a las pantallas principales de estudio y progreso.

    Componentes afectados: - `src/ui/screens/FirstExposureScreen.tsx` - `src/ui/screens/KanaExerciseScreen.tsx` - `src/ui/screens/NoKanaExerciseScreen.tsx` - `src/ui/screens/CorrectAnswerResult.tsx` - `src/ui/screens/IncorrectAnswerResult.tsx` - `src/ui/screens/StudyCompleteScreen.tsx` - `src/ui/screens/ProgressScreen.tsx` - `src/ui/components/RomajiInput.tsx`

    Reglas obligatorias: - todo control interactivo debe tener nombre accesible; - todos los campos deben tener `<label>` asociado; - los mensajes de error deben usar `role="alert"`; - los estados informativos deben usar `role="status"`; - el foco debe ser visible; - el orden de tabulación debe coincidir con el flujo visual; - no depender únicamente del color; - los iconos decorativos deben tener `aria-hidden="true"`; - los botones deben ser utilizables con teclado; - el contraste de texto debe cumplir WCAG AA; - no eliminar el indicador visual de foco.

    Herramienta obligatoria: - `axe-core` como dependencia de desarrollo; - ejecutar la validación desde pruebas Vitest con entorno `jsdom`; - crear `src/ui/accessibility/accessibility.test.tsx`.

    Validación automatizada: - ejecutar `npm test -- src/ui/accessibility/accessibility.test.tsx`; - analizar cada pantalla afectada con `axe-core`; - fallar si existen violaciones de nivel crítico o serio; - comprobar roles, nombres accesibles, etiquetas, foco y contraste cuando el entorno lo permita.

    Validación manual complementaria: - comprobar navegación completa usando únicamente teclado; - comprobar foco visible; - comprobar viewport de 375 × 667 píxeles; - documentar en el resultado cualquier criterio que `axe-core` no pueda verificar automáticamente.

## Fase 11: calidad y pruebas

- [x] Completar pruebas unitarias del modelo de kanji
      Objetivo: ampliar la cobertura de `Kanji` sin duplicar las pruebas ya existentes.

      Archivo objetivo:
        - actualizar `src/domain/kanji/Kanji.test.ts`.

      Alcance:
        - no crear otro modelo `Kanji`;
        - no modificar la API pública salvo que una prueba revele un defecto;
        - conservar las pruebas existentes que ya pasan;
        - añadir únicamente casos que todavía no estén cubiertos.

      Casos obligatorios:
        - `id` vacío o compuesto solo por espacios;
        - `character` vacío;
        - `targetReading` inválido;
        - `meaningEs` inválido;
        - `learningOrder` no entero o menor que `1`;
        - `priority` menor que `0` o mayor que `100`;
        - serialización y deserialización de una entidad válida;
        - rechazo de datos serializados inválidos;
        - orden por `priority` descendente;
        - desempate por `learningOrder` ascendente;
        - desempate final por `id` ascendente;
        - comprobación de inmutabilidad.

      Validación:
        - ejecutar `npm test -- src/domain/kanji/Kanji.test.ts`;
        - conservar todas las pruebas existentes;
        - añadir únicamente pruebas que cubran casos ausentes;
        - todas las pruebas deben pasar.

- [x] Crear pruebas unitarias del motor de aprendizaje
      Objetivo: cubrir estados, aciertos, errores, intervalos y selección del siguiente kanji.
      Validación: incluir como mínimo casos de kanji nuevo, acierto consecutivo, error y repaso pendiente.

- [x] Crear pruebas de normalización de romaji
      Objetivo: verificar todas las reglas de comparación definidas por el proyecto.
      Validación: incluir respuestas válidas, inválidas y equivalencias explícitamente configuradas.

- [x] Crear pruebas de integración del flujo de estudio
      Objetivo: comprobar el flujo primera exposición → ejercicio con kana → ejercicio sin kana → resultado → siguiente ejercicio.
      Validación: ejecutar el flujo completo sin intervención manual.

- [x] Crear pruebas de persistencia del progreso
      Objetivo: comprobar que el progreso sobreviva al cierre y reapertura de la aplicación.

      Archivos obligatorios:
        - `src/data/repositories/IndexedDbProgressRepository.persistence.test.ts`
        - actualizar `package.json` y `package-lock.json` para añadir `fake-indexeddb` como dependencia de desarrollo.

      Entorno obligatorio:
        - utilizar `fake-indexeddb` para proporcionar IndexedDB en Vitest;
        - utilizar la base `app-japones`;
        - utilizar la versión `1`;
        - utilizar el object store `kanjiProgress`;
        - utilizar `kanjiId` como clave primaria;
        - borrar la base antes y después de cada prueba.

      Simulación de cierre y reapertura:
        1. crear una instancia de `IndexedDbProgressRepository`;
        2. guardar un progreso;
        3. cerrar la conexión IndexedDB;
        4. crear una nueva instancia del repositorio;
        5. leer el progreso con `get()`;
        6. comprobar que los datos coincidan exactamente.

      Estados obligatorios:
        - `"new"` con contadores en cero;
        - `"kana"` con una racha correcta;
        - `"no-kana"` con aciertos y errores;
        - `"review"` con `lastReviewedAt` y `nextReviewAt`.

      Casos adicionales:
        - progreso inexistente;
        - varios kanji en `getAll()`;
        - reemplazo del mismo `kanjiId`;
        - conservación exacta de timestamps;
        - conservación exacta de contadores y rachas.

      Validación:
        - ejecutar `npm test -- src/data/repositories/IndexedDbProgressRepository.persistence.test.ts`;
        - todas las pruebas deben pasar;
        - no usar mocks del repositorio;
        - comprobar que la lectura posterior a la reapertura provenga de IndexedDB persistente.

- [x] Crear validación automática de integridad de datos
      Objetivo: validar la estructura completa del catálogo, el progreso persistido y el historial de respuestas, detectando referencias inválidas y datos incoherentes.

      Archivos obligatorios:
        - `src/data/integrity/DataIntegrityValidator.ts`
        - `src/data/integrity/DataIntegrityValidator.test.ts`

      API obligatoria:
        ```ts
        validateCatalogIntegrity(records: unknown): IntegrityValidationResult

        validateProgressIntegrity(
          records: unknown,
          catalogIds: readonly string[],
          nowMs: number,
        ): IntegrityValidationResult

        validateAnswerHistoryIntegrity(
          records: unknown,
          catalogIds: readonly string[],
          nowMs: number,
        ): IntegrityValidationResult
        ```

      Tipos obligatorios:
        ```ts
        type IntegrityCollection = 'catalog' | 'progress' | 'answers'

        type IntegrityErrorCode =
          | 'INVALID_ROOT'
          | 'INVALID_RECORD'
          | 'MISSING_FIELD'
          | 'INVALID_TYPE'
          | 'EMPTY_VALUE'
          | 'DUPLICATE_ID'
          | 'DUPLICATE_CHARACTER'
          | 'INVALID_REFERENCE'
          | 'INVALID_STATE'
          | 'INVALID_COUNT'
          | 'INVALID_TIMESTAMP'
          | 'FUTURE_TIMESTAMP'
          | 'INVALID_DATE_ORDER'

        interface IntegrityValidationError {
          collection: IntegrityCollection
          index: number
          field: string
          code: IntegrityErrorCode
          message: string
        }

        interface IntegrityValidationResult {
          valid: boolean
          errors: IntegrityValidationError[]
        }
        ```

      Reglas comunes:
        - la raíz debe ser un arreglo; si no, devolver `INVALID_ROOT` con índice `-1`;
        - cada elemento debe ser un objeto no nulo y no puede ser un arreglo;
        - acumular todos los errores sin lanzar excepciones;
        - conservar el índice original de cada elemento;
        - `valid` es `true` únicamente cuando `errors` está vacío.

      Reglas del catálogo:
        - reutilizar `validateKanjiRecords`;
        - propagar sus errores conservando índice, campo y código;
        - rechazar `id` duplicado con `DUPLICATE_ID`;
        - rechazar `character` duplicado con `DUPLICATE_CHARACTER`;
        - rechazar `targetReading.kana` o `targetReading.romaji` ausentes, no textuales o vacíos;
        - rechazar equivalencias vacías o repetidas;
        - rechazar `meaningEs.text` ausente, no textual, vacío o marcador ficticio.

      Contrato exacto de progreso (`KanjiProgress`):
        - campos obligatorios:
          `kanjiId`, `state`, `correctCount`, `incorrectCount`,
          `correctStreak`, `incorrectStreak`, `lastReviewedAt`,
          `nextReviewAt`;
        - `kanjiId`: cadena no vacía e incluida en `catalogIds`; de lo contrario `INVALID_REFERENCE`;
        - no puede haber dos registros con el mismo `kanjiId`; el segundo produce `DUPLICATE_ID`;
        - `state` solo puede ser `new`, `kana`, `no-kana` o `review`; de lo contrario `INVALID_STATE`;
        - los cuatro contadores deben ser enteros mayores o iguales a cero; de lo contrario `INVALID_COUNT`;
        - `lastReviewedAt` y `nextReviewAt` deben ser `null` o timestamps Unix en milisegundos enteros;
        - un timestamp inválido produce `INVALID_TIMESTAMP`;
        - un timestamp mayor que `nowMs` produce `FUTURE_TIMESTAMP`;
        - si ambos timestamps existen, `nextReviewAt` no puede ser menor que `lastReviewedAt`; produce `INVALID_DATE_ORDER`.

      Contrato exacto de respuesta (`AnswerRecord`):
        - campos obligatorios:
          `id`, `kanjiId`, `submittedAnswer`, `isCorrect`,
          `answeredAt`, `learningState`;
        - `id`: cadena no vacía; su ausencia o tipo incorrecto produce `MISSING_FIELD`, `INVALID_TYPE` o `EMPTY_VALUE`;
        - no puede haber dos respuestas con el mismo `id`; el segundo produce `DUPLICATE_ID`;
        - `kanjiId`: cadena no vacía incluida en `catalogIds`; de lo contrario `INVALID_REFERENCE`;
        - `submittedAnswer`: debe ser una cadena; no se rechaza una cadena vacía porque representa un envío sin respuesta;
        - `isCorrect`: debe ser booleano; de lo contrario `INVALID_TYPE`;
        - `answeredAt`: entero Unix en milisegundos mayor que cero y no mayor que `nowMs`;
        - timestamp inválido produce `INVALID_TIMESTAMP`;
        - timestamp futuro produce `FUTURE_TIMESTAMP`;
        - `learningState` solo puede ser `new`, `kana`, `no-kana` o `review`; de lo contrario `INVALID_STATE`.

      Restricciones:
        - no modificar ni normalizar los datos de entrada;
        - no eliminar duplicados;
        - no ordenar las colecciones;
        - no modificar entidades ni repositorios existentes;
        - `catalogIds` debe tratarse como conjunto de referencias válidas.

      Fixtures obligatorios:
        - catálogo válido;
        - catálogo con `id` y `character` duplicados;
        - catálogo con lectura vacía y significado vacío;
        - progreso válido en cada estado;
        - progreso con campo ausente, tipo incorrecto, estado inválido y contador negativo;
        - progreso con `kanjiId` inexistente;
        - progreso duplicado;
        - progreso con timestamp futuro y fechas invertidas;
        - respuesta válida correcta e incorrecta;
        - respuesta con campo ausente, tipo incorrecto y estado inválido;
        - respuesta con `kanjiId` inexistente;
        - respuesta duplicada;
        - respuesta con `answeredAt` futuro o inválido;
        - registros `null`, primitivos y arreglos;
        - colecciones vacías válidas.

      Validación obligatoria:
        - ejecutar:
          `npm test -- src/data/integrity/DataIntegrityValidator.test.ts`
        - todas las pruebas deben pasar;
        - verificar que cada error contenga `collection`, `index`, `field`, `code` y `message`;
        - ejecutar `git diff --check`.

## Fase 12: preparación de producción

- [x] Revisar configuración de producción
      Objetivo: verificar que la aplicación pueda generarse y ejecutarse como producción sin configuraciones exclusivas de desarrollo.

      Alcance obligatorio:
        - `package.json` y `package-lock.json`;
        - `vite.config.ts`;
        - `tsconfig.json`, `tsconfig.app.json` y `tsconfig.node.json`;
        - configuración PWA/service worker;
        - imports y código de `src/`;
        - archivos `.env*` versionados;
        - configuración de pruebas y herramientas de desarrollo.

      Criterios concretos:
        - `npm run build` debe completar sin errores TypeScript ni Vite;
        - el build debe generar `dist/`;
        - no debe haber secretos, tokens, contraseñas ni credenciales en el repositorio;
        - no deben existir URLs de localhost, puertos de desarrollo ni rutas absolutas locales en el bundle de producción;
        - no deben quedar `console.log`, `debugger` ni mocks activos en código de producción;
        - no deben activarse Vitest, jsdom, fake-indexeddb ni herramientas de prueba durante `npm run build`;
        - no deben incluirse servicios de analítica, publicidad, autenticación, pagos o backend;
        - las dependencias de ejecución deben estar en `dependencies` y las herramientas de desarrollo en `devDependencies`;
        - no se deben cambiar las reglas de IndexedDB, PWA ni funcionamiento offline definido por la arquitectura;
        - la configuración de TypeScript debe mantener `strict: true` y no introducir `any` para ocultar errores;
        - el service worker y el manifiesto PWA deben seguir siendo generados correctamente.

      Entregable obligatorio:
        - crear `docs/PRODUCTION-CHECKLIST.md`;
        - registrar cada criterio con estado `PASS`, `FAIL` o `N/A`;
        - incluir los comandos ejecutados y sus resultados;
        - listar explícitamente cualquier cambio realizado en configuración;
        - si no se requieren cambios, indicarlo expresamente;
        - incluir la fecha de revisión y la versión de Node/npm utilizada.

      Restricciones:
        - no añadir servicios externos;
        - no modificar la lógica funcional de aprendizaje;
        - no eliminar pruebas existentes;
        - no ocultar fallos mediante exclusiones de TypeScript o Vite;
        - cualquier cambio de configuración debe ser mínimo y justificarse en el checklist.

      Validación obligatoria:
        - ejecutar `npm test`;
        - ejecutar `npm run build`;
        - ejecutar `git diff --check`;
        - comprobar que exista `dist/`;
        - revisar que no haya secretos ni referencias a localhost:
          ```powershell
          rg -n -i "localhost|127\.0\.0\.1|password|passwd|secret|token|api[_-]?key|debugger|console\.log" src package.json vite.config.ts .env* 2>$null
          ```
        - todas las pruebas y el build deben finalizar correctamente;
        - marcar la tarea como completada solo cuando `docs/PRODUCTION-CHECKLIST.md` esté creado y todos los criterios aplicables tengan estado `PASS`.

- [x] Revisar manejo de errores
      Objetivo: manejar de forma controlada los fallos de datos, almacenamiento y lógica durante el uso de la aplicación, sin cierres inesperados ni mensajes técnicos al usuario.

      Componentes y módulos afectados:
        - `src/data/kanji/KanjiDataImporter.ts`
        - `src/data/integrity/DataIntegrityValidator.ts`
        - `src/data/repositories/IndexedDbProgressRepository.ts`
        - `src/data/repositories/IndexedDbStudyRepository.ts`
        - `src/data/repositories/IndexedDbAppSettingsRepository.ts`
        - `src/learning/DefaultStudySession.ts`
        - `src/ui/flows/StudyFlow.tsx`
        - `src/ui/flows/ProgressFlow.tsx`
        - `src/ui/flows/OnboardingFlow.tsx`
        - `src/ui/components/ErrorMessage.tsx` (crear si no existe)
        - pruebas correspondientes en cada módulo afectado.

      Fallos obligatorios y comportamiento esperado:

        1. Catálogo inválido o importación fallida:
           - capturar `KanjiDataImportError`;
           - no iniciar la sesión;
           - mostrar: `No se pudieron cargar los datos de kanji.`;
           - mostrar una acción `Reintentar`;
           - no mostrar stack trace, rutas locales ni detalles internos.

        2. Fallo al abrir, leer o guardar IndexedDB:
           - capturar la excepción del repositorio;
           - conservar en memoria el estado visible actual;
           - mostrar: `No se pudo guardar tu progreso. Inténtalo de nuevo.`;
           - permitir `Reintentar`;
           - no avanzar al siguiente ejercicio hasta confirmar el guardado;
           - no marcar la respuesta como persistida si el guardado falla.

        3. Fallo al iniciar o recuperar una sesión:
           - mostrar: `No se pudo recuperar la sesión.`;
           - ofrecer `Volver a intentar` y `Volver al inicio`;
           - limpiar únicamente el estado transitorio de la pantalla;
           - no borrar progreso persistido.

        4. Fallo al registrar una respuesta:
           - conservar el kanji y la respuesta introducida;
           - mostrar: `No se pudo registrar la respuesta.`;
           - permitir reintentar el envío sin duplicar el `AnswerRecord`;
           - no mostrar la pantalla de resultado hasta completar el registro.

        5. Estado de pantalla imposible o datos ausentes:
           - no lanzar un error visible del framework;
           - mostrar: `No hay un ejercicio disponible.`;
           - ofrecer navegación a inicio;
           - registrar el detalle únicamente mediante el mecanismo de diagnóstico ya existente, sin datos sensibles.

      Contrato visual de `ErrorMessage`:
        - props:
          `message: string`,
          `onRetry?: () => void`,
          `onBack?: () => void`;
        - usar `role="alert"`;
        - el mensaje debe ser visible, textual y no depender solo del color;
        - el botón de reintento debe tener nombre accesible;
        - no renderizar objetos Error directamente.

      Reglas generales:
        - ningún error debe dejar una promesa rechazada sin manejar en los flujos de UI;
        - no usar `alert()`;
        - no exponer `error.stack`, rutas, nombres de tablas, URLs ni mensajes de IndexedDB;
        - los reintentos deben ser idempotentes;
        - no duplicar respuestas ni incrementar contadores dos veces;
        - no borrar datos existentes como recuperación automática;
        - los errores deben conservarse en el estado de la vista hasta que el usuario reintente o abandone.

      Pruebas obligatorias:
        - importar un catálogo inválido;
        - rechazar un catálogo con referencias inválidas;
        - fallar `get`, `getAll` y `put` de IndexedDB;
        - fallar la recuperación de sesión;
        - fallar el guardado de una respuesta;
        - comprobar que el usuario ve exactamente los mensajes definidos;
        - comprobar que aparecen `Reintentar` y `Volver al inicio` cuando corresponda;
        - comprobar que no se avanza ni se duplica el progreso tras un fallo;
        - comprobar que no se muestran stack traces ni detalles técnicos;
        - comprobar accesibilidad del mensaje mediante `role="alert"` y nombres accesibles.

      Validación obligatoria:
        - ejecutar las pruebas unitarias y de interfaz afectadas;
        - ejecutar `npm test`;
        - ejecutar `npm run build`;
        - ejecutar `git diff --check`;
        - marcar la tarea como completada solo si todas las pruebas pasan y cada fallo obligatorio tiene cobertura.

- [x] Ejecutar validación final del MVP
      Objetivo: verificar automáticamente y manualmente el flujo principal de aprendizaje y la persistencia del progreso.

      Alcance:
        - flujo de primera exposición;
        - ejercicio con kana;
        - evaluación de respuesta;
        - resultado correcto e incorrecto;
        - ejercicio sin kana;
        - registro del progreso;
        - programación del siguiente repaso;
        - cierre y reapertura de la aplicación;
        - recuperación del progreso desde IndexedDB.

      Validación automatizada obligatoria:
        - ejecutar:
          `npm test -- src/ui/flows/StudyFlow.integration.test.tsx`
        - ejecutar:
          `npm test -- src/data/repositories/IndexedDbProgressRepository.persistence.test.ts`
        - ejecutar:
          `npm test`
        - ejecutar:
          `npm run build`
        - todas las pruebas deben pasar;
        - el build debe generar `dist/`.

      Fallo controlado reproducible:
        - implementar un adaptador de prueba activado únicamente cuando
          `import.meta.env.DEV` sea `true` y la URL contenga
          `?simulateStorageError=1`;
        - con ese parámetro, la siguiente operación de lectura o guardado de
          IndexedDB debe rechazar con un `DOMException` de tipo
          `QuotaExceededError`;
        - el adaptador no debe incluirse ni activarse en el build de producción;
        - eliminar el parámetro de la URL debe restaurar el comportamiento normal;
        - no modificar ni borrar datos reales automáticamente.

      Validación manual del fallo:
        1. ejecutar `npm run dev -- --host 127.0.0.1`;
        2. abrir la aplicación en Chrome o Edge con viewport 375x667;
        3. añadir `?simulateStorageError=1` a la URL;
        4. iniciar un ejercicio y enviar una respuesta;
        5. comprobar que aparece exactamente:
           `No se pudo guardar tu progreso. Inténtalo de nuevo.`;
        6. comprobar que el ejercicio activo y la respuesta permanecen visibles;
        7. comprobar que aparece el botón accesible `Reintentar`;
        8. pulsar `Reintentar` y verificar que el fallo se reproduce sin duplicar
           el `AnswerRecord`;
        9. quitar `?simulateStorageError=1`, recargar y repetir el envío;
        10. comprobar que el guardado funciona y que la aplicación avanza al
            resultado correspondiente.

      Entregable obligatorio:
        - crear `docs/FINAL-MVP-VALIDATION.md`;
        - registrar fecha, commit validado, sistema operativo, versión de Node/npm y navegador;
        - incluir una tabla con cada paso, resultado esperado, resultado observado y estado `PASS` o `FAIL`;
        - incluir los comandos automatizados ejecutados y sus resultados;
        - incluir cualquier incidencia encontrada y su resolución;
        - declarar explícitamente si el MVP está `APTO` o `NO APTO`.

      Criterios de aceptación:
        - la prueba automatizada de integración pasa;
        - la prueba de persistencia pasa;
        - `npm test` y `npm run build` pasan;
        - el flujo manual completo termina sin errores;
        - el progreso sobrevive al cierre y reapertura;
        - no se pierde ni duplica una respuesta;
        - `docs/FINAL-MVP-VALIDATION.md` contiene todos los resultados;
        - marcar la tarea como completada solo si todos los pasos aplicables tienen estado `PASS`.

## Fase 13: diseño visual basado en ajolote

Reglas generales de la fase:

- crear una interfaz elegante, clara y mobile-first;
- usar el ajolote como elemento visual/mascota, no como logotipo definitivo;
- no generar todavía un logo, nombre comercial ni identidad de marca final;
- no cambiar las reglas del motor de aprendizaje ni los contratos de persistencia;
- mantener accesibilidad WCAG 2.1 AA;
- no añadir servicios externos ni dependencias de diseño sin justificarlas;
- conservar el funcionamiento offline y PWA.

- [x] Definir el sistema visual de la aplicación
      Archivos obligatorios: - `docs/VISUAL-DESIGN.md` - `src/ui/styles/tokens.css`

      Contenido obligatorio:
        - paleta inspirada en ajolote: rosa coral, rosa claro, azul agua, crema y carbón;
        - colores con nombres semánticos: `--color-bg`, `--color-surface`, `--color-primary`, `--color-accent`, `--color-text`, `--color-success`, `--color-error`;
        - tipografía del sistema sin descargar fuentes externas;
        - escala de espaciado de 4, 8, 12, 16, 24 y 32 píxeles;
        - radios, sombras, tamaños de controles y estados de foco;
        - reglas para modo claro y contraste;
        - ejemplos de uso en las pantallas existentes.

      Validación:
        - comprobar que todos los tokens estén definidos;
        - comprobar que el contraste de texto normal sea al menos 4.5:1;
        - ejecutar `npm test` y `npm run build`.

- [x] Crear la ilustración de mascota ajolote
      Archivos obligatorios: - `src/ui/components/AxolotlMascot.tsx` - `src/ui/components/AxolotlMascot.test.tsx` - `src/ui/components/AxolotlMascot.css`

      Contrato:
        ```ts
        type AxolotlMascotProps = {
          size?: 'sm' | 'md' | 'lg'
          mood?: 'friendly' | 'encouraging' | 'celebrating' | 'calm'
          decorative?: boolean
        }
        ```

      Reglas:
        - ilustración original implementada como SVG o CSS local;
        - no usar todavía un logotipo;
        - si `decorative` es `true`, usar `aria-hidden="true"`;
        - si `decorative` es `false`, proporcionar nombre accesible;
        - no incluir texto dentro de la ilustración;
        - soportar los cuatro estados emocionales sin cambiar el layout.

      Pruebas:
        - renderizar todos los tamaños y estados;
        - comprobar `aria-hidden` o nombre accesible;
        - comprobar que no se soliciten recursos de red externos.

- [x] Crear componentes visuales reutilizables
      Archivos obligatorios: - `src/ui/components/AppShell.tsx` - `src/ui/components/PrimaryButton.tsx` - `src/ui/components/ProgressCard.tsx` - pruebas correspondientes.

      Reglas:
        - `AppShell` debe incluir encabezado, contenido principal y navegación inferior móvil;
        - `PrimaryButton` debe tener estados normal, hover, focus-visible, disabled y loading;
        - `ProgressCard` debe mostrar título, valor, descripción y estado semántico;
        - todos los controles deben ser utilizables con teclado;
        - no depender únicamente del color para comunicar estados.

      Validación:
        - pruebas de renderizado y estados;
        - comprobar nombres accesibles;
        - ejecutar las pruebas de accesibilidad existentes.

- [x] Rediseñar las pantallas de estudio
      Componentes afectados: - `src/ui/screens/FirstExposureScreen.tsx` - `src/ui/screens/KanaExerciseScreen.tsx` - `src/ui/screens/NoKanaExerciseScreen.tsx` - `src/ui/screens/CorrectAnswerResult.tsx` - `src/ui/screens/IncorrectAnswerResult.tsx`

      Reglas visuales:
        - usar `AppShell` y los tokens definidos;
        - mostrar el ajolote con un estado emocional coherente;
        - mantener visible el kanji y la acción principal;
        - separar visualmente contenido, ayuda y acción;
        - conservar exactamente las props y callbacks existentes;
        - no alterar la lógica de evaluación, progreso o navegación.

      Validación:
        - las pruebas existentes deben continuar pasando;
        - añadir pruebas de presencia del contenido principal y acción primaria;
        - comprobar foco visible y orden lógico de tabulación.

- [x] Rediseñar progreso y onboarding
      Componentes afectados: - `src/ui/screens/ProgressScreen.tsx` - `src/ui/screens/OnboardingScreen.tsx` - `src/ui/components/PendingReviewsIndicator.tsx`

      Reglas:
        - mostrar el progreso en tarjetas legibles;
        - mantener textos exactos y estados accesibles;
        - incluir la mascota sin ocultar información importante;
        - conservar carga, error, reintento y navegación actuales;
        - el indicador de repasos debe seguir mostrando el valor real.

      Validación:
        - pruebas de datos cargados, estado vacío y error;
        - pruebas responsive para 375x667 y 1280x800;
        - ejecutar pruebas de accesibilidad.

- [x] Adaptar el diseño a móvil y escritorio
      Archivos obligatorios: - `src/ui/styles/layout.css` - `src/ui/styles/tokens.css` - pruebas o documentación en `docs/VISUAL-DESIGN.md`.

      Criterios:
        - en 375x667 no debe existir desplazamiento horizontal;
        - los botones principales deben tener al menos 44x44 píxeles;
        - el contenido debe usar un ancho máximo de 960 píxeles en escritorio;
        - la navegación móvil debe permanecer accesible;
        - respetar `prefers-reduced-motion`;
        - las animaciones no deben ser necesarias para entender el estado.

      Validación:
        - comprobación manual en Chrome o Edge;
        - ejecutar `npm run build`;
        - documentar los tamaños revisados.

- [x] Ejecutar revisión visual y de accesibilidad de la Fase 13
      Entregable: - actualizar `docs/VISUAL-DESIGN.md` con capturas o una checklist de cada pantalla; - registrar viewport, navegador, fecha y resultado; - documentar cualquier defecto pendiente.

      Validación obligatoria:
        - ejecutar `npm test`;
        - ejecutar `npm run build`;
        - ejecutar `git diff --check`;
        - ejecutar las pruebas de `axe-core`;
        - comprobar foco visible, contraste, nombres accesibles y navegación por teclado;
        - comprobar manualmente 375x667 y 1280x800;
        - marcar la tarea como completada solo si no hay regresiones funcionales ni accesibles.

## Fase 14: aplicación de escritorio para Windows

Reglas generales:

- reutilizar la aplicación React/Vite existente;
- usar Tauri 2 como contenedor de escritorio;
- generar únicamente Windows x64 en esta fase;
- no modificar la lógica de aprendizaje ni los repositorios;
- mantener funcionamiento offline;
- no crear todavía versiones Android o Apple;
- no crear todavía el logo definitivo;
- usar un icono temporal basado en la mascota ajolote;
- no incluir analítica, publicidad, autenticación ni servicios externos.

- [x] Preparar y verificar el entorno de compilación de Windows
      Objetivo: comprobar que el equipo puede compilar una aplicación Tauri 2 antes de integrarla en este repositorio.

      Requisitos:
        - Windows 10 u 11 de 64 bits;
        - Node.js y npm;
        - Rust estable mediante `rustup`;
        - Microsoft Visual Studio Build Tools con:
          - Desktop development with C++;
          - Windows 10/11 SDK;
        - WebView2 Runtime Evergreen.

      Entregable:
        - crear o actualizar `docs/WINDOWS-DESKTOP.md`;
        - registrar fecha, sistema operativo, arquitectura y versiones de:
          Node.js, npm, Rust, Cargo, `@tauri-apps/cli` y WebView2;
        - registrar los comandos ejecutados y sus resultados;
        - documentar cualquier requisito faltante sin modificar todavía la aplicación.

      Comprobación de herramientas:
        ```powershell
        node --version
        npm --version
        rustc --version
        cargo --version
        rustup show active-toolchain
        npx @tauri-apps/cli@2 --version
        ```

      Comprobación de Visual Studio Build Tools:
        ```powershell
        Get-Command cl.exe -ErrorAction SilentlyContinue
        Get-Command link.exe -ErrorAction SilentlyContinue
        ```
        - ambos comandos deben devolver una ruta válida;
        - si no devuelven ruta, iniciar PowerShell desde
          `Developer PowerShell for VS` o instalar el workload requerido.

      Comprobación exacta de WebView2:
        ```powershell
        $roots = @(
          'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients',
          'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients',
          'HKCU:\Software\Microsoft\EdgeUpdate\Clients'
        )

        $webView2 = foreach ($root in $roots) {
          Get-ChildItem $root -ErrorAction SilentlyContinue |
            ForEach-Object {
              Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
            } |
            Where-Object {
              $_.name -match 'WebView2'
            } |
            Select-Object name, pv
        }

        $webView2
        if (-not $webView2) {
          throw 'WebView2 Runtime no encontrado.'
        }
        ```
        - debe aparecer `Microsoft Edge WebView2 Runtime`;
        - `pv` debe contener una versión numérica;
        - registrar ese valor en `docs/WINDOWS-DESKTOP.md`.

      Comprobación de compilación Tauri antes de integrar la aplicación:
        - no modificar todavía `src/`, `src-tauri/` ni `package.json` del proyecto;
        - crear un proyecto Tauri desechable fuera del repositorio:
          ```powershell
          $smokePath = Join-Path $env:TEMP 'app-japones-tauri-smoke'
          if (Test-Path $smokePath) {
            Remove-Item -LiteralPath $smokePath -Recurse -Force
          }

          npm create tauri-app@latest $smokePath
          ```
        - seleccionar durante el asistente:
          - TypeScript/JavaScript;
          - Vite;
          - npm;
          - plantilla mínima;
        - compilar el proyecto desechable:
          ```powershell
          Push-Location $smokePath
          npm install
          npm run tauri build
          Pop-Location
          ```
        - la comprobación es correcta solo si `npm run tauri build` termina con código 0 y crea un instalador dentro de:
          `src-tauri\target\release\bundle\`;
        - eliminar el proyecto desechable después de registrar el resultado.

      Restricciones:
        - no integrar Tauri todavía;
        - no modificar la lógica de aprendizaje;
        - no instalar Android Studio, Xcode ni herramientas móviles;
        - no aceptar una comprobación basada únicamente en `rustc`;
        - no marcar la tarea como completada si WebView2 o la compilación smoke fallan.

      Validación final:
        - ejecutar todos los comandos anteriores;
        - ejecutar `git diff --check`;
        - confirmar que el repositorio no tenga cambios funcionales;
        - marcar la tarea como completada únicamente si las herramientas,
          WebView2 y la compilación Tauri desechable tienen estado `PASS`.

- [x] Integrar Tauri 2 con Vite
      Archivos obligatorios: - `src-tauri/tauri.conf.json`; - `src-tauri/Cargo.toml`; - `src-tauri/src/main.rs`; - configuración necesaria en `package.json`; - actualización de `docs/WINDOWS-DESKTOP.md`.

      Reglas:
        - el frontend de desarrollo debe usar el servidor Vite existente;
        - la compilación debe usar `dist/`;
        - configurar una ventana inicial de 1280x800;
        - tamaño mínimo de 375x667;
        - impedir ventanas múltiples;
        - permitir almacenamiento local e IndexedDB;
        - no habilitar comandos nativos que la aplicación no necesite;
        - mantener una política de seguridad restrictiva.

      Validación:
        - `npm run build`;
        - `npm run tauri -- info`;
        - comprobar que Tauri detecte correctamente el frontend.

- [x] Añadir iconos temporales de la aplicación
      Archivos obligatorios: - `src-tauri/icons/`; - documentación de los archivos usados.

      Reglas:
        - usar una ilustración original del ajolote;
        - generar iconos `.ico` para Windows;
        - no presentarlos como logo definitivo;
        - conservar la misma identidad visual en ventana, instalador y accesos directos.

      Validación:
        - comprobar que el instalador incluya el icono;
        - comprobar que no haya referencias a rutas locales;
        - ejecutar `git diff --check`.

- [x] Crear scripts de desarrollo y empaquetado
      Scripts obligatorios en `package.json`: - `tauri:dev`; - `tauri:build`; - `tauri:info`.

      Reglas:
        - `tauri:dev` debe abrir la aplicación de escritorio conectada a Vite;
        - `tauri:build` debe generar instaladores Windows;
        - no reemplazar los scripts `dev`, `test` ni `build`;
        - documentar los artefactos generados.

      Validación:
        - ejecutar `npm test`;
        - ejecutar `npm run build`;
        - ejecutar `npm run tauri:build`;
        - comprobar que exista al menos uno de estos artefactos:
          - `src-tauri/target/release/bundle/msi/*.msi`;
          - `src-tauri/target/release/bundle/nsis/*.exe`.

- [x] Verificar persistencia y funcionamiento offline en Windows
      Entorno: - Windows 10 u 11 x64; - instalador generado por Tauri; - aplicación sin conexión de red.

      Casos obligatorios:
        - instalar la aplicación;
        - abrirla sin servidor Vite;
        - completar onboarding;
        - realizar una sesión de estudio;
        - cerrar y volver a abrir la aplicación;
        - comprobar que el progreso persista en IndexedDB;
        - desconectar la red;
        - comprobar que el flujo principal siga funcionando;
        - desinstalar la aplicación;
        - comprobar que el desinstalador finalice correctamente.

      Entregable:
        - registrar cada caso en `docs/WINDOWS-DESKTOP.md`;
        - incluir resultado `PASS` o `FAIL`;
        - registrar versión del instalador y sistema operativo utilizado.

- [x] Verificar seguridad y distribución del ejecutable
      Criterios: - el bundle no debe contener secretos; - no debe incluir `localhost` ni URLs de desarrollo; - no debe abrir puertos de escucha en producción; - no debe solicitar permisos administrativos salvo durante instalación; - el ejecutable debe funcionar con el usuario estándar; - documentar que el instalador no está firmado digitalmente en esta fase; - documentar que la firma de código será una tarea futura.

      Validación:
        ```powershell
        rg -n -i "localhost|127\.0\.0\.1|password|secret|token|api[_-]?key|debugger|console\.log" src src-tauri package.json
        ```
        - ejecutar `npm run build`;
        - ejecutar `npm run tauri:build`;
        - comprobar el instalador en una máquina o usuario limpio.

- [x] Integrar la primera exposición de kanji nuevos durante una sesión
      Archivos principales: `src/ui/flows/StudyFlow.tsx`, `src/ui/App.tsx` y `src/ui/flows/StudyFlow.integration.test.tsx`. Reutilizar `FirstExposureFlow` y `startFirstExposure`.

      Comportamiento: cuando `session.next()` devuelva un prompt con `state: "new"`, mostrar la primera exposición de ese kanji. Al continuar, guardar la transición `new → kana` en IndexedDB y mostrar el ejercicio con kana del mismo kanji. Si no quedan ejercicios, mostrar la pantalla de sesión completada, nunca «No hay un ejercicio disponible» por recibir un prompt `new`.

      Pruebas de aceptación:
        - reproducir una sesión con al menos dos kanji;
        - responder correctamente el primero y pulsar «Continuar»;
        - verificar que aparece la primera exposición del segundo kanji;
        - continuar y verificar que aparece su ejercicio con kana;
        - verificar que IndexedDB guarda el estado `kana`;
        - verificar que no aparece `STUDY_EXERCISE_UNAVAILABLE` ni se duplica ninguna respuesta.

      Validación: ejecutar la prueba de integración, `npm test`, `npm run build` y `git diff --check`.

- [ ] Validar y documentar la aplicación Windows
      Entregable final: - completar `docs/WINDOWS-DESKTOP.md`; - incluir requisitos, instalación, ejecución, desinstalación,
      persistencia, modo offline, limitaciones y artefactos; - registrar fecha, commit, versiones y resultados.

      Validación obligatoria:
        - `npm test`;
        - `npm run build`;
        - `npm run tauri:build`;
        - `git diff --check`;
        - instalación y desinstalación manual;
        - prueba offline;
        - prueba de persistencia después de cerrar y abrir;
        - marcar la tarea como completada solo cuando todos los casos tengan `PASS`.

## Fase 15: práctica continua con los 10 kanji actuales

Objetivo de la fase: permitir estudiar indefinidamente los 10 kanji existentes,
evitar que la sesión se agote por tener repasos futuros y asegurar que los
kanji fallados regresen más tarde, no inmediatamente. Cuando el usuario acierte
los 10 kanji de una vuelta, ofrecer continuar o terminar voluntariamente.

Reglas generales:

- esta fase se limita a los 10 registros actuales de `src/data/kanji.initial.json`;
- no añadir kanji ni cambiar su contenido lingüístico;
- mantener el progreso y el algoritmo persistente de intervalos existentes;
- separar la cola temporal de reintentos de sesión de `nextReviewAt`: un
  reintento dentro de la sesión no debe alterar el intervalo persistido;
- no detener una sesión solo porque todos los `nextReviewAt` sean futuros;
- la aplicación debe ofrecer «Volver al inicio» como decisión visible del usuario y cerrar la sesión antes de navegar.

- [x] Definir y probar el orden ponderado de una vuelta de estudio
      Objetivo: recorrer los 10 kanji en un orden mezclado que cambie entre
      sesiones, pero favorezca gradualmente los más olvidados.

      Archivos principales: `src/learning/ReviewEngine.ts`,
      `src/learning/selectNextKanji.ts`, sus pruebas y `docs/LEARNING-ORDER.md`.

      Contrato de aleatoriedad:
        - definir una interfaz inyectable `RandomSource` cuyo método `next()`
          devuelva un número en `[0, 1)`;
        - permitir inyectar semilla/generador en `ReviewEngine` y las pruebas;
        - en producción, crear una semilla por sesión con `crypto.getRandomValues`
          y usar un PRNG local sin dependencias; no llamar `Math.random()`;
        - con la misma semilla, estado del catálogo y progreso, producir la misma
          secuencia; semillas distintas deben poder producir órdenes distintos.

      Reglas de una vuelta:
        - una vuelta contiene los 10 kanji actuales exactamente una vez en su
          cola inicial, sin repetir ni omitir registros;
        - seleccionar la cola mediante muestreo ponderado sin reemplazo;
        - calcular para cada kanji con fechas válidas
          `ratio = max(0, now - lastReviewedAt) / max(1, nextReviewAt - lastReviewedAt)`;
          asignar `weight = 1 + min(3, ratio)`;
        - si `lastReviewedAt` o `nextReviewAt` es `null`, o el intervalo no es
          positivo, asignar `weight = 1`;
        - recalcular pesos al iniciar cada vuelta; un kanji con más tiempo
          transcurrido respecto de su intervalo tiene más probabilidad de salir
          antes, mientras que los recién repasados conservan una probabilidad
          menor pero nunca igual a cero;
        - desempatar exclusivamente mediante `RandomSource`, no por orden de
          inserción accidental.

      Validación:
        - probar peso base, recién repasado, vencido y muy vencido;
        - con semilla fija, comprobar secuencia repetible y cobertura exacta de
          los 10 kanji sin duplicados en la cola inicial;
        - con semillas distintas, comprobar que pueden variar las secuencias;
        - comprobar que no se usa `Math.random()` y que no se mutan entradas;
        - actualizar `docs/LEARNING-ORDER.md` para describir el algoritmo y sus
          límites sin afirmar que predice científicamente el olvido.

- [ ] Reprogramar los kanji fallados para retomarlos más tarde en la sesión
      Objetivo: continuar después de un error y volver a presentar ese kanji con
      suficiente separación para que no aparezca en un bucle inmediato.

      Archivos principales: `src/learning/DefaultStudySession.ts`,
      `src/learning/StudySession.ts`, `src/learning/DefaultStudySession.test.ts`
      y las pruebas de integración de `src/ui/flows/StudyFlow`.

      Reglas:
        - al fallar, conservar el comportamiento existente de registro de
          respuesta y actualización del progreso persistente;
        - agregar el kanji fallado a una cola temporal de reintento de la sesión;
        - no volver a mostrarlo hasta que se hayan respondido correctamente al
          menos 5 kanji distintos desde ese error; si quedan kanji de la vuelta
          inicial, deben presentarse antes del reintento;
        - al cumplir la separación, reintegrarlo a la cola usando el mismo
          orden ponderado; si hay varios fallados, ninguno puede adelantarse a
          su propia separación mínima;
        - un nuevo error del mismo kanji vuelve a iniciar su separación mínima;
        - después de un error, mantener la sugerencia de descanso con las
          acciones accesibles «Seguir practicando» y «Volver al inicio»;
        - distinguir el reintento de sesión del próximo repaso persistido; no
          escribir un `nextReviewAt` inmediato para forzar la repetición.

      Validación:
        - probar que el kanji fallado no aparece en las siguientes 5 respuestas
          y sí puede aparecer después;
        - probar varios fallos intercalados, fallar el mismo kanji dos veces,
          persistencia fallida y reintento de guardado sin duplicar respuestas;
        - probar que reiniciar una sesión no crea reintentos inmediatos ni cambia
          los plazos persistentes.

- [ ] Mostrar la opción de continuar después de acertar los 10 kanji
      Objetivo: informar que se completó una vuelta correcta sin convertirlo en
      un límite obligatorio para la práctica.

      Archivos principales: `src/learning/DefaultStudySession.ts`,
      `src/ui/flows/StudyFlow.tsx`, la pantalla de final de vuelta y sus pruebas.

      Texto exacto:
        `Has acertado todos los kanjis, ¿deseas seguir practicando?`

      Comportamiento:
        - mostrar el mensaje cuando cada uno de los 10 kanji tenga al menos una
          respuesta correcta en la vuelta actual y no queden reintentos fallidos
          pendientes;
        - mostrar dos acciones: `Seguir practicando` y `Volver al inicio`;
        - al seguir, iniciar otra vuelta con una nueva semilla/mezcla ponderada,
          sin borrar progreso, historial ni plazos de repaso;
        - al terminar, cerrar la sesión normalmente;
        - no mostrar el mensaje después de una vuelta con respuestas incorrectas
          hasta que esos kanji hayan sido retomados y respondidos correctamente;
        - si el guardado del progreso falla, no declarar completa la vuelta.

      Validación:
        - prueba de integración de varias vueltas consecutivas;
        - comprobar el texto exacto, ambas acciones, nuevo orden, progreso
          persistido y que «Volver al inicio» finalice sin crear otra vuelta;
        - cubrir vueltas con errores, reintentos pendientes y error de IndexedDB.

- [ ] Verificar práctica continua y documentar la experiencia con 10 kanji
      Entregable: crear `docs/CONTINUOUS-PRACTICE-VALIDATION.md` con fecha,
      navegador/sistema, commit probado, pasos, resultados `PASS`/`FAIL` e
      incidencias.

      Criterios de aceptación:
        - nunca aparece «No hay ejercicios disponibles ahora» únicamente porque
          todos los repasos tengan fecha futura;
        - durante cada vuelta se presentan los 10 kanji antes de repetir uno,
          salvo los reintentos de errores que respetan la separación mínima;
        - los kanji olvidados tienen mayor probabilidad de aparecer antes que
          los recién repasados, pero todos conservan una probabilidad positiva;
        - acertar todos muestra el mensaje indicado y permite seguir en vueltas
          sucesivas sin límite impuesto por la aplicación;
        - responder mal permite seguir y el kanji fallado regresa después, no de
          inmediato;
        - cerrar y volver a abrir conserva progreso e historial; el estado de
          sesión se reinicia de forma limpia sin alterar esos datos;
        - ejecutar `npm test`, `npm run build` y `git diff --check`; completar
          además una validación manual en navegador y registrar resultados.

## Fase 16: catálogo progresivo de kanji (2,136 de uso común y ampliación)

Objetivo de la fase: dejar de limitar el estudio al archivo inicial de 10
kanji. La primera meta es cubrir los 2,136 caracteres de la lista oficial
常用漢字 (Jōyō kanji) y luego ampliar el catálogo a los demás kanji disponibles
en las fuentes aprobadas. La lista Jōyō es una referencia de kanji para la vida
social general; no debe presentarse como una clasificación exacta por frecuencia.

Reglas generales:

- no inventar caracteres, lecturas, romaji, significados ni rangos de frecuencia;
- conservar procedencia, licencia, versión y atribución de cada fuente;
- no incorporar datos lingüísticos hasta comprobar que su licencia permite el
  uso y la redistribución previstos;
- mantener `Kanji`, `TargetReading`, `MeaningEs` y el validador como contratos
  de los registros; ampliar esos contratos solo mediante una tarea explícita;
- mantener el desbloqueo determinista; cualquier mezcla pseudoaleatoria debe
  usar el generador inyectable y reproducible definido en la Fase 15;
- no borrar ni reiniciar el progreso existente de los 10 kanji;
- la aplicación debe seguir funcionando offline después de instalarse;
- los kanji bloqueados no pueden aparecer en ejercicios, selecciones ni repasos.

- [x] Definir el alcance, las fuentes y el orden del catálogo ampliado
      Objetivo: documentar una política verificable para los 2,136 Jōyō kanji y
      para la ampliación posterior al resto del catálogo disponible.

      Archivos obligatorios:
        - crear `docs/KANJI-CURRICULUM.md`;
        - actualizar `docs/DATA-SOURCE.md`.

      Decisiones obligatorias:
        - usar como conjunto básico exactamente los 2,136 caracteres de la lista
          oficial Jōyō de la Agencia de Asuntos Culturales de Japón:
          https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/kanji/index.html;
        - declarar expresamente que Jōyō define el alcance del conjunto básico,
          no un ranking de frecuencia;
        - investigar si existe una tabla de frecuencia con licencia compatible;
          usarla para el orden solo si se documentan proveedor, corpus, versión,
          licencia, método y cobertura; si no se puede verificar, no afirmar que
          el orden refleja frecuencia y usar una secuencia pedagógica determinista
          documentada basada en metadatos permitidos por las fuentes;
        - identificar una fuente aprobada para carácter, lectura japonesa y
          significado en español para cada registro; KANJIDIC2 puede seguir como
          fuente principal, y toda fuente complementaria debe superar la misma
          revisión de licencia y atribución;
        - definir cómo representar kanji que no tengan una lectura o significado
          español verificable: no inventarlos ni marcarlos como completados;
        - definir el alcance de la ampliación posterior como todos los caracteres
          kanji únicos incluidos en las fuentes aprobadas que puedan convertirse
          en registros válidos, con conteo y motivo documentado para cada exclusión.

      Entregable: `docs/KANJI-CURRICULUM.md` debe especificar conjuntos, fuentes,
      licencias, política de orden, esquema de identificadores, exclusiones,
      atribución visible en la app y procedimiento reproducible de actualización.

      Validación: comprobar que las fuentes y licencias estén enlazadas, que la
      política no invente una clasificación de frecuencia y que una revisión de
      los documentos produzca decisiones inequívocas para importar datos.

- [x] Importar y validar el conjunto básico Jōyō de 2,136 kanji
      Objetivo: reemplazar el límite de datos de 10 registros como conjunto
      disponible y preparar el catálogo completo de uso común.

      Archivos objetivo:
        - `src/data/kanji.initial.json` o un nuevo archivo de catálogo cuya
          ubicación quede definida en `docs/KANJI-CURRICULUM.md`;
        - `docs/DATA-SOURCE.md`;
        - pruebas automatizadas del conjunto importado.

      Reglas:
        - incluir exactamente los 2,136 caracteres únicos del conjunto Jōyō
          aprobado, sin sustituciones ni duplicados;
        - cada registro debe pasar `importKanjiRecords` y los modelos existentes;
        - cada lectura y significado debe trazarse a una fuente documentada;
        - asignar `learningOrder` único y estable según la política aprobada;
        - asignar `priority` conforme al contrato existente, sin aparentar que es
          una medición automática de dificultad;
        - registrar en `docs/DATA-SOURCE.md` las versiones de origen, fecha,
          proceso, atribución y conteos importados/excluidos;
        - no marcar el conjunto como completo si algún carácter requerido carece
          de datos válidos: documentar los faltantes y resolverlos con una fuente
          compatible antes de completar la tarea.

      Validación automatizada:
        - comprobar que haya exactamente 2,136 registros y caracteres únicos;
        - comparar el conjunto contra la lista oficial Jōyō y reportar faltantes
          y extras por carácter;
        - validar todos los registros con `validateKanjiRecords`;
        - comprobar unicidad y estabilidad de `id` y `learningOrder`;
        - comprobar que todos los significados y lecturas tengan procedencia;
        - ejecutar las pruebas del importador, `npm test`, `npm run build` y
          `git diff --check`.

- [x] Crear un catálogo extensible para los kanji restantes de las fuentes
      Objetivo: añadir los kanji que no pertenecen al conjunto Jōyō sin acoplar
      la app a una lista fija ni mezclar datos incompletos con el conjunto básico.

      Entregables:
        - una interfaz/repositorio de catálogo en `src/data/` que entregue
          entidades `Kanji` validadas;
        - archivos de datos extendidos en la ubicación definida por
          `docs/KANJI-CURRICULUM.md`;
        - un informe de cobertura reproducible documentado en
          `docs/DATA-SOURCE.md`.

      Reglas:
        - incluir todos los caracteres kanji únicos de las fuentes aprobadas que
          tengan los campos requeridos y pasen el validador;
        - mantener el conjunto Jōyō identificado como el primer conjunto y el
          resto como ampliación; no duplicar caracteres entre conjuntos;
        - para cada registro no importado, conservar en el informe su carácter y
          un motivo concreto (sin lectura verificable, sin significado español,
          fuera del alcance de la fuente u otro código documentado);
        - permitir incorporar una nueva versión de la fuente mediante un proceso
          repetible, sin cambiar manualmente el código de la UI;
        - conservar la atribución/licencia requerida tanto en la app como en la
          documentación; no incluir archivos de origen si su licencia no lo
          permite.

      Validación:
        - probar carga combinada de conjuntos, ausencia de duplicados y rechazo
          de registros inválidos;
        - comprobar que la UI y el motor obtengan kanji desde el repositorio y no
          dependan del tamaño ni del nombre del archivo inicial;
        - regenerar el informe de cobertura y comprobar que sus conteos coincidan
          con los registros aceptados y excluidos;
        - ejecutar `npm test`, `npm run build` y `git diff --check`.

- [ ] Desbloquear el catálogo progresivamente en lotes persistentes
      Objetivo: presentar nuevos kanji a medida que el usuario avanza, sin
      mostrar de golpe miles de caracteres ni repetir solo un subconjunto.

      Contrato de producto:
        - al inicio, conservar desbloqueados los 10 kanji que ya existen;
        - exigir una respuesta registrada para cada uno de esos 10 antes del
          primer desbloqueo, para completar la vuelta inicial;
        - después, desbloquear un kanji nuevo por cada 5 respuestas correctas
          acumuladas, siguiendo estrictamente el orden del currículo;
        - los kanji desbloqueados no vuelven a bloquearse porque el cálculo usa
          los conteos persistidos en `kanjiProgress`;
        - incorporar cada nuevo kanji a las siguientes selecciones sin reiniciar
          la sesión ni borrar progreso;
        - si todo el conjunto básico está desbloqueado, continuar con los lotes
          de la ampliación aprobada; mostrar estado completo solo cuando no haya
          más registros elegibles en el catálogo.

      Pruebas requeridas:
        - instalación existente con progreso de los 10 kanji: mantenerlo y
          calcular los desbloqueos a partir de sus respuestas correctas;
        - un kanji inicial sin ninguna respuesta: no desbloquear todavía;
        - primera vuelta completa y 10 aciertos acumulados: desbloquear
          exactamente 2 kanji adicionales;
        - cada 5 aciertos posteriores: desbloquear exactamente un kanji más;
        - persistencia del desbloqueo tras cerrar y reabrir IndexedDB mediante
          los conteos de progreso existentes;
        - ningún kanji bloqueado aparece en `next()`, repasos o ejercicios;
        - tras desbloquear, incorporar el carácter nuevo a la ronda activa sin
          dejarlo inaccesible;
        - recuperación ante fallo al guardar configuración sin duplicar el
          desbloqueo ni corromper el progreso.

      Validación: pruebas unitarias del servicio de desbloqueo y repositorio,
      prueba de migración y prueba de integración de, al menos, los primeros dos
      lotes; ejecutar `npm test`, `npm run build` y `git diff --check`.

- [ ] Integrar el catálogo progresivo en la experiencia de estudio
      Objetivo: comunicar cuántos kanji están disponibles y qué hace falta para
      abrir el siguiente lote, manteniendo práctica continua en los disponibles.

      Reglas de interfaz:
        - mostrar progreso `desbloqueados / total del conjunto básico`;
        - mostrar cuántos kanji faltan para desbloquear el lote siguiente;
        - no revelar como ejercicio un kanji bloqueado;
        - al desbloquear, anunciar el nuevo lote con texto accesible y permitir
          continuar la sesión;
        - si la fuente extendida está instalada y el conjunto Jōyō está completo,
          explicar que el estudio continúa con la ampliación;
        - sustituir cualquier texto que afirme que no hay más kanji por un estado
          correcto según haya kanji bloqueados, repasos futuros o catálogo
          realmente agotado;
        - preservar la opción del usuario de terminar o continuar practicando.

      Validación: pruebas de estados inicial, lote casi completo, lote
      desbloqueado, error de persistencia y catálogo agotado; prueba de integración
      que avance del lote inicial al segundo; prueba accesible de teclado y
      `axe-core`; ejecución de `npm test`, `npm run build` y `git diff --check`.

- [ ] Verificar cobertura y recorrido del catálogo completo
      Objetivo: demostrar que el usuario puede recorrer el conjunto básico y
      seguir hacia la ampliación sin ciclos prematuros ni kanji inaccesibles.

      Entregable: crear `docs/KANJI-CATALOG-VALIDATION.md` con versiones de
      fuentes, conteos, exclusiones, fecha, entorno y resultados.

      Criterios de aceptación:
        - los 2,136 Jōyō kanji válidos están presentes y pueden desbloquearse;
        - cada carácter admitido por las fuentes aprobadas está en el conjunto
          básico o en la ampliación, o tiene una exclusión documentada;
        - ninguna sesión omite un elemento desbloqueado antes de completar su
          ronda, salvo una regla de repaso prioritaria ya definida;
        - un reinicio de la aplicación conserva progreso y lotes desbloqueados;
        - no se informan falsamente fin de catálogo ni repasos inexistentes;
        - `npm test`, `npm run build`, validación del catálogo y `git diff --check`
          pasan; los pasos manuales de escritorio se registran como `PASS` o
          `FAIL` en el informe.

## Fase 17: vocabulario con kanji compuestos

Objetivo de la fase: enseñar palabras japonesas reales formadas por varios
kanji, conservando sus lecturas contextuales y sin presentarlas como si fueran
la lectura universal de cada carácter individual.

Reglas generales:

- usar JMdict como fuente de grafía, lectura y significado en español;
- conservar el `ent_seq` de cada entrada y verificarlo automáticamente;
- no inventar traducciones, lecturas ni equivalencias;
- mantener separado el progreso de kanji individual y el de vocabulario;
- mostrar siempre la palabra completa cuando se evalúe su lectura;
- mantener funcionamiento offline y atribución compatible con uso comercial.

- [x] Crear la base y el catálogo inicial de kanji compuestos
      Entregables: modelo `CompoundWord`, catálogo inicial de 20 palabras,
      verificador contra JMdict, pantalla consultable, búsqueda por grafía,
      kana, romaji o español, navegación desde el menú y atribución visible.

      Validación: comprobar estructura, inmutabilidad, identificadores únicos,
      correspondencia de las 20 entradas con JMdict, navegación, búsqueda,
      pruebas completas, build web y `git diff --check`.

- [x] Implementar práctica de lectura de palabras compuestas
      Objetivo: crear ejercicios que muestren la palabra completa y soliciten
      su lectura en romaji.

      Reglas: reutilizar `RomajiInput`; aceptar solo la lectura principal y las
      equivalencias declaradas; mostrar después kana, significado y desglose de
      caracteres; no modificar el progreso de los kanji individuales.

      Implementación: `CompoundStudyFlow` presenta la palabra completa, evalúa
      romaji con `TargetReading`, muestra kana, significado y componentes, y
      recorre el catálogo continuamente sin escribir en `kanjiProgress`.

      Validación: pruebas de respuesta correcta, incorrecta, equivalencias,
      navegación y accesibilidad; `npm test`, `npm run build` y
      `git diff --check`.

- [ ] Persistir progreso y programar repasos de vocabulario compuesto
      Objetivo: registrar aciertos, errores y próximo repaso por `CompoundWord`.

      Contrato: crear un almacén IndexedDB independiente, una entidad de
      progreso específica y guardado atómico de respuesta y progreso; conservar
      compatibilidad con las bases existentes.

      Validación: pruebas de migración, cierre y reapertura, actualización,
      errores de almacenamiento y ausencia de cambios en `kanjiProgress`.

- [ ] Ampliar el catálogo de vocabulario de forma progresiva
      Objetivo: importar palabras útiles solo cuando sus kanji componentes estén
      disponibles para el usuario.

      Reglas: definir frecuencia o nivel únicamente desde una fuente con licencia
      documentada; excluir nombres propios y entradas obsoletas salvo decisión
      explícita; conservar informe reproducible de incluidos y excluidos.

      Validación: verificar cada entrada contra JMdict, orden determinista,
      ausencia de duplicados y desbloqueo basado en componentes conocidos.

- [ ] Validar integralmente la sección de kanji compuestos
      Entregable: documentar pruebas automáticas y manuales de catálogo,
      aprendizaje, persistencia, accesibilidad, Windows y funcionamiento offline.

      Validación: `npm test`, `npm run build`, `npm run tauri:build`, verificador
      de JMdict, `git diff --check` y recorrido manual en la aplicación instalada.

## Fase 18: modo juego de agilidad de lectura

Objetivo de la fase: convertir contenido aprendido en fluidez de lectura
mediante un juego de fichas descendentes, sin usarlo para introducir materia
nueva ni modificar la programación de repasos.

- [x] Implementar el motor determinista del modo juego
      Entregables: estados de partida, tres vidas, caída progresiva, aparición
      controlada, pausa, combo, puntuación y final de partida.

      Reglas: aceptar las mismas lecturas y equivalencias del dominio; resolver
      primero la ficha coincidente más cercana al suelo; impedir respuestas
      ambiguas simultáneas; no penalizar texto parcial.

- [x] Restringir el juego a contenido previamente aprendido
      Reglas: admitir solo kanji con estado distinto de `new`; admitir una
      palabra compuesta solo si ya fue practicada y todos sus componentes fueron
      vistos; mostrar una explicación cuando el conjunto elegible esté vacío.

- [x] Persistir estadísticas independientes y compuestos practicados
      Entregable: almacén IndexedDB `gameProgress`, migración compatible desde
      bases anteriores y repositorio para récord, partidas, aciertos, fallos,
      combo máximo y compuestos practicados.

      Restricción: el modo juego no escribe en `kanjiProgress`, no crea
      `AnswerRecord` y no cambia `nextReviewAt`.

- [x] Integrar la experiencia visual y la navegación
      Entregables: acceso independiente desde el menú, tablero responsive,
      fichas de kanji y compuestos diferenciadas, entrada romaji, marcador,
      pausa, resumen, nueva partida y regreso visible al inicio.

      Validación: pruebas unitarias del motor y repositorio, navegación de
      aplicación, prueba de accesibilidad con `axe-core`, suite completa,
      compilación web, compilación Tauri y `git diff --check`.

      Documentación: `docs/GAME-MODE.md`.

## Fase 19: aprendizaje de hiragana y katakana

Objetivo de la fase: permitir que una persona aprenda y consulte los dos
silabarios antes o durante su recorrido de kanji, sin mezclar sus ejercicios ni
su estado con el progreso de kanji y vocabulario.

- [x] Crear catálogos completos de kana
      Entregables: catálogos inmutables separados de hiragana y katakana con 46
      signos básicos, 25 variantes sonoras o semi-sonoras y 33 combinaciones
      frecuentes por silabario.

      Reglas: usar romanización Hepburn como respuesta principal; admitir solo
      equivalencias explícitas; documentar el tratamiento de `を/ヲ`, `っ/ッ` y
      `ー`; no presentar signos contextuales como lecturas independientes.

- [x] Implementar prácticas independientes de hiragana y katakana
      Objetivo: presentar cada signo nuevo con su lectura y después solicitarla
      en romaji dentro de un repaso aleatorio del catálogo correspondiente.

      Reglas: no escribir en `kanjiProgress`, no mezclar silabarios, conservar
      botones visibles para consultar las tablas y volver al inicio, y reutilizar
      los controles accesibles de respuesta existentes. Guardar el progreso de
      cada silabario por separado; presentar signos nuevos en bloques de tres y
      exigir tres aciertos consecutivos por signo antes de desbloquear el bloque
      siguiente; reiniciar la racha tras un error, aumentar
      la prioridad de los signos con errores y evitar repeticiones inmediatas
      cuando existan alternativas. Tras aprender el catálogo completo, mantener
      disponible una práctica aleatoria ilimitada.

- [x] Crear tablas de consulta de hiragana y katakana
      Entregable: pantalla accesible con ambos silabarios separados por básicos,
      sonoros y combinaciones, lectura romaji, notas contextuales y accesos a las
      dos prácticas.

      Validación: comprobar conteos, unicidad, lecturas representativas,
      equivalencias, respuestas correctas e incorrectas, navegación, vista móvil,
      suite completa, build web, build Tauri y `git diff --check`.

      Documentación: `docs/KANA.md`.

## Fuera del MVP actual

Las siguientes características no deben implementarse hasta que exista una tarea específica para ellas:

- Audio de pronunciación.
- Reconocimiento de escritura a mano.
- Práctica de trazos.
- Imágenes asociadas a vocabulario.
- Sincronización entre dispositivos.
- Sistema de cuentas.
- Backend.
- Suscripciones o pagos.
- Publicidad.
- Rankings.
- Funciones sociales.

## Definición de terminado

Una tarea puede considerarse terminada únicamente cuando:

1. Su objetivo está implementado.
2. Se respetaron sus reglas.
3. La validación indicada fue ejecutada.
4. Las pruebas existentes continúan pasando.
5. No se introdujeron cambios ajenos al objetivo de la tarea.
6. El proyecto continúa siendo ejecutable o compilable según corresponda.
