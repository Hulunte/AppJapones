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
  -ValidationCommand "npm test","npm run build"
```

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

## Prueba del controlador

```powershell
pwsh -NoProfile -File .\tests\ai-dev-controller-smoke.ps1
```
