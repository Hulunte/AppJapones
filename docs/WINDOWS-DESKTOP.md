# Aplicación Windows de escritorio

## Estado de la validación

Validación ejecutada el **25 de septiembre de 2026** sobre el estado local del
proyecto.

**Resultado general: PASS para la compilación portable.** `npm test`,
`npm run build:desktop` y `tauri build --no-bundle` terminan correctamente. No
se generó instalador MSI/NSIS porque la solicitud es ejecutar el binario sin
instalación; el ejecutable portable queda en
`src-tauri/target/release/app-japones.exe`. Las pruebas manuales de apertura,
persistencia y modo offline quedan pendientes de realizarse en el equipo.

### Entorno y versiones

| Componente | Versión o valor | Resultado |
| --- | --- | --- |
| Fecha y zona horaria | 2026-09-25, UTC-06:00 | PASS |
| Sistema operativo | Windows 10 Pro 25H2, compilación 26200.9457 | PASS |
| Arquitectura | x64 | PASS |
| Node.js | v24.16.0 | PASS |
| npm | 11.13.0 | PASS |
| Rust | 1.98.1 estable MSVC | PASS |
| Cargo | 1.98.1 | PASS |
| Toolchain de rustup | 1.29.1, `stable-x86_64-pc-windows-msvc` | PASS |
| Tauri CLI | 2.11.4 local, Tauri Rust 2.11.6 | PASS |
| Versión de la aplicación | 0.1.0; ejecutable portable generado | PASS |
| WebView2 Runtime Evergreen | 153.0.4234.48 | PASS |

## Requisitos

### Para ejecutar el ejecutable portable

- Windows 10 u 11 de 64 bits.
- Microsoft Edge WebView2 Runtime Evergreen.
- Espacio de escritura en el perfil del usuario para el almacenamiento de
  WebView2.

La aplicación no necesita Node.js, Rust, Cargo ni un servidor Vite una vez
compilada. Todos los recursos del frontend se incluyen en el ejecutable.

### Para compilar e instalar desde el código fuente

- Node.js y npm compatibles con las versiones declaradas en `package.json` y
  `package-lock.json`.
- Dependencias npm instaladas, incluido `@tauri-apps/cli` 2.11.4.
- Rust estable para el target MSVC, con `rustc`, `cargo` y `rustup` disponibles
  en `PATH`.
- Visual Studio Build Tools con **Desktop development with C++** y un Windows
  10/11 SDK.
- WebView2 Runtime Evergreen.

El equipo de validación satisface los requisitos de Rust/Cargo y usa el CLI de
Tauri local del proyecto. La compilación portable usa `CARGO_HOME` dentro de
`src-tauri/.cargo-home` para mantener los artefactos y la caché dentro del
repositorio.

## Compilación y artefactos

Desde la raíz del repositorio:

```powershell
npm test
npm run build:desktop
$env:CARGO_HOME = (Join-Path (Get-Location) 'src-tauri\.cargo-home')
npm run tauri -- build --no-bundle
```

Cuando la compilación termina correctamente, Tauri debe producir estos
artefactos:

| Artefacto | Ruta esperada | Estado observado |
| --- | --- | --- |
| Frontend estático | `dist/` | PASS: generado por `npm run build:desktop`. |
| Ejecutable portable | `src-tauri/target/release/app-japones.exe` | PASS: 4,96 MB; se ejecuta sin instalador. |
| Instalador MSI | `src-tauri/target/release/bundle/msi/*.msi` | No generado: fuera del objetivo portable. |
| Instalador NSIS | `src-tauri/target/release/bundle/nsis/*.exe` | No generado: fuera del objetivo portable. |
| Bundle de Tauri | `src-tauri/target/release/bundle/` | No generado con `--no-bundle`. |

No se genera instalador en esta entrega portable. Si en el futuro se activa el
bundle MSI/NSIS, deberá verificarse también su firma y el aviso de editor
desconocido de Windows.

## Ejecución sin instalación

1. Abrir `src-tauri/target/release/app-japones.exe` con doble clic.
2. No requiere asistente, instalación de Node.js, Rust ni servidor Vite.
3. El binario incluye los recursos del frontend; WebView2 Runtime Evergreen
   debe estar disponible en Windows.

