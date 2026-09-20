# Entorno de compilación de Windows

## Integración de Tauri 2 con Vite — 19 de septiembre de 2026

Estado: **integración implementada; validación del entorno incompleta**.

La aplicación de escritorio usa el servidor Vite existente en desarrollo y
los recursos estáticos de `dist/` en producción. La ventana `main` es la única
ventana declarada, abre a 1280x800 píxeles y no puede reducirse por debajo de
375x667 píxeles. El plugin oficial `tauri-plugin-single-instance` impide abrir
una segunda instancia y devuelve el foco a la ventana existente.

| Configuración | Valor |
| --- | --- |
| URL de desarrollo | `http://127.0.0.1:5173` |
| Comando previo de desarrollo | `npm run dev` |
| Directorio del frontend compilado | `../dist` |
| Comando previo de compilación | `npm run build` |
| Ventana inicial | 1280x800 |
| Tamaño mínimo | 375x667 |
| Instancias | Una, mediante `tauri-plugin-single-instance` |
| Almacenamiento web | `localStorage` e IndexedDB de WebView2, sin plugin nativo |
| Capacidades IPC del frontend | Ninguna |

La política de seguridad mantiene deshabilitado el objeto global de Tauri, el
protocolo de recursos y todas las capacidades IPC. No se registran comandos
propios ni plugins de sistema salvo el plugin de instancia única. La CSP de
producción limita recursos y conexiones al origen de la aplicación; la CSP de
desarrollo añade únicamente el origen HTTP y WebSocket del servidor Vite para
permitir HMR. Tauri conserva activa su inyección de nonces y hashes y elimina
comandos no utilizados durante la compilación.

### Validación de la integración

| Comando o comprobación | Resultado | Detalle |
| --- | --- | --- |
| `npm run build` | FAIL | TypeScript no encuentra los tipos de `node:fs` usados por cuatro pruebas existentes. |
| `npm run tauri -- info` | FAIL | El ejecutable `tauri` no está instalado en `node_modules`; npm no pudo descargar `@tauri-apps/cli` por `EACCES` al acceder al registro. |
| Detección del frontend | NO COMPROBADA | Depende de que `tauri info` pueda ejecutarse; la configuración apunta a Vite y a `../dist`. |

La dependencia `@tauri-apps/cli` 2.11.4 y su script `tauri` quedaron declarados
en `package.json` y `package-lock.json`. Para completar la validación se debe
restaurar el acceso de npm al registro, instalar las dependencias y repetir los
dos comandos anteriores. No se marca la tarea como terminada mientras estas
comprobaciones no finalicen correctamente.

### Scripts de desarrollo y empaquetado

| Comando | Función |
| --- | --- |
| `npm run tauri:dev` | Inicia la aplicación de escritorio y ejecuta Vite en `http://127.0.0.1:5173` mediante `beforeDevCommand`. |
| `npm run tauri:build` | Compila el frontend y genera los instaladores Windows configurados. |
| `npm run tauri:info` | Muestra el diagnóstico del entorno y las versiones utilizadas por Tauri. |

El empaquetado genera uno o ambos de estos artefactos, según las herramientas
de Windows disponibles:

- Instalador MSI: `src-tauri/target/release/bundle/msi/*.msi`.
- Instalador NSIS: `src-tauri/target/release/bundle/nsis/*.exe`.

## Verificación previa del entorno — 19 de septiembre de 2026

Resultado general en esa comprobación: **FAIL**. El equipo todavía no podía
compilar una aplicación Tauri 2 y la integración aún no se había realizado.

### Equipo verificado

| Componente | Resultado | Valor |
| --- | --- | --- |
| Sistema operativo | PASS | Windows 10 Pro, versión 25H2, compilación 26200.9457 |
| Arquitectura | PASS | x64 |
| Node.js | PASS | v24.16.0 |
| npm | PASS | 11.13.0 |
| Rust | FAIL | No instalado o no disponible en `PATH` |
| Cargo | FAIL | No instalado o no disponible en `PATH` |
| Toolchain de rustup | FAIL | `rustup` no instalado o no disponible en `PATH` |
| `@tauri-apps/cli` | FAIL | No se pudo resolver desde npm; versión no disponible |
| Visual Studio Build Tools C++ | FAIL | `cl.exe` y `link.exe` no están disponibles |
| Windows 10/11 SDK | FAIL | No detectado por Visual Studio Installer ni en el registro de Windows Kits |
| WebView2 Runtime Evergreen | PASS | 153.0.4234.32 |
| Compilación Tauri desechable | FAIL | El proyecto no pudo crearse; no se generó instalador |

