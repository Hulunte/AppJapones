param(
    [string]$TaskModulePath = (Join-Path (Split-Path $PSScriptRoot -Parent) "ai-dev-tasks.ps1")
)

$ErrorActionPreference = "Stop"
$Root = Join-Path ([System.IO.Path]::GetTempPath()) "ai-dev-tasks-$([System.Guid]::NewGuid().ToString('N'))"
$TasksPath = Join-Path $Root "TASKS.md"

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw "ASSERTION FAILED: $Message" }
}

try {
    . $TaskModulePath
    $null = New-Item -ItemType Directory -Path $Root
    [System.IO.File]::WriteAllText(
        $TasksPath,
        "# Tareas`r`n`r`n- [ ] Primera tarea`r`n- [x] Tarea terminada`r`n",
        [System.Text.UTF8Encoding]::new($false)
    )

    $Initial = @(Get-AiDevTasks -TasksPath $TasksPath)
    Assert-True ($Initial.Count -eq 2) "Debe leer todas las tareas."
    Assert-True (-not $Initial[0].Completed) "La primera tarea debe estar pendiente."
    Assert-True ($Initial[1].Completed) "La segunda tarea debe estar completada."

    Add-AiDevTask -TasksPath $TasksPath -Title "Añadir interfaz" -Objective "Mostrar el progreso." -Validation "Comprobar la lista."
    $Added = @(Get-AiDevTasks -TasksPath $TasksPath)
    Assert-True ($Added.Count -eq 3) "Debe añadir una tarea sin reemplazar las existentes."
    Assert-True ($Added[2].Title -eq "Añadir interfaz") "Debe conservar caracteres UTF-8."

    Set-AiDevTaskCompletion -TasksPath $TasksPath -Index 0 -Completed $true
    Assert-True (@(Get-AiDevTasks -TasksPath $TasksPath)[0].Completed) "Debe marcar una tarea como completada."
    Set-AiDevTaskCompletion -TasksPath $TasksPath -Index 1 -Completed $false
    Assert-True (-not @(Get-AiDevTasks -TasksPath $TasksPath)[1].Completed) "Debe devolver una tarea a pendiente."

    $Content = [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
    Assert-True ($Content -match "Objetivo: Mostrar el progreso") "Debe guardar el objetivo."
    Assert-True ($Content -match "Validación: Comprobar la lista") "Debe guardar la validacion."
    Write-Host "AI_DEV_TASKS_SMOKE_OK" -ForegroundColor Green
}
finally {
    if ($Root -and $Root.StartsWith([System.IO.Path]::GetTempPath()) -and (Test-Path -LiteralPath $Root)) {
        Remove-Item -LiteralPath $Root -Recurse -Force
    }
}
