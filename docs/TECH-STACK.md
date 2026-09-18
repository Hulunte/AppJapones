# Stack técnico del MVP

## Plataforma web mobile-first y PWA

El MVP será una aplicación web **mobile-first**: la interfaz se diseñará para pantallas táctiles pequeñas, controles utilizables con una mano y teclado móvil para respuestas en romaji. Se ejecutará en el navegador, por lo que no requiere distribución por una tienda de aplicaciones ni una plataforma nativa adicional.

La aplicación se prepara como PWA mediante `vite-plugin-pwa`. El manifiesto la declara instalable y el service worker generado por Workbox precachea los recursos de la compilación (HTML, JavaScript, CSS e imágenes). Por ello, una vez que esos recursos se hayan cargado correctamente al menos una vez, la aplicación podrá abrirse y funcionar sin conexión. No habrá peticiones a APIs, CDN, servicios externos, backend, cuentas ni autenticación.

## Tecnologías y versiones

| Área | Tecnología | Versión declarada |
| --- | --- | --- |
| Lenguaje | TypeScript | `~5.9.3` |
| Interfaz | React y React DOM | `^19.1.1` |
| Desarrollo y compilación | Vite | `^7.1.7` |
| Integración React para Vite | `@vitejs/plugin-react` | `^5.0.2` |
| PWA y precaché | `vite-plugin-pwa` | `^1.0.3` |
| Pruebas | Vitest | `^3.2.4` |
| Persistencia | IndexedDB (API nativa del navegador) | sin dependencia |

Las versiones exactas efectivamente instaladas quedan fijadas en `package-lock.json` al ejecutar `npm install`.

## Estructura inicial

```text
src/
  main.tsx             Punto de montaje de React.
  ui/                  Componentes y pantallas de interfaz.
  domain/              Entidades y reglas de kanji (próxima fase).
  data/                Datos de kanji y repositorios IndexedDB (próxima fase).
  learning/            Motor de aprendizaje y repasos (próxima fase).
  *.test.ts            Pruebas unitarias con Vitest.
docs/
  TECH-STACK.md        Esta decisión técnica.
vite.config.ts         Vite, React y configuración PWA.
```

Las carpetas `domain`, `data` y `learning` se crearán cuando la tarea de arquitectura base defina sus contratos; no se implementa lógica de producto en esta decisión de plataforma.

## Comandos

```bash
npm install
npm run dev
npm run test
npm run build
```

`npm run dev` inicia el servidor de Vite en `http://127.0.0.1:5173` por defecto. `npm run test` ejecuta Vitest una vez. `npm run build` primero comprueba TypeScript y después genera la versión de producción en `dist/`, incluyendo el manifiesto y service worker de la PWA.

## Persistencia local: IndexedDB

La única persistencia será IndexedDB, con una base local llamada `app-japones` y versión inicial `1`. La aplicación no sincroniza datos ni envía información fuera del dispositivo.

| Object store | Clave | Contenido | Índices previstos |
| --- | --- | --- | --- |
| `kanjiProgress` | `kanjiId` | Estado de aprendizaje, contadores de aciertos y errores, rachas, última y próxima revisión. | `nextReviewAt`, `learningState` |
| `answerHistory` | `id` autogenerado | Resultado de cada respuesta: kanji, texto respondido, corrección, fecha y estado. | `kanjiId`, `answeredAt` |
| `appSettings` | `key` | Preferencias locales no sensibles, si se requieren. | Ninguno |

El conjunto de kanji se distribuirá como datos estáticos empaquetados con la aplicación; IndexedDB conservará únicamente el progreso y las preferencias locales. Las migraciones se realizarán mediante el evento `upgradeneeded`, aumentando la versión de la base de manera compatible cuando una tarea futura modifique el esquema.
