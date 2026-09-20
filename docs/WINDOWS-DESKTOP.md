# Aplicación Windows de escritorio

## Estado de la validación

Validación ejecutada el **19 de septiembre de 2026** sobre el commit
`bd047712e8b6414dbbed0348ee55b1698799a265`.

**Resultado general: FAIL.** `npm test` terminó correctamente, pero la
compilación web y la compilación Tauri fallaron. No se generó un instalador y,
por tanto, no fue posible completar las pruebas manuales de instalación,
ejecución de producción, persistencia, modo offline y desinstalación. La tarea
permanece sin marcar en `TASKS.md` porque no todos los casos tienen `PASS`.

### Entorno y versiones

| Componente | Versión o valor | Resultado |
| --- | --- | --- |
| Fecha y zona horaria | 2026-09-19, UTC-06:00 | PASS |
| Commit | `bd047712e8b6414dbbed0348ee55b1698799a265` | PASS |
| Sistema operativo | Windows 10 Pro 25H2, compilación 26200.9457 | PASS |
| Arquitectura | x64 | PASS |
| Node.js | v24.16.0 | PASS |
| npm | 11.13.0 | PASS |
| Rust | No disponible en `PATH` | FAIL |
| Cargo | No disponible en `PATH` | FAIL |
| Toolchain de rustup | `rustup` no disponible en `PATH` | FAIL |
| Tauri CLI | 2.11.4 declarada; ejecutable local no instalado | FAIL |
| Versión de la aplicación/instalador | 0.1.0 declarada; instalador no generado | FAIL |
| WebView2 Runtime Evergreen | 153.0.4234.32 | PASS |

## Requisitos

### Para ejecutar la aplicación instalada

- Windows 10 u 11 de 64 bits.
- Microsoft Edge WebView2 Runtime Evergreen.
- Espacio de escritura en el perfil del usuario para el almacenamiento de
  WebView2.

La aplicación no necesita Node.js, Rust, Cargo ni un servidor Vite una vez
instalada. Todos los recursos del frontend se incluyen en el bundle de
producción.

### Para compilar e instalar desde el código fuente

- Node.js y npm compatibles con las versiones declaradas en `package.json` y
  `package-lock.json`.
- Dependencias npm instaladas, incluido `@tauri-apps/cli` 2.11.4.
- Rust estable para el target MSVC, con `rustc`, `cargo` y `rustup` disponibles
  en `PATH`.
- Visual Studio Build Tools con **Desktop development with C++** y un Windows
  10/11 SDK.
- WebView2 Runtime Evergreen.

El equipo de validación no satisface actualmente los requisitos de Rust/Cargo
ni dispone del ejecutable local de Tauri.

## Compilación y artefactos

Desde la raíz del repositorio:

```powershell
npm test
npm run build
npm run tauri:build
```

Cuando la compilación termina correctamente, Tauri debe producir estos
artefactos:

| Artefacto | Ruta esperada | Estado observado |
| --- | --- | --- |
| Frontend estático | `dist/` | Existe una copia previa, pero la compilación actual falló; no se considera artefacto validado. |
| Instalador MSI | `src-tauri/target/release/bundle/msi/*.msi` | FAIL: no generado. |
| Instalador NSIS | `src-tauri/target/release/bundle/nsis/*.exe` | FAIL: no generado. |
| Bundle de Tauri | `src-tauri/target/release/bundle/` | FAIL: el directorio no existe. |

El instalador no está firmado digitalmente en esta fase. Windows puede mostrar
una advertencia de editor desconocido. La firma de código queda fuera de esta
validación y deberá abordarse en una tarea futura.

## Instalación

1. Generar el instalador con `npm run tauri:build`.
2. Abrir el archivo MSI o NSIS generado en la ruta indicada anteriormente.
3. Seguir el asistente y confirmar que **App Japonés** aparece entre las
   aplicaciones instaladas y puede iniciarse desde su acceso directo.

En esta validación el procedimiento manual obtuvo **FAIL** antes de abrir el
asistente: no existe ningún MSI o NSIS generado.

## Ejecución

