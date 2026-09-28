param(
    [string]$ControllerPath = (Join-Path (Split-Path $PSScriptRoot -Parent) "ai-dev.ps1")
)

$ErrorActionPreference = "Stop"
$Root = Join-Path ([System.IO.Path]::GetTempPath()) "ai-dev-controller-$([System.Guid]::NewGuid().ToString('N'))"

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) {
        throw "ASSERTION FAILED: $Message"
    }
}

function Invoke-Controller {
    param([string[]]$Arguments)

    $Output = & pwsh -NoProfile -File $ControllerPath @Arguments 2>&1 | Out-String
    return [PSCustomObject]@{
        ExitCode = $LASTEXITCODE
        Output   = $Output
    }
}

try {
    $null = New-Item -ItemType Directory -Path $Root
    git -C $Root init --quiet
    git -C $Root config user.name "AI-DEV Test"
    git -C $Root config user.email "ai-dev-test@example.invalid"

    [System.IO.File]::WriteAllText(
        (Join-Path $Root "TASKS.md"),
        "# Cola`r`n`r`n- [ ] T1: tarea de prueba`r`n  Validación: ninguna.`r`n`r`n## Fase siguiente`r`n`r`n- [ ] T2: segunda tarea`r`n",
        [System.Text.UTF8Encoding]::new($false)
    )
    [System.IO.File]::WriteAllText(
        (Join-Path $Root "baseline.txt"),
        "baseline`r`n",
        [System.Text.UTF8Encoding]::new($false)
    )
    git -C $Root add -- TASKS.md baseline.txt
    git -C $Root commit --quiet -m "test fixture"

    $DryRun = Invoke-Controller -Arguments @("-ProjectPath", $Root, "-DryRun", "-Branch", "-Commit")
    Assert-True ($DryRun.ExitCode -eq 0) "DryRun debe terminar con exit 0."
    Assert-True ($DryRun.Output -match 'AI-DEV DRY RUN') "DryRun debe identificarse en la salida."
    Assert-True ($DryRun.Output -match 'T1: tarea de prueba') "Debe seleccionar la primera tarea."
    Assert-True ($DryRun.Output -notmatch 'Fase siguiente') "La tarea no debe absorber la fase siguiente."
    Assert-True (-not (Test-Path (Join-Path $Root ".git\ai-dev-run.lock"))) "El bloqueo debe liberarse al terminar."
    Assert-True (-not (Test-Path (Join-Path $Root ".git\ai-dev-run.json"))) "DryRun no debe crear estado."

    $LockPath = Join-Path $Root ".git\ai-dev-run.lock"
    $LockJson = [ordered]@{
        pid        = $PID
        started_at = (Get-Date).ToUniversalTime().ToString("o")
        project    = $Root
    } | ConvertTo-Json
    [System.IO.File]::WriteAllText($LockPath, $LockJson, [System.Text.UTF8Encoding]::new($false))
    $Locked = Invoke-Controller -Arguments @("-ProjectPath", $Root, "-DryRun")
    Assert-True ($Locked.ExitCode -ne 0) "Una segunda ejecución debe ser rechazada."
    Assert-True ($Locked.Output -match 'ejecución de ai-dev activa') "Debe explicar el bloqueo concurrente."
    Remove-Item -LiteralPath $LockPath -Force

    [System.IO.File]::AppendAllText((Join-Path $Root "baseline.txt"), "staged`r`n")
    git -C $Root add -- baseline.txt
    $Staged = Invoke-Controller -Arguments @("-ProjectPath", $Root)
    Assert-True ($Staged.ExitCode -eq 9) "Debe rechazar cambios staged preexistentes."
    Assert-True ($Staged.Output -match 'cambios preparados en staging') "Debe explicar el rechazo de staging."

    git -C $Root reset --quiet
    [System.IO.File]::WriteAllText((Join-Path $Root "TASKS.md"), "", [System.Text.UTF8Encoding]::new($false))
    $Empty = Invoke-Controller -Arguments @("-ProjectPath", $Root, "-DryRun")
    Assert-True ($Empty.ExitCode -eq 0) "TASKS.md vacío no debe provocar excepción."
    Assert-True ($Empty.Output -match 'No hay tareas pendientes') "Debe informar que no hay tareas."

    Write-Host "AI_DEV_CONTROLLER_SMOKE_OK" -ForegroundColor Green
}
finally {
    if ($Root -and $Root.StartsWith([System.IO.Path]::GetTempPath()) -and (Test-Path $Root)) {
        Remove-Item -LiteralPath $Root -Recurse -Force
    }
}
