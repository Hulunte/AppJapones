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

    # El controlador usa códigos de salida distintos de cero para rechazos
    # esperados (por ejemplo, un lock activo). Evita que
    # $ErrorActionPreference = "Stop" convierta stderr de pwsh en una
    # excepción antes de poder comprobar dicho código.
    $PreviousErrorActionPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = "Continue"
        $Output = & pwsh -NoProfile -File $ControllerPath @Arguments 2>&1 | Out-String
        $ExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $PreviousErrorActionPreference
    }

    return [PSCustomObject]@{
        ExitCode = $ExitCode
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
    $MockAgentPath = Join-Path $Root "mock-agent.ps1"
    [System.IO.File]::WriteAllText(
        $MockAgentPath,
        @'
param([string]$ProjectPath)

$TasksPath = Join-Path $ProjectPath "TASKS.md"
$Tasks = [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
$PendingTaskPattern = [regex]::new('^(-\s*)\[\s*\]', [System.Text.RegularExpressions.RegexOptions]::Multiline)
$Tasks = $PendingTaskPattern.Replace($Tasks, '$1[x]', 1)
[System.IO.File]::WriteAllText($TasksPath, $Tasks, [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText(
    (Join-Path $ProjectPath "agent-result.txt"),
    "agente ejecutado`r`n",
    [System.Text.UTF8Encoding]::new($false)
)
'@,
        [System.Text.UTF8Encoding]::new($false)
    )
    $ProjectConfig = [ordered]@{
        validationCommands = @()
        agents = [ordered]@{
            mock = [ordered]@{
                command = $MockAgentPath
                arguments = @("{project}")
            }
        }
    } | ConvertTo-Json -Depth 5
    [System.IO.File]::WriteAllText(
        (Join-Path $Root ".ai-dev.json"),
        $ProjectConfig,
        [System.Text.UTF8Encoding]::new($false)
    )
    git -C $Root add -- TASKS.md baseline.txt mock-agent.ps1 .ai-dev.json
    git -C $Root commit --quiet -m "test fixture"
    $FixtureCommit = (git -C $Root rev-parse HEAD).Trim()
    $InitialTasksContent = [System.IO.File]::ReadAllText((Join-Path $Root "TASKS.md"), [System.Text.Encoding]::UTF8)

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

    $Validation = "if (-not (Test-Path -LiteralPath './agent-result.txt')) { exit 17 }"
    $Execution = Invoke-Controller -Arguments @(
        "-ProjectPath", $Root,
        "-Agent", "mock",
        "-Commit",
        "-Yes",
        "-ValidationCommand", $Validation
    )
    if ($Execution.ExitCode -ne 0) {
        Write-Host $Execution.Output
    }
    Assert-True ($Execution.ExitCode -eq 0) "La ejecución simulada debe terminar con exit 0."
    Assert-True ($Execution.Output -match 'Validaciones configuradas completadas correctamente') "Debe ejecutar las validaciones configuradas."
    Assert-True ($Execution.Output -match 'COMMIT REALIZADO') "Debe crear el commit sin interacción con -Yes."
    Assert-True ((git -C $Root show --pretty='' --name-only HEAD) -contains 'agent-result.txt') "El commit debe incluir el archivo creado por el agente."
    Assert-True (([System.IO.File]::ReadAllText((Join-Path $Root "TASKS.md")) -match '(?m)^- \[x\] T1:')) "Debe marcar únicamente la primera tarea como completada."
    Assert-True (-not (Test-Path (Join-Path $Root ".git\ai-dev-run.json"))) "Una ejecución completada debe limpiar su estado."
    Assert-True (-not (Test-Path (Join-Path $Root ".git\ai-dev-run.lock"))) "Una ejecución completada debe liberar el bloqueo."
    $ExecutionStatus = @(git -C $Root status --porcelain)
    if ($ExecutionStatus.Count -gt 0) {
        Write-Host ($ExecutionStatus -join "`n")
    }
    Assert-True ($ExecutionStatus.Count -eq 0) "La ejecución simulada debe dejar el repositorio limpio."

    # Simula un corte justo después de git commit y antes de guardar la fase
    # "committed". Resume debe reconocer ese commit y no duplicarlo.
    $ExecutionCommit = (git -C $Root rev-parse HEAD).Trim()
    $ExecutionTree = (git -C $Root rev-parse 'HEAD^{tree}').Trim()
    $RecoveryState = [ordered]@{
        version = 2
        run_id = [System.Guid]::NewGuid().ToString("N")
        phase = "ready-to-commit"
        task_id = "smoke-recovery"
        task = "T1: tarea de prueba`r`n  Validación: ninguna."
        base_commit = $FixtureCommit
        expected_commit_tree = $ExecutionTree
        tasks_before_content = $InitialTasksContent
        tasks_before_hash = ""
        tasks_was_dirty = $false
        before_status = @()
        before_paths = @()
        before_fingerprints = @()
        started_at = (Get-Date).ToUniversalTime().ToString("o")
        commit_hash = ""
        branch = ""
        push_requested = $false
        pr_requested = $false
        ci_requested = $false
        merge_requested = $false
        pr_number = ""
        agent_log = ""
        agent_exit_code = 0
        after_status = @()
        finished_at = (Get-Date).ToUniversalTime().ToString("o")
    } | ConvertTo-Json -Depth 5
    [System.IO.File]::WriteAllText(
        (Join-Path $Root ".git\ai-dev-run.json"),
        $RecoveryState,
        [System.Text.UTF8Encoding]::new($false)
    )
    $Recovered = Invoke-Controller -Arguments @("-ProjectPath", $Root, "-Resume")
    Assert-True ($Recovered.ExitCode -eq 0) "La recuperación post-commit debe terminar con exit 0."
    Assert-True ($Recovered.Output -match 'Se confirmó el commit recuperado') "Debe reconocer el commit ya creado."
    Assert-True ((git -C $Root rev-parse HEAD).Trim() -eq $ExecutionCommit) "Resume no debe duplicar el commit."
    Assert-True (-not (Test-Path (Join-Path $Root ".git\ai-dev-run.json"))) "La recuperación finalizada debe limpiar su estado."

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

    git -C $Root restore -- baseline.txt
    git -C $Root add -- TASKS.md
    git -C $Root commit --quiet -m "empty queue fixture"
    $EmptyBatch = Invoke-Controller -Arguments @("-ProjectPath", $Root, "-Batch", "-Yes")
    Assert-True ($EmptyBatch.ExitCode -eq 0) "Batch con cola vacía debe terminar con exit 0."
    Assert-True ($EmptyBatch.Output -match 'no quedan tareas pendientes') "Batch debe informar que la cola está vacía."
    Assert-True (-not (Test-Path (Join-Path $Root ".git\ai-dev-run.json"))) "El coordinador Batch no debe crear estado propio."

    Write-Host "AI_DEV_CONTROLLER_SMOKE_OK" -ForegroundColor Green
}
finally {
    if ($Root -and $Root.StartsWith([System.IO.Path]::GetTempPath()) -and (Test-Path $Root)) {
        Remove-Item -LiteralPath $Root -Recurse -Force
    }
}