Para regenerarlo:

```powershell
$env:CARGO_HOME = (Join-Path (Get-Location) 'src-tauri\.cargo-home')
npm run tauri -- build --no-bundle
```

La aplicación no tiene un instalador MSI/NSIS en esta entrega portable.

## Ejecución

El ejecutable portable debe iniciarse con doble clic. La ventana principal está
configurada a 1280x800 píxeles, con un
tamaño mínimo de 375x667. `tauri-plugin-single-instance` mantiene una sola
instancia y devuelve el foco a la ventana existente si se intenta abrir otra.

La build de producción usa los recursos de `dist/` y no depende de Vite ni
abre un servidor local. El ejecutable portable se generó correctamente; la
comprobación manual de arranque y uso queda pendiente en el equipo.

## Persistencia

La aplicación guarda la configuración en `localStorage` y el progreso de
estudio en IndexedDB dentro del perfil WebView2 del usuario. No existe backend
ni sincronización entre dispositivos.

El caso manual obligatorio consiste en completar el onboarding, realizar una
sesión de estudio, cerrar completamente la aplicación, volver a abrirla y
confirmar que la configuración y el progreso permanecen. El resultado de esta
sesión es **PENDING**: el ejecutable ya está generado, pero la comprobación
manual queda para el usuario. Las pruebas automatizadas del repositorio no
sustituyen esta prueba manual.

## Modo offline

La aplicación está diseñada para funcionar sin red: el contenido y los
recursos se empaquetan localmente y el progreso se conserva en el dispositivo.
No dispone de cuentas, backend ni sincronización.

El caso manual obligatorio consiste en abrir el ejecutable portable,
desconectar la red y recorrer el flujo principal de estudio. El resultado de
esta sesión es **PENDING**: la compilación es local, pero la comprobación manual
de offline queda para el usuario.

## Desinstalación

La entrega actual no genera un instalador, por lo que no hay un asistente de
desinstalación que validar. Para retirar el ejecutable basta con cerrar la
aplicación y eliminar `app-japones.exe`; los datos del perfil WebView2
conservan la configuración y el progreso locales.

## Resultados obligatorios

| Caso | Resultado | Evidencia |
| --- | --- | --- |
| `npm test` | PASS | 61 archivos y 421 pruebas aprobadas. |
| `npm run build:desktop` | PASS | TypeScript y Vite completados. |
| `tauri build --no-bundle` | PASS | `src-tauri/target/release/app-japones.exe` generado. |
| `data:audit-kanji` | PASS | 0 avisos léxicos sin revisar; 16 casos `REVIEWED`. |
| `data:verify-compounds` | PASS | 20 registros verificados contra JMdict. |
| Ejecución manual del portable | PENDING | Requiere doble clic en el `.exe` y comprobación visual. |
| Persistencia tras cerrar y abrir | PENDING | Requiere abrir el ejecutable en el equipo. |
| Flujo principal sin red | PENDING | Requiere validar la aplicación portable en modo offline. |
| `git diff --check` | PASS | Código 0; sin errores de espacios en blanco. |

## Limitaciones

- Los datos permanecen únicamente en el perfil local del usuario; no hay
  cuentas, backend ni sincronización entre dispositivos.
- Esta entrega no incluye instalador; la persistencia real de WebView2 y el
  funcionamiento offline están pendientes de comprobación manual.
- El MVP no incluye audio de pronunciación, reconocimiento de escritura,
  práctica de trazos, práctica evaluada de vocabulario compuesto, imágenes de
  vocabulario, pagos, publicidad, gamificación avanzada, rankings ni funciones
  sociales.

## Acciones necesarias para repetir la validación

1. Abrir `src-tauri/target/release/app-japones.exe` y completar el flujo principal.
2. Repetir `npm test`, `npm run build:desktop` y
   `tauri build --no-bundle` después de cualquier cambio.
3. Ejecutar manualmente persistencia, funcionamiento offline y cierre completo.
4. Marcar la tarea de `TASKS.md` únicamente si los casos manuales y
   `git diff --check` terminan en `PASS`.