La edición instalada es Visual Studio Community 2022 17.11.4, pero
`vswhere.exe` no detectó `Microsoft.VisualStudio.Workload.VCTools`,
`Microsoft.VisualStudio.Component.VC.Tools.x86.x64` ni un componente de Windows
10/11 SDK. Es necesario instalar el workload **Desktop development with C++** y
un Windows 10/11 SDK. También es necesario instalar Rust estable mediante
`rustup` y resolver el acceso de npm a `https://registry.npmjs.org/`.

### Comandos y resultados

```powershell
node --version
# v24.16.0 (código 0)

npm --version
# 11.13.0 (código 0)

rustc --version
# CommandNotFoundException: rustc no se reconoce como comando (FAIL)

cargo --version
# CommandNotFoundException: cargo no se reconoce como comando (FAIL)

rustup show active-toolchain
# CommandNotFoundException: rustup no se reconoce como comando (FAIL)

npx @tauri-apps/cli@2 --version
# npm ERR! code EACCES al solicitar https://registry.npmjs.org/@tauri-apps%2fcli
# Código 1; no se obtuvo una versión (FAIL)
```

La comprobación de Visual Studio se ejecutó en la sesión actual:

```powershell
Get-Command cl.exe -ErrorAction SilentlyContinue
# Sin resultado (FAIL)

Get-Command link.exe -ErrorAction SilentlyContinue
# Sin resultado (FAIL)
```

No fue posible corregirlo iniciando Developer PowerShell porque la instalación
de Visual Studio no contiene los componentes de C++ requeridos. La inspección
con Visual Studio Installer (`vswhere.exe`) tampoco detectó un SDK de Windows.

La comprobación exacta solicitada para WebView2 se ejecutó sobre las tres raíces
del registro:

```text
name                               pv
----                               --
WebView2 Runtime de Microsoft Edge 153.0.4234.32
```

El nombre está localizado al español, contiene `WebView2` y `pv` contiene una
versión numérica, por lo que esta comprobación es `PASS`.

### Smoke test de Tauri 2

Se validó primero que la ruta estuviera fuera del repositorio:

```text
C:\Users\alanr\AppData\Local\Temp\app-japones-tauri-smoke
```

La ruta no existía antes de la prueba. Se ejecutó:

```powershell
$smokePath = Join-Path $env:TEMP 'app-japones-tauri-smoke'
npm create tauri-app@latest $smokePath
```

Resultado: `npm create` terminó con código 1 porque la solicitud a
`https://registry.npmjs.org/create-tauri-app` fue rechazada con `EACCES`. El
asistente no llegó a iniciarse y no creó el directorio del proyecto.

En consecuencia, los siguientes comandos no pudieron ejecutarse dentro de un
proyecto Tauri válido:

```powershell
Push-Location $smokePath
npm install
npm run tauri build
Pop-Location
```