La aplicación instalada debe iniciarse desde el menú Inicio o su acceso
directo. La ventana principal está configurada a 1280x800 píxeles, con un
tamaño mínimo de 375x667. `tauri-plugin-single-instance` mantiene una sola
instancia y devuelve el foco a la ventana existente si se intenta abrir otra.

La build de producción usa los recursos de `dist/` y no debe depender de Vite
ni abrir un servidor local. Esta ejecución no pudo comprobarse porque no se
generó ni instaló el bundle.

## Persistencia

La aplicación guarda la configuración en `localStorage` y el progreso de
estudio en IndexedDB dentro del perfil WebView2 del usuario. No existe backend
ni sincronización entre dispositivos.

El caso manual obligatorio consiste en completar el onboarding, realizar una
sesión de estudio, cerrar completamente la aplicación, volver a abrirla y
confirmar que la configuración y el progreso permanecen. El resultado de esta
sesión es **FAIL (no ejecutado)** porque no había aplicación de producción
instalada. Las pruebas automatizadas del repositorio no sustituyen esta prueba
manual.

## Modo offline

La aplicación está diseñada para funcionar sin red: el contenido y los
recursos se empaquetan localmente y el progreso se conserva en el dispositivo.
No dispone de cuentas, backend ni sincronización.

El caso manual obligatorio consiste en abrir la instalación de producción,
desconectar la red y recorrer el flujo principal de estudio. El resultado de
esta sesión es **FAIL (no ejecutado)** porque no había instalador ni aplicación
de producción disponible. No se modificó la conectividad del equipo sin una
instalación sobre la que realizar la prueba.

## Desinstalación

La aplicación debe poder quitarse desde **Configuración > Aplicaciones >
Aplicaciones instaladas**, o mediante el desinstalador NSIS si corresponde.
Después se debe confirmar que el asistente termina correctamente y que la
aplicación ya no figura como instalada.

El resultado manual es **FAIL (no ejecutado)**: al no haberse instalado la
aplicación, no existía una instalación que desinstalar. La eliminación de los
datos del perfil WebView2 durante la desinstalación tampoco está validada.

## Resultados obligatorios

| Caso | Resultado | Evidencia |
| --- | --- | --- |
| `npm test` | PASS | 48 archivos y 355 pruebas aprobadas. |
| `npm run build` | FAIL | TypeScript no resolvió `node:fs` en cuatro archivos de pruebas porque faltan sus tipos. |
| `npm run tauri:build` | FAIL | `tauri` no se reconoce como comando; no está instalado el ejecutable local. |
| Instalación manual | FAIL | No se generó MSI ni NSIS. |
| Ejecución sin servidor Vite | FAIL | No ejecutada por ausencia de instalación. |
| Persistencia tras cerrar y abrir | FAIL | No ejecutada por ausencia de instalación. |
| Flujo principal sin red | FAIL | No ejecutado por ausencia de instalación. |
| Desinstalación manual | FAIL | No ejecutada porque la aplicación no llegó a instalarse. |
| `git diff --check` | PASS | Código 0; sin errores de espacios en blanco. |

## Limitaciones

- Los datos permanecen únicamente en el perfil local del usuario; no hay
  cuentas, backend ni sincronización entre dispositivos.
- El instalador no está firmado digitalmente.
- No se ha validado la conservación o eliminación de los datos locales al
  desinstalar.
- Esta sesión no valida una instalación limpia, la ejecución de producción, la
  persistencia real de WebView2 ni el funcionamiento offline.
- El MVP no incluye audio de pronunciación, reconocimiento de escritura,
  práctica de trazos, vocabulario o kanji compuesto, imágenes de vocabulario,
  pagos, publicidad, gamificación avanzada, rankings ni funciones sociales.

## Acciones necesarias para repetir la validación

1. Instalar las dependencias npm y los tipos de Node requeridos por TypeScript.
2. Instalar Rust estable para MSVC y las herramientas C++/SDK de Windows.
3. Repetir `npm test`, `npm run build` y `npm run tauri:build` hasta obtener
   `PASS`.
4. Instalar el MSI o NSIS resultante y ejecutar, en este orden, las pruebas
   manuales de arranque sin Vite, persistencia, modo offline y desinstalación.
5. Marcar la tarea de `TASKS.md` únicamente si todos los casos anteriores y
   `git diff --check` terminan en `PASS`.
