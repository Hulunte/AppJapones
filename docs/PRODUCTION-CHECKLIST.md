# Checklist de producción

Fecha de revisión: 2026-09-18  
Node: v24.16.0  
npm: 11.13.0

## Criterios

| Estado | Criterio | Evidencia |
| --- | --- | --- |
| PASS | El build completa sin errores de TypeScript ni Vite. | `npm run build` finalizó con código 0. |
| PASS | El build genera `dist/`. | Se generó y comprobó `dist/`. |
| PASS | No hay secretos, tokens, contraseñas ni credenciales en los archivos revisados. | La búsqueda de patrones sensibles no encontró coincidencias. |
| PASS | No hay URLs de localhost, puertos de desarrollo ni rutas absolutas locales en el bundle. | La búsqueda en `dist/` no encontró coincidencias. El único `127.0.0.1` está en el script exclusivo de desarrollo `npm run dev`, no en producción. |
| PASS | No hay `console.log`, `debugger` ni mocks activos en código de producción. | La búsqueda en `src/`, `package.json`, `vite.config.ts` y `.env*` no encontró coincidencias. |
| PASS | Vitest, jsdom, fake-indexeddb y herramientas de prueba no se activan ni se incluyen en el build. | El script `build` ejecuta solo `tsc -b && vite build`; la búsqueda de `dist/` no encontró esas herramientas. |
| PASS | No se incluyen analítica, publicidad, autenticación, pagos ni backend. | Dependencias e imports revisados: solo React y React DOM se incluyen en ejecución. |
| PASS | Dependencias de ejecución y desarrollo están clasificadas correctamente. | `react` y `react-dom` están en `dependencies`; TypeScript, Vite, PWA y pruebas están en `devDependencies` en `package.json` y su lockfile. |
| PASS | Se preservan IndexedDB, PWA y el funcionamiento offline definido. | No se modificaron sus reglas. `vite-plugin-pwa` conserva la generación de los recursos offline. |
| PASS | TypeScript mantiene modo estricto y no se introduce `any` para ocultar fallos. | `tsconfig.app.json` conserva `strict: true`; las correcciones usan estrechamiento de tipos y `unknown` en aserciones de dobles de prueba. |
| PASS | Service worker y manifiesto PWA se generan correctamente. | El build produjo `dist/registerSW.js` y `dist/manifest.webmanifest`; el manifiesto contiene `start_url: "/"` y `display: "standalone"`. |
| PASS | Todas las pruebas finalizan correctamente. | `npm test`: 42 archivos y 303 pruebas aprobadas. |

## Comandos ejecutados

| Comando | Resultado |
| --- | --- |
| `npm test` | PASS — 42 archivos de prueba y 303 pruebas aprobadas. |
| `npm run build` | PASS — TypeScript y Vite finalizaron correctamente; se generó `dist/`. |
| `git diff --check` | PASS — sin errores de espacios; Git solo informó avisos de normalización LF/CRLF. |
| Comprobación `Test-Path dist` | PASS — `dist/` existe. |
| Búsqueda equivalente en PowerShell a `rg -n -i "localhost\|127\\.0\\.0\\.1\|password\|passwd\|secret\|token\|api[_-]?key\|debugger\|console\\.log" src package.json vite.config.ts .env* 2>$null` | PASS para producción — `rg` no está instalado en el entorno, por lo que se usó `Select-String` con el mismo patrón. Solo encontró `127.0.0.1` en el script `dev`, fuera del bundle de producción. |
| Búsqueda de rutas locales y herramientas de prueba en `dist/` | PASS — sin coincidencias. |

## Cambios realizados

No se realizaron cambios de configuración de producción, dependencias, PWA, service worker, IndexedDB ni funcionamiento offline.

Se hicieron correcciones mínimas para que el chequeo TypeScript estricto del build complete sin excluir archivos ni ocultar errores:

- se tipó explícitamente la colección de errores de integridad;
- se añadieron estrechamientos de `unknown` y de timestamp opcional;
- se ajustaron aserciones de pruebas para que sus mocks cumplan TypeScript estricto;
- se añadió `src/vite-env.d.ts` para reconocer imports CSS a través de los tipos oficiales de Vite;
- se declaró el icono ausente del estado informativo de `AnswerFeedback`.

No se modificó la lógica funcional de aprendizaje ni se eliminaron pruebas.
