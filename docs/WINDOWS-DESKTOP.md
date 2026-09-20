# Entorno de compilación de Windows

## Verificación del 19 de septiembre de 2026

Resultado general: **FAIL**. El equipo todavía no puede compilar una aplicación
Tauri 2. No se integró Tauri ni se modificó la aplicación.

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
