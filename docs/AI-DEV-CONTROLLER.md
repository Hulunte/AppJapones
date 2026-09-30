# AI-DEV controller

`ai-dev.ps1` procesa la primera tarea pendiente de `TASKS.md`, ejecuta un
agente y puede continuar hasta commit, push, PR, CI y merge.

## Diagnóstico

```powershell
pwsh -File .\ai-dev.ps1 -ProjectPath (Get-Location).Path -Doctor
```

## Simulación segura

```powershell
pwsh -File .\ai-dev.ps1 -ProjectPath (Get-Location).Path -DryRun -Branch -Commit -Push -PR -CI
```

`-DryRun` no crea ramas, estado ni commits.

## Una tarea

```powershell
pwsh -File .\ai-dev.ps1 `
  -ProjectPath (Get-Location).Path `
  -Agent codex `
  -Branch -Commit -Push -PR -CI `
  -ValidationCommand @("npm test", "npm run build")
```

En Windows PowerShell también puede sustituirse `pwsh` por
`powershell -ExecutionPolicy Bypass`. El formato `@(...)` evita que los comandos de
validación se interpreten accidentalmente como argumentos del agente.

## Lote desatendido

```powershell
pwsh -File .\ai-dev.ps1 `
  -ProjectPath (Get-Location).Path `
  -Agent codex `
  -Batch -Yes `
  -AgentTimeoutMinutes 60 `
  -CiTimeoutMinutes 30
```

`-Yes` (alias `-NonInteractive`) acepta las confirmaciones de commit, push y
merge. Debe usarse únicamente en repositorios y tareas revisados.

`-Batch` procesa secuencialmente toda la cola y fusiona cada PR antes de
continuar, de modo que la rama por defecto siempre contiene el estado más
reciente de `TASKS.md`. `-Review` procesa solamente la siguiente tarea y deja su
PR con CI verde, sin fusionarlo; puede volver a ejecutarse después de revisar o
fusionar ese PR.

## Recuperación

```powershell
pwsh -File .\ai-dev.ps1 -ProjectPath (Get-Location).Path -Resume -Commit
```

El estado se conserva en `.git/ai-dev-run.json`. Los logs se guardan en
`.git/ai-dev-logs/`. Una ejecución activa mantiene `.git/ai-dev-run.lock` para
impedir que dos procesos modifiquen el repositorio al mismo tiempo.

## Configuración por proyecto

Copiar `.ai-dev.example.json` como `.ai-dev.json`. Las validaciones declaradas
se ejecutan después del agente y antes del commit. Un comando fallido detiene el
flujo y conserva el estado para recuperación.

También se pueden registrar agentes adicionales en `agents`. Los argumentos
aceptan `{project}`, `{model}` y `{instruction}`. Si `{instruction}` no aparece,
la instrucción se envía por la entrada estándar del proceso.

## Reglas de seguridad

- No se inicia una tarea si existe cualquier archivo en staging.
- Los cambios que ya estaban en el working tree no se añaden al commit.
- Se guardan huellas SHA-256 de los cambios preexistentes y el commit se detiene
  si el agente altera alguno.
- `TASKS.md` solo se prepara si el único cambio realizado por el agente es
  marcar la primera tarea pendiente como completada.
- El estado se escribe mediante reemplazo atómico.
- El agente se termina al alcanzar el timeout configurado.
- CI tiene un tiempo máximo y nunca permite merge con checks pendientes o
  fallidos.
- Los títulos, cuerpos y rutas con espacios se entregan a GitHub CLI como
  argumentos separados, sin construir comandos mediante concatenación.
- Una interrupción posterior a `git commit` reconoce el árbol ya confirmado y
  continúa con las operaciones remotas solicitadas sin duplicar el commit.
- `TASKS.md` solo puede cambiar en la casilla de la primera tarea pendiente;
  cualquier otra modificación detiene el commit.

## Prueba del controlador

```powershell
pwsh -NoProfile -File .\tests\ai-dev-controller-smoke.ps1
```

La prueba crea un repositorio temporal y comprueba selección de tareas,
`DryRun`, bloqueo concurrente, rechazo de staging, ejecución de un agente
personalizado, validaciones, commit aislado, recuperación post-commit y limpieza
del estado. No utiliza el repositorio de trabajo ni servicios remotos.
