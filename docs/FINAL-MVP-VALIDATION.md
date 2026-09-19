# Validación final del MVP

## Identificación

| Campo | Valor |
|---|---|
| Fecha | 2026-09-19 |
| Commit validado | `c87d47ef82ff5d649ee68e777afddc734aac791a` (con cambios locales de esta tarea) |
| Sistema operativo | Microsoft Windows 10.0.26200.9457 |
| Node.js | 24.16.0 |
| npm | 11.13.0 |
| Navegador | Microsoft Edge 153.0.4234.32 instalado; conexión de control no disponible |

## Validación automatizada

| Comando | Resultado esperado | Resultado observado | Estado |
|---|---|---|---|
| `npm test -- src/ui/flows/StudyFlow.integration.test.tsx` | Pasa la integración del flujo de estudio. | 1 archivo, 5 pruebas aprobadas. | PASS |
| `npm test -- src/data/repositories/IndexedDbProgressRepository.persistence.test.ts` | El progreso sobrevive al cierre y reapertura de IndexedDB. | 1 archivo, 7 pruebas aprobadas para estados `new`, `kana`, `no-kana`, `review`, ausencia, múltiples registros y reemplazo. | PASS |
| `npm test` | Pasa toda la suite. | 44 archivos, 322 pruebas aprobadas. | PASS |
| `npm run build` | Compila producción y genera `dist/`. | Build completado con 61 módulos; `dist/` generado. | PASS |
| Inspección de los artefactos producidos por el build | El adaptador de fallo no se incluye en producción. | No aparecen `simulateStorageError`, `DevStorageErrorAdapter` ni el mensaje interno del simulador en `dist/`. | PASS |

La suite completa incluye dos pruebas del adaptador: el fallo activo rechaza cada intento con un `DOMException` cuyo nombre es `QuotaExceededError`, no delega la escritura y vuelve a delegar normalmente al retirar el parámetro.

## Flujo funcional cubierto automáticamente

| Paso | Resultado esperado | Resultado observado | Estado |
|---|---|---|---|
| Primera exposición | Presenta kanji, kana, romaji y significado y persiste el paso a `kana`. | Cubierto por la integración y las pruebas de `FirstExposureFlow`. | PASS |
| Ejercicio con kana | Conserva la ayuda kana y admite respuesta en romaji. | Cubierto por integración y pruebas de pantalla. | PASS |
| Evaluación correcta e incorrecta | Evalúa la entrada y presenta el resultado correspondiente. | Cubierto por la suite de evaluación, sesión y ambas pantallas de resultado. | PASS |
| Ejercicio sin kana | Oculta kana y admite respuesta. | Cubierto por integración y pruebas de pantalla. | PASS |
| Registro de progreso y respuesta | Guarda ambos registros en una transacción. | Cubierto por las pruebas de `DefaultStudySession` e `IndexedDbStudyRepository`. | PASS |
| Programación del siguiente repaso | Registra `lastReviewedAt` y `nextReviewAt` según el resultado. | Cubierto por las pruebas de sesión y programación. | PASS |
| Cierre, reapertura y recuperación | Recupera exactamente los datos persistidos desde IndexedDB. | Cubierto por las 7 pruebas específicas de persistencia. | PASS |
| Reintento sin duplicación | Reutiliza el envío pendiente y no delega ninguna escritura durante el fallo simulado. | Cubierto por la integración, la sesión y las pruebas del adaptador. | PASS |

## Validación manual del fallo controlado

Se inició correctamente el servidor con `npm run dev -- --host 127.0.0.1` en `http://127.0.0.1:5173/`. La conexión de control no estuvo disponible ni para Chrome ni para Edge. Conforme al requisito de usar uno de esos navegadores, no se sustituyó por otra superficie y los pasos interactivos quedaron sin ejecutar.

| Paso | Resultado esperado | Resultado observado | Estado |
|---|---|---|---|
| 1. Iniciar servidor de desarrollo | Vite sirve la aplicación en `127.0.0.1`. | Vite 7.3.6 quedó disponible en `http://127.0.0.1:5173/`. | PASS |
| 2. Abrir Chrome o Edge a 375×667 | Aplicación visible con el viewport solicitado. | Chrome y Edge no estaban conectados al control de navegador; no se pudo abrir una sesión verificable. | FAIL |
| 3. Añadir `?simulateStorageError=1` | Se activa el adaptador solo en desarrollo. | No verificable manualmente por la indisponibilidad del navegador. | FAIL |
| 4. Iniciar ejercicio y enviar respuesta | Se intenta guardar la respuesta activa. | No ejecutado. | FAIL |
| 5. Verificar mensaje exacto | Se muestra `No se pudo guardar tu progreso. Inténtalo de nuevo.` | No ejecutado manualmente; texto y comportamiento cubiertos automáticamente. | FAIL |
| 6. Verificar ejercicio y respuesta | Ambos permanecen visibles tras el fallo. | No ejecutado manualmente; comportamiento cubierto por integración. | FAIL |
| 7. Verificar botón accesible | Aparece `Reintentar`. | No ejecutado manualmente; componente cubierto por pruebas de interfaz. | FAIL |
| 8. Reintentar | El fallo se repite sin duplicar `AnswerRecord`. | No ejecutado manualmente; no delegación y reintento cubiertos automáticamente. | FAIL |
| 9. Retirar parámetro, recargar y reenviar | IndexedDB recupera su comportamiento normal. | No ejecutado manualmente; delegación normal cubierta por la prueba del adaptador. | FAIL |
| 10. Verificar guardado y resultado | Se persiste y la aplicación avanza al resultado. | No ejecutado manualmente. | FAIL |
| Cerrar y reabrir la aplicación | El progreso persistido se recupera sin pérdida ni duplicación. | No ejecutado manualmente; persistencia cubierta automáticamente. | FAIL |

## Incidencias y resolución

| Incidencia | Resolución | Estado |
|---|---|---|
| La entrada real renderizaba únicamente `App Japonés`, sin componer el flujo existente. | Se conectaron catálogo, repositorios, primera exposición y sesión de estudio en `App`. | Resuelta automáticamente; pendiente de confirmación manual. |
| Un progreso `kana`/`no-kana` sin fecha de repaso no podía reanudarse después de la primera exposición o una recarga. | La selección ahora prioriza el ejercicio activo antes de presentar un kanji nuevo. | Resuelta y cubierta por prueba. |
| El mensaje de error de las pantallas de ejercicio no coincidía con el texto obligatorio. | Ambas pantallas usan exactamente `No se pudo guardar tu progreso. Inténtalo de nuevo.`. | Resuelta y cubierta por prueba. |
| No había un fallo reproducible sin riesgo para datos reales. | Se añadió un adaptador cargado dinámicamente solo en desarrollo; rechaza antes de delegar y consulta el parámetro en cada operación. | Resuelta y cubierta por prueba/build. |
| Chrome y Edge no estaban conectados al control del navegador. | Requiere conectar Chrome o Edge desde **Settings → Computer use** y repetir todos los pasos manuales. | Pendiente. |

## Dictamen

**MVP: NO APTO**

Las validaciones automáticas y el build pasan, pero la validación manual obligatoria no pudo ejecutarse. La tarea no debe marcarse como completada hasta repetir los pasos manuales en Chrome o Edge y obtener `PASS` en todos ellos.