No existe `src-tauri\target\release\bundle\` ni se generó un instalador. No
quedó proyecto desechable que eliminar. La comprobación de compilación es
`FAIL`.

### Trabajo pendiente para repetir la comprobación

1. Instalar Rust estable mediante `rustup` y comprobar que `rustc`, `cargo` y
   `rustup` estén disponibles en una nueva sesión de PowerShell.
2. Añadir a Visual Studio 2022 el workload **Desktop development with C++** y
   un Windows 10/11 SDK; después usar Developer PowerShell y confirmar las rutas
   de `cl.exe` y `link.exe`.
3. Resolver el error `EACCES` de acceso al registro npm y volver a obtener la
   versión de `@tauri-apps/cli`.
4. Repetir el proyecto desechable, confirmar código 0 de
   `npm run tauri build` y verificar un instalador bajo
   `src-tauri\target\release\bundle\`.

La tarea no debe marcarse como completada hasta que todas estas comprobaciones
tengan resultado `PASS`.

## Persistencia y funcionamiento offline — 19 de septiembre de 2026

Resultado general: **FAIL**. La prueba se realizó en Windows 10 Pro 25H2
(compilación 26200.9457), x64. La versión configurada de la aplicación es
`0.1.0`, pero no se pudo verificar la versión de un instalador generado porque
no existe ningún artefacto MSI o NSIS en el workspace.

### Entorno y prerrequisito

| Comprobación | Resultado | Detalle |
| --- | --- | --- |
| Sistema operativo compatible | PASS | Windows 10 Pro 25H2, compilación 26200.9457, x64. |
| Versión del instalador | FAIL | `src-tauri/tauri.conf.json` declara `0.1.0`, pero no hay un instalador generado que permita confirmar esa versión. |
| Artefacto MSI | FAIL | No existe `src-tauri/target/release/bundle/msi/`. |
| Artefacto NSIS | FAIL | No existe `src-tauri/target/release/bundle/nsis/`. |

### Casos obligatorios

| Caso | Resultado | Resultado observado |
| --- | --- | --- |
| Instalar la aplicación | FAIL | No hay un instalador Tauri MSI o NSIS disponible; la aplicación tampoco figura instalada en Windows. |
| Abrirla sin servidor Vite | FAIL | No se pudo ejecutar una instalación de producción porque falló el prerrequisito de instalación. |
| Completar onboarding | FAIL | No ejecutado: requiere abrir la aplicación instalada. |
| Realizar una sesión de estudio | FAIL | No ejecutado: requiere completar el onboarding en la aplicación instalada. |
| Cerrar y volver a abrir la aplicación | FAIL | No ejecutado: no existe una instalación que se pueda cerrar y volver a abrir. |
| Comprobar que el progreso persista en IndexedDB | FAIL | No se pudo crear progreso ni comprobar IndexedDB en una aplicación instalada. |
| Desconectar la red | FAIL | No se modificó la conectividad del equipo porque no había una aplicación instalada sobre la que ejecutar la prueba offline. |
| Comprobar que el flujo principal siga funcionando sin red | FAIL | No ejecutado: requiere una instalación válida y la desconexión de red previa. |
| Desinstalar la aplicación | FAIL | No hay una instalación de la aplicación que se pueda desinstalar. |
| Comprobar que el desinstalador finalice correctamente | FAIL | No existe un desinstalador generado o registrado en Windows. |

La tarea permanece incompleta. Para repetir esta verificación se necesita un
instalador generado por Tauri bajo `src-tauri/target/release/bundle/`; después
debe ejecutarse la secuencia completa sobre una instalación nueva.

## Seguridad y distribución del ejecutable — 19 de septiembre de 2026

Resultado general: **FAIL**. No se generó un bundle ni un instalador y, por
tanto, no fue posible completar la inspección del artefacto ni la prueba con un
usuario limpio. La tarea permanece incompleta.

### Revisión de secretos y referencias de desarrollo

El comando requerido con `rg` no pudo ejecutarse porque `rg.exe` no está
instalado ni disponible en `PATH`. Se realizó el mismo patrón de búsqueda con
`Select-String` sobre `src`, `src-tauri` y `package.json` para disponer de un
diagnóstico, sin considerarlo sustituto de la validación obligatoria.

Las coincidencias observadas fueron:

- `127.0.0.1` en dos pruebas del adaptador de error de almacenamiento;
- `127.0.0.1` en `devUrl`, `devCsp` y el script de Vite, todos exclusivos del
  flujo de desarrollo;
- la palabra `secreto` dentro de un dato ficticio de una prueba;
- `token` en nombres de hojas y pruebas del sistema visual;
- una coincidencia binaria incidental dentro del icono PNG.

No se identificaron contraseñas, claves de API, tokens de acceso, llamadas a
`debugger` ni `console.log`. Sin embargo, al no existir un bundle de producción,
no se pudo confirmar que el artefacto distribuible esté libre de secretos,
`localhost`, `127.0.0.1` o URLs de desarrollo.

### Compilación y comportamiento de producción

| Comprobación | Resultado | Resultado observado |
| --- | --- | --- |
| `npm run build` | FAIL | TypeScript no encontró los tipos de `node:fs` importados por cuatro pruebas existentes. |
| `npm run tauri:build` | FAIL | El ejecutable local `tauri` no está instalado en `node_modules`, aunque la dependencia está declarada. |
| Ausencia de puertos de escucha | NO COMPROBADA | El código nativo revisado no crea servidores ni listeners y la CSP de producción restringe conexiones a `'self'`, pero no existe ejecutable para comprobar su comportamiento en ejecución. |
| Permisos administrativos | NO COMPROBADA | No existe instalador ni ejecutable generado para revisar el manifiesto o distinguir la elevación de instalación de la ejecución normal. |
| Ejecución con usuario estándar limpio | NO COMPROBADA | No hay instalador disponible para realizar la instalación y el arranque en una máquina o perfil limpio. |

### Firma digital

El instalador **no está firmado digitalmente en esta fase**. La firma de código
del ejecutable y de los instaladores será una tarea futura, cuando se disponga
del certificado y del proceso seguro de firma. Esta limitación debe comunicarse
en cualquier distribución preliminar; Windows puede mostrar advertencias de
editor desconocido.

Para completar esta verificación deben instalarse las dependencias y el entorno
de compilación pendientes, generar los instaladores, repetir el comando exacto
con `rg`, inspeccionar el bundle producido y ejecutar la instalación y la
aplicación con un usuario estándar limpio. Solo entonces podrán marcarse todos
los criterios como `PASS`.
