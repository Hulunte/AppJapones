param(
    [string]$ProjectPath = (Get-Location).Path,
    [string]$Agent = "codex",
    [string]$Model = "",
    [switch]$Commit,
    [string]$CommitMessage = "",
    [switch]$Push,
    [switch]$Branch,
    [string]$BranchName = "",
    [switch]$PR,
    [switch]$CI,
    [switch]$Merge,
    [switch]$Squash,
    [switch]$Batch,
    [switch]$Review,
    [switch]$MergePending,
    [switch]$UpdateDefault,
    [switch]$Plan,
    [switch]$Resume,
    [switch]$Doctor,
    [switch]$UI,
    [Alias("NonInteractive")]
    [switch]$Yes,
    [switch]$DryRun,
    [ValidateRange(1, 1440)]
    [int]$AgentTimeoutMinutes = 60,
    [ValidateRange(1, 1440)]
    [int]$CiTimeoutMinutes = 30,
    [ValidateRange(1, 300)]
    [int]$CiPollSeconds = 10,
    [ValidateRange(0, 10)]
    [int]$MaxRetries = 2,
    [ValidateRange(1, 300)]
    [int]$RetryDelaySeconds = 5,
    [string[]]$ValidationCommand = @()
)

$ErrorActionPreference = "Stop"

# Windows PowerShell 5.1 usa páginas de códigos heredadas por defecto. Fuerza
# UTF-8 para que tareas, logs e instrucciones con acentos o japonés no se
# corrompan al cruzar procesos nativos.
$AiDevUtf8NoBom = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = $AiDevUtf8NoBom
try {
    [Console]::InputEncoding = $AiDevUtf8NoBom
    [Console]::OutputEncoding = $AiDevUtf8NoBom
}
catch {
    # Algunos hosts sin consola no permiten reemplazar estas propiedades; los
    # archivos y procesos continúan usando las codificaciones explícitas.
}

if ($UI) {
    if ($env:OS -ne "Windows_NT") {
        throw "La interfaz gráfica de AI-DEV está disponible únicamente en Windows."
    }
    $UiScript = Join-Path $PSScriptRoot "ai-dev-ui.ps1"
    $UiLauncher = Join-Path $PSScriptRoot "ai-dev-ui-launcher.ps1"
    if (-not (Test-Path -LiteralPath $UiScript)) {
        throw "No se encontró la interfaz gráfica: $UiScript"
    }
    $UiHostCommand = Get-Command powershell.exe -ErrorAction SilentlyContinue
    $UiHost = if ($UiHostCommand) { $UiHostCommand.Source } else { (Get-Process -Id $PID).Path }
    if (Test-Path -LiteralPath $UiLauncher -PathType Leaf) {
        & $UiHost -NoProfile -STA -ExecutionPolicy Bypass -File $UiLauncher `
            -UiPath $UiScript `
            -ControllerPath $PSCommandPath `
            -InitialProjectPath $ProjectPath
    }
    else {
        & $UiHost -NoProfile -STA -ExecutionPolicy Bypass -File $UiScript `
            -ControllerPath $PSCommandPath `
            -InitialProjectPath $ProjectPath
    }
    exit $LASTEXITCODE
}

function Confirm-AiDevAction {
    param([string]$Prompt)

    if ($Yes) {
        Write-Host "$Prompt s (confirmación automática con -Yes)" -ForegroundColor DarkGray
        return $true
    }

    return (Read-Host $Prompt) -match '^[sS]'
}

function Get-AiDevLogDirectory {
    param([string]$Path)

    $GitPath = ((git -C $Path rev-parse --git-dir 2>$null) -join "").Trim()
    if ($LASTEXITCODE -ne 0 -or -not $GitPath) {
        throw "No se pudo determinar el directorio .git del proyecto."
    }
    if (-not [System.IO.Path]::IsPathRooted($GitPath)) {
        $GitPath = Join-Path $Path $GitPath
    }
    return Join-Path $GitPath "ai-dev-logs"
}

function Get-AiDevChangedPaths {
    param([string]$Path)

    $Paths = @()
    $Paths += @(git -C $Path -c core.quotepath=false -c core.safecrlf=false diff --name-only 2>$null)
    $Paths += @(git -C $Path -c core.quotepath=false -c core.safecrlf=false diff --cached --name-only 2>$null)
    $Paths += @(git -C $Path -c core.quotepath=false ls-files --others --exclude-standard 2>$null)
    return @($Paths | Where-Object { $_ } | Sort-Object -Unique)
}

function Get-AiDevStagedPaths {
    param([string]$Path)

    return @(git -C $Path -c core.quotepath=false -c core.safecrlf=false diff --cached --name-only |
        Where-Object { $_ })
}

function Get-AiDevPathFingerprint {
    param(
        [string]$Root,
        [string]$RelativePath
    )

    $FullPath = Join-Path $Root $RelativePath
    if (-not (Test-Path -LiteralPath $FullPath)) {
        return "missing"
    }
    if (Test-Path -LiteralPath $FullPath -PathType Container) {
        $Entries = Get-ChildItem -LiteralPath $FullPath -File -Recurse |
            Sort-Object FullName |
            ForEach-Object {
                $ResolvedRoot = (Resolve-Path -LiteralPath $Root).Path.TrimEnd('\') + '\'
                $ResolvedFile = (Resolve-Path -LiteralPath $_.FullName).Path
                $Relative = $ResolvedFile.Substring($ResolvedRoot.Length)
                "$Relative=$((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)"
            }
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes(($Entries -join "`n"))
        return "directory:" + (Get-AiDevSha256Hex -Bytes $Bytes)
    }
    return "file:" + (Get-FileHash -LiteralPath $FullPath -Algorithm SHA256).Hash
}

function Get-AiDevSha256Hex {
    param([byte[]]$Bytes)

    $Sha = New-Object System.Security.Cryptography.SHA256Managed
    try {
        return (($Sha.ComputeHash($Bytes) | ForEach-Object { $_.ToString('x2') }) -join '')
    }
    finally {
        $Sha.Dispose()
    }
}

function Get-AiDevFingerprints {
    param(
        [string]$Path,
        [string[]]$RelativePaths
    )

    return @(
        foreach ($RelativePath in $RelativePaths) {
            if ($RelativePath -and $RelativePath -ne "TASKS.md") {
                [PSCustomObject]@{
                    path        = $RelativePath
                    fingerprint = Get-AiDevPathFingerprint -Root $Path -RelativePath $RelativePath
                }
            }
        }
    )
}

function Assert-AiDevPreexistingChangesUnmodified {
    param(
        [string]$Path,
        [object[]]$Fingerprints
    )

    foreach ($Entry in @($Fingerprints)) {
        $Current = Get-AiDevPathFingerprint -Root $Path -RelativePath ([string]$Entry.path)
        if ($Current -ne [string]$Entry.fingerprint) {
            throw "El agente alteró un cambio preexistente del usuario: $($Entry.path). Commit detenido."
        }
    }
}

function Get-AiDevTaskId {
    param([string]$Task)

    $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Task)
    return (Get-AiDevSha256Hex -Bytes $Bytes).Substring(0, 12).ToLowerInvariant()
}

function Read-AiDevProjectConfig {
    param([string]$Path)

    $ConfigPath = Join-Path $Path ".ai-dev.json"
    if (-not (Test-Path $ConfigPath)) {
        return $null
    }
    try {
        return [System.IO.File]::ReadAllText($ConfigPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    }
    catch {
        throw ".ai-dev.json no contiene JSON válido: $($_.Exception.Message)"
    }
}

function Invoke-AiDevValidations {
    param(
        [string]$Path,
        [object[]]$Commands,
        [int]$TimeoutMinutes,
        [string]$LogDirectory,
        [string]$TaskId
    )

    if (-not $Commands -or $Commands.Count -eq 0) {
        return 0
    }

    $Pwsh = (Get-Process -Id $PID).Path
    for ($Index = 0; $Index -lt $Commands.Count; $Index++) {
        $Command = [string]$Commands[$Index]
        if ([string]::IsNullOrWhiteSpace($Command)) {
            continue
        }
        Write-Host ""
        Write-Host "=== VALIDACIÓN $($Index + 1)/$($Commands.Count) ===" -ForegroundColor Cyan
        Write-Host $Command -ForegroundColor Yellow
        $LogPath = Join-Path $LogDirectory "$(Get-Date -Format 'yyyyMMdd-HHmmss')-$TaskId-validation-$($Index + 1).log"
        $ExitCode = Invoke-AiDevProcess `
            -FilePath $Pwsh `
            -Arguments @("-NoProfile", "-NonInteractive", "-Command", $Command) `
            -WorkingDirectory $Path `
            -TimeoutMinutes $TimeoutMinutes `
            -LogPath $LogPath
        if ($ExitCode -ne 0) {
            Write-Host "Validación fallida (exit $ExitCode). Log: $LogPath" -ForegroundColor Red
            return $ExitCode
        }
    }
    Write-Host "Validaciones configuradas completadas correctamente." -ForegroundColor Green
    return 0
}

function Invoke-AiDevGitPush {
    param(
        [string]$Path,
        [string]$Remote,
        [string]$Branch
    )

    for ($Attempt = 0; $Attempt -le $MaxRetries; $Attempt++) {
        git -C $Path push -u $Remote $Branch
        if ($LASTEXITCODE -eq 0) {
            return 0
        }
        if ($Attempt -lt $MaxRetries) {
            $Delay = $RetryDelaySeconds * ($Attempt + 1)
            Write-Host "Push fallido; reintento $($Attempt + 1)/$MaxRetries en $Delay segundo(s)..." -ForegroundColor Yellow
            Start-Sleep -Seconds $Delay
        }
    }
    return $LASTEXITCODE
}

function Get-RunStatePath {
    param([string]$Path)

    $GitPath = ((git -C $Path rev-parse --git-dir 2>$null) -join "").Trim()

    if ($LASTEXITCODE -ne 0 -or -not $GitPath) {
        throw "No se pudo determinar el directorio .git del proyecto."
    }

    if (-not [System.IO.Path]::IsPathRooted($GitPath)) {
        $GitPath = Join-Path $Path $GitPath
    }

    return Join-Path $GitPath "ai-dev-run.json"
}

function Read-RunState {
    param([string]$Path)

    $StatePath = Get-RunStatePath -Path $Path

    if (-not (Test-Path $StatePath)) {
        return $null
    }

    try {
        return [System.IO.File]::ReadAllText($StatePath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    }
    catch {
        throw "El estado de ejecución .git/ai-dev-run.json está dañado o no es válido."
    }
}

function Write-RunState {
    param(
        [string]$Path,
        [object]$State
    )

    $StatePath = Get-RunStatePath -Path $Path

    $SerializableState = [PSCustomObject][ordered]@{
        version              = $State.version
        run_id               = [string]$State.run_id
        phase                = $State.phase
        task_id              = [string]$State.task_id
        task                 = [string]$State.task
        base_commit          = [string]$State.base_commit
        expected_commit_tree  = [string]$State.expected_commit_tree
        tasks_before_content = [string]$State.tasks_before_content
        tasks_before_hash    = [string]$State.tasks_before_hash
        tasks_was_dirty      = [bool]$State.tasks_was_dirty
        before_status        = @($State.before_status | ForEach-Object { [string]$_ })
        before_paths         = @($State.before_paths | ForEach-Object { [string]$_ })
        before_fingerprints  = @($State.before_fingerprints)
        started_at           = [string]$State.started_at
        commit_hash           = [string]$State.commit_hash
        branch               = [string]$State.branch
        push_requested       = [bool]$State.push_requested
        pr_requested         = [bool]$State.pr_requested
        ci_requested         = [bool]$State.ci_requested
        merge_requested      = [bool]$State.merge_requested
        pr_number            = [string]$State.pr_number
        agent_log            = [string]$State.agent_log
        agent_exit_code      = if ($null -ne $State.agent_exit_code) { [int]$State.agent_exit_code } else { $null }
        after_status         = if ($null -ne $State.after_status) {
            @($State.after_status | ForEach-Object { [string]$_ })
        }
        else {
            $null
        }
        finished_at          = if ($null -ne $State.finished_at) { [string]$State.finished_at } else { $null }
    }

    $Json = ConvertTo-Json -InputObject $SerializableState -Depth 5
    $TemporaryPath = "$StatePath.tmp.$PID.$([System.Guid]::NewGuid().ToString('N'))"
    $BackupPath = "$StatePath.bak.$PID.$([System.Guid]::NewGuid().ToString('N'))"

    try {
        [System.IO.File]::WriteAllText(
            $TemporaryPath,
            $Json,
            [System.Text.UTF8Encoding]::new($false)
        )

        if (Test-Path $StatePath) {
            [System.IO.File]::Replace($TemporaryPath, $StatePath, $BackupPath, $true)
        }
        else {
            [System.IO.File]::Move($TemporaryPath, $StatePath)
        }
    }
    finally {
        if (Test-Path $TemporaryPath) {
            Remove-Item -LiteralPath $TemporaryPath -Force -ErrorAction SilentlyContinue
        }
        if (Test-Path $BackupPath) {
            Remove-Item -LiteralPath $BackupPath -Force -ErrorAction SilentlyContinue
        }
    }
}

function Remove-RunState {
    param([string]$Path)

    $StatePath = Get-RunStatePath -Path $Path

    if (Test-Path $StatePath) {
        Remove-Item $StatePath -Force
    }
}

function Get-AiDevLockPath {
    param([string]$Path)

    $GitPath = ((git -C $Path rev-parse --git-dir 2>$null) -join "").Trim()
    if ($LASTEXITCODE -ne 0 -or -not $GitPath) {
        throw "No se pudo determinar el directorio .git para crear el bloqueo."
    }
    if (-not [System.IO.Path]::IsPathRooted($GitPath)) {
        $GitPath = Join-Path $Path $GitPath
    }
    return Join-Path $GitPath "ai-dev-run.lock"
}

function Enter-AiDevLock {
    param([string]$Path)

    $LockPath = Get-AiDevLockPath -Path $Path
    if (Test-Path $LockPath) {
        $ExistingPid = $null
        try {
            $Existing = [System.IO.File]::ReadAllText($LockPath) | ConvertFrom-Json
            $ExistingPid = [int]$Existing.pid
        }
        catch {
            $ExistingPid = $null
        }

        $ProcessAlive = $false
        if ($ExistingPid) {
            $ProcessAlive = $null -ne (Get-Process -Id $ExistingPid -ErrorAction SilentlyContinue)
        }
        if ($ProcessAlive) {
            throw "Ya existe una ejecución de ai-dev activa (PID $ExistingPid)."
        }

        Remove-Item -LiteralPath $LockPath -Force
    }

    $LockInfo = [ordered]@{
        pid        = $PID
        started_at = (Get-Date).ToUniversalTime().ToString("o")
        project    = $Path
    } | ConvertTo-Json

    try {
        $Stream = [System.IO.File]::Open(
            $LockPath,
            [System.IO.FileMode]::CreateNew,
            [System.IO.FileAccess]::Write,
            [System.IO.FileShare]::None
        )
        try {
            $Bytes = [System.Text.Encoding]::UTF8.GetBytes($LockInfo)
            $Stream.Write($Bytes, 0, $Bytes.Length)
            $Stream.Flush($true)
        }
        finally {
            $Stream.Dispose()
        }
    }
    catch {
        throw "No se pudo adquirir el bloqueo exclusivo de ai-dev: $($_.Exception.Message)"
    }

    return $LockPath
}

function Exit-AiDevLock {
    param([string]$LockPath)

    if ($LockPath -and (Test-Path $LockPath)) {
        try {
            $Existing = [System.IO.File]::ReadAllText($LockPath) | ConvertFrom-Json
            if ([int]$Existing.pid -eq $PID) {
                Remove-Item -LiteralPath $LockPath -Force
            }
        }
        catch {
            # Un bloqueo ilegible se considera recuperable en la siguiente ejecución.
        }
    }
}
# Configuración específica de cada agente. El controlador no conoce detalles
# de invocación más allá de resolver el adaptador correspondiente.
$Config = @{
    codex = @{
        Root = Join-Path $env:LOCALAPPDATA "OpenAI\Codex\bin"
    }
    opencode = @{
        Command = "opencode"
        Model   = "opencode/big-pickle"
    }
}

function Test-Project {
    param(
        [string]$Path,
        [switch]$Resume
    )

    $Path = (Resolve-Path $Path).Path

    if (-not (Test-Path (Join-Path $Path "TASKS.md"))) {
        throw "El proyecto no contiene TASKS.md"
    }

    $State = Read-RunState -Path $Path

    # Una ejecución marcada como lista para commit representa una
    # recuperación válida después de que el agente terminó.
    $RecoveryAllowed = $false

    if ($State -and $State.phase -in @("ready-to-commit", "running", "agent-failed", "committed", "pushed", "pr-created", "ci-passed", "merged")) {
        if ($State.before_fingerprints -and $State.phase -in @("running", "ready-to-commit")) {
            Assert-AiDevPreexistingChangesUnmodified -Path $Path -Fingerprints @($State.before_fingerprints)
        }
        if ($null -ne $State.agent_exit_code -and [int]$State.agent_exit_code -ne 0) {
            Write-Host ""
            Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
            Write-Host "La ejecución anterior terminó con error del agente (exit $($State.agent_exit_code))." -ForegroundColor Red
            Write-Host "No se permitirá -Resume sobre una ejecución fallida." -ForegroundColor Yellow
            Write-Host "Revisa los cambios realizados antes de iniciar una nueva tarea." -ForegroundColor Yellow
            exit 8
        }
        if ($State.phase -eq "agent-failed") {
            Write-Host ""
            Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
            Write-Host "La ejecución anterior quedó en estado 'agent-failed'." -ForegroundColor Red
            Write-Host "No se iniciará una nueva tarea automáticamente." -ForegroundColor Yellow
            Write-Host "Revisa manualmente los cambios antes de continuar." -ForegroundColor Yellow
            exit 8
        }
        if ($State.phase -in @("committed", "pushed", "pr-created", "ci-passed", "merged") -and -not $Resume) {
            Write-Host ""
            Write-Host "Existe una operación remota pendiente de finalizar." -ForegroundColor Yellow
            Write-Host "Usa -Resume para continuar de forma segura." -ForegroundColor Yellow
            exit
        }
        if ($State.phase -eq "running") {
            $CurrentTasksContent = [System.IO.File]::ReadAllText(
                (Join-Path $Path "TASKS.md"),
                [System.Text.Encoding]::UTF8
            )

            $BeforeTasksLines = @(
                ([string]$State.tasks_before_content).TrimEnd("`r", "`n") -split '\r?\n' |
                Where-Object { $_.Trim() -ne "" }
            )

            $CurrentTasksLines = @(
                $CurrentTasksContent.TrimEnd("`r", "`n") -split '\r?\n' |
                Where-Object { $_.Trim() -ne "" }
            )

            $PendingIndex = -1

            for ($i = 0; $i -lt $BeforeTasksLines.Count; $i++) {
                if ($BeforeTasksLines[$i] -match '^-\s*\[\s*\]\s*') {
                    $PendingIndex = $i
                    break
                }
            }

            $TaskCompleted = $false

            if ($PendingIndex -ge 0 -and $PendingIndex -lt $CurrentTasksLines.Count) {
                $ExpectedTasksLines = @($BeforeTasksLines)
                $ExpectedTasksLines[$PendingIndex] =
                    $ExpectedTasksLines[$PendingIndex] -replace '^(-\s*)\[\s*\]', '$1[x]'

                $TaskCompleted = $true

                if ($BeforeTasksLines.Count -ne $CurrentTasksLines.Count) {
                    $TaskCompleted = $false
                }
                else {
                    for ($i = 0; $i -lt $BeforeTasksLines.Count; $i++) {
                        if ($i -ne $PendingIndex -and
                            $BeforeTasksLines[$i] -ne $CurrentTasksLines[$i]) {
                            $TaskCompleted = $false
                            break
                        }
                    }

                    if ($TaskCompleted -and
                        $CurrentTasksLines[$PendingIndex] -ne $ExpectedTasksLines[$PendingIndex]) {
                        $TaskCompleted = $false
                    }
                }
            }

            if (-not $TaskCompleted) {
                Write-Host ""
                Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
                Write-Host "La ejecución quedó en estado 'running', pero TASKS.md no confirma que la tarea haya terminado." -ForegroundColor Red
                Write-Host "No se realizará recuperación automática." -ForegroundColor Yellow
                exit 7
            }

            Write-Host ""
            Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
            Write-Host "La ejecución quedó interrumpida, pero TASKS.md confirma que la tarea terminó." -ForegroundColor Green
            Write-Host "Se continuará con la validación y el commit sin volver a ejecutar el agente." -ForegroundColor Yellow

            $RecoveryAllowed = $true
            $CurrentStatus = @(git -C $Path status --porcelain)

            $BeforeStatusComparable = @(
                @($State.before_status) |
                    Where-Object {
                        $_ -notmatch '\.git[\\/]' -and
                        $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$' -and
                        $_ -notmatch '^\s*[MADRCU?]{1,2}\s+TASKS\.md$'
                    }
            )

            $CurrentStatusComparable = @(
                $CurrentStatus |
                    Where-Object {
                        $_ -notmatch '\.git[\\/]' -and
                        $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$' -and
                        $_ -notmatch '^\s*[MADRCU?]{1,2}\s+TASKS\.md$'
                    }
            )

            $RecoveryStatusMismatch = @()

            foreach ($BeforeEntry in $BeforeStatusComparable) {
                $BeforePath = $BeforeEntry.Substring(3)

                $CurrentEntry = $CurrentStatusComparable |
                    Where-Object { $_.Substring(3) -eq $BeforePath } |
                    Select-Object -First 1

                if (-not $CurrentEntry -or $CurrentEntry -ne $BeforeEntry) {
                    $RecoveryStatusMismatch += $BeforeEntry
                }
            }

            if ($RecoveryStatusMismatch.Count -gt 0) {
                Write-Host ""
                Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
                Write-Host "La recuperación detectó que un cambio preexistente fue alterado durante la ejecución." -ForegroundColor Red
                Write-Host ""
                Write-Host "Cambios preexistentes afectados:" -ForegroundColor Yellow
                Write-Host $RecoveryStatusMismatch
                Write-Host ""
                Write-Host "No se realizará recuperación automática para proteger esos cambios." -ForegroundColor Yellow
                exit 6
            }
        }       
        if ($State.phase -eq "ready-to-commit") {
            $CurrentStatus = @(git -C $Path status --porcelain)
            $ExpectedStatus = @($State.after_status)

        $CurrentComparable = @(
            $CurrentStatus |
                Where-Object {
                    $_ -notmatch '\.git[\\/]' -and
                    $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$'
                }
        )

        $ExpectedComparable = @(
            $ExpectedStatus |
                Where-Object {
                    $_ -notmatch '\.git[\\/]' -and
                    $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$'
                }
        )

        $CurrentText = $CurrentComparable -join "`n"
        $ExpectedText = $ExpectedComparable -join "`n"

        $IndexMatchesExpectedTree = $false
        if ($State.expected_commit_tree) {
            $CurrentIndexTree = ((git -C $Path write-tree 2>$null) -join "").Trim()
            $IndexMatchesExpectedTree = (
                $LASTEXITCODE -eq 0 -and
                $CurrentIndexTree -eq [string]$State.expected_commit_tree
            )
        }

        if ($CurrentText -ne $ExpectedText -and -not $IndexMatchesExpectedTree) {
            Write-Host ""
            Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
            Write-Host "La ejecución interrumpida ya no coincide con el estado esperado." -ForegroundColor Red
            Write-Host ""
            Write-Host "Cambios actuales:" -ForegroundColor Yellow
            Write-Host $CurrentText
            Write-Host ""
            Write-Host "Cambios esperados de la recuperación:" -ForegroundColor Yellow
            Write-Host $ExpectedText
            exit 6
        }

        $RecoveryAllowed = $true

        Write-Host ""
        Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
        Write-Host "Se detectó una ejecución anterior lista para commit." -ForegroundColor Green
        Write-Host "Tarea: $($State.task)" -ForegroundColor Yellow
        }
    }

    if (-not $Resume -and -not $DryRun) {
        $StagedPaths = @(Get-AiDevStagedPaths -Path $Path)
        if ($StagedPaths.Count -gt 0) {
            Write-Host ""
            Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
            Write-Host "Hay cambios preparados en staging. Se detiene para evitar incluirlos en el commit de la tarea:" -ForegroundColor Red
            Write-Host $StagedPaths
            Write-Host "Haz commit o quita esos archivos de staging antes de continuar." -ForegroundColor Yellow
            exit 9
        }
    }

    # TASKS.md es la cola de trabajo: se permite modificada sin commit.
    $Dirty = @(git -C $Path status --porcelain) |
        Where-Object {
            $_ -notmatch 'TASKS\.md' -and
            $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$'
        }

    if ($Dirty.Count -gt 0 -and -not $RecoveryAllowed -and -not $DryRun) {
        Write-Host ""
        Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
        Write-Host "El working tree no está limpio. Deteniendo antes de ejecutar cualquier tarea:" -ForegroundColor Red
        Write-Host $Dirty
        exit 1
    }

    return $Path
}

function Get-PendingTask {
    param([string]$Path)

    $TaskFile = [System.IO.File]::ReadAllText(
        (Join-Path $Path "TASKS.md"),
        [System.Text.Encoding]::UTF8
    )

    if ([string]::IsNullOrWhiteSpace($TaskFile)) {
        return $null
    }

    $PendingTask = [regex]::Match(
        $TaskFile,
        '(?ms)^-\s*\[\s*\]\s*(.+?)(?=\r?\n(?:-\s*\[[ xX]\]|#{1,6}\s)|\z)'
    )

    if (-not $PendingTask.Success) {
        return $null
    }

    return $PendingTask.Groups[1].Value.Trim()
}

function Get-DefaultBranch {
    param([string]$Path)

    $RemoteHead = ((git -C $Path symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>$null) -join "").Trim()
    if ($RemoteHead -and $RemoteHead -match '^origin/') {
        return $RemoteHead.Substring("origin/".Length)
    }

    if (Get-Command gh -ErrorAction SilentlyContinue) {
        $GhDefault = ((gh repo view --json defaultBranchRef --jq .defaultBranchRef.name 2>$null) -join "").Trim()
        if ($LASTEXITCODE -eq 0 -and $GhDefault) {
            return $GhDefault
        }
    }

    foreach ($Candidate in @("main", "master")) {
        git -C $Path show-ref --verify --quiet "refs/remotes/origin/$Candidate"
        if ($LASTEXITCODE -eq 0) {
            return $Candidate
        }
    }

    throw "No se pudo determinar la rama por defecto. Configura origin/HEAD o usa un repositorio GitHub accesible con gh."
}

function Update-DefaultBranch {
    param(
        [string]$Path,
        [string]$Branch
    )

    git -C $Path fetch origin $Branch
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo actualizar origin/$Branch."
    }

    $CurrentBranch = ((git -C $Path branch --show-current) -join "").Trim()
    if ($CurrentBranch -ne $Branch) {
        git -C $Path checkout $Branch
        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo regresar a la rama por defecto $Branch."
        }
    }

    git -C $Path merge --ff-only "origin/$Branch"
    if ($LASTEXITCODE -ne 0) {
        throw "La rama por defecto $Branch no puede actualizarse con fast-forward."
    }
}

function New-TaskBranch {
    param(
        [string]$Path,
        [string]$Branch,
        [string]$DefaultBranch
    )

    git -C $Path show-ref --verify --quiet "refs/heads/$Branch"
    $BranchExists = ($LASTEXITCODE -eq 0)
    $RemoteBranchExists = [bool](git -C $Path ls-remote --heads origin $Branch)

    if ($BranchExists) {
        $CurrentBranch = ((git -C $Path branch --show-current) -join "").Trim()

        if ($CurrentBranch -eq $Branch) {
            Write-Host "La rama $Branch ya es la rama actual. Se reutiliza para esta tarea." -ForegroundColor Yellow
        }
        else {
            throw "La rama $Branch ya existe. No se reutiliza automáticamente: no se puede demostrar que pertenezca exclusivamente a la tarea actual. Usa otro -BranchName o inspecciónala manualmente."
        }
    }
    elseif ($RemoteBranchExists) {
        throw "La rama remota origin/$Branch ya existe. Usa otro -BranchName para no sobrescribir trabajo remoto."
    }
    else {
        $BaseRef = "origin/$DefaultBranch"
        git -C $Path show-ref --verify --quiet "refs/heads/$DefaultBranch"
        if ($LASTEXITCODE -eq 0) {
            git -C $Path merge-base --is-ancestor "origin/$DefaultBranch" $DefaultBranch
            if ($LASTEXITCODE -eq 0) {
                # Incluye commits locales todavía no publicados, como mejoras
                # del propio controlador, sin ignorar cambios remotos.
                $BaseRef = $DefaultBranch
            }
            else {
                git -C $Path merge-base --is-ancestor $DefaultBranch "origin/$DefaultBranch"
                if ($LASTEXITCODE -ne 0) {
                    throw "La rama local $DefaultBranch y origin/$DefaultBranch divergieron. Sincronízalas antes de crear una rama de tarea."
                }
            }
        }

        git -C $Path checkout -b $Branch $BaseRef

        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo crear $Branch desde $BaseRef."
        }
    }
}

function ConvertTo-AiDevProcessArgument {
    param([AllowEmptyString()][string]$Argument)

    if ($Argument.Length -gt 0 -and $Argument -notmatch '[\s"]') {
        return $Argument
    }

    # Reglas de escape de CommandLineToArgvW para ProcessStartInfo.Arguments.
    $Builder = New-Object System.Text.StringBuilder
    $null = $Builder.Append('"')
    $Backslashes = 0
    foreach ($Character in $Argument.ToCharArray()) {
        if ($Character -eq '\') {
            $Backslashes++
            continue
        }
        if ($Character -eq '"') {
            $null = $Builder.Append((('\' * (($Backslashes * 2) + 1)) -join ''))
            $null = $Builder.Append('"')
            $Backslashes = 0
            continue
        }
        if ($Backslashes -gt 0) {
            $null = $Builder.Append((('\' * $Backslashes) -join ''))
            $Backslashes = 0
        }
        $null = $Builder.Append($Character)
    }
    if ($Backslashes -gt 0) {
        $null = $Builder.Append((('\' * ($Backslashes * 2)) -join ''))
    }
    $null = $Builder.Append('"')
    return $Builder.ToString()
}

function Invoke-AiDevProcess {
    param(
        [string]$FilePath,
        [string[]]$Arguments,
        [string]$WorkingDirectory,
        [AllowEmptyString()]
        [string]$StandardInput = "",
        [int]$TimeoutMinutes,
        [string]$LogPath
    )

    $StartInfo = [System.Diagnostics.ProcessStartInfo]::new()
    $StartInfo.FileName = $FilePath
    $StartInfo.WorkingDirectory = $WorkingDirectory
    $StartInfo.UseShellExecute = $false
    $StartInfo.RedirectStandardOutput = $true
    $StartInfo.RedirectStandardError = $true
    $StartInfo.RedirectStandardInput = $true
    $StartInfo.CreateNoWindow = $true
    $Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    if ($StartInfo.PSObject.Properties.Name -contains 'StandardOutputEncoding') {
        $StartInfo.StandardOutputEncoding = $Utf8NoBom
        $StartInfo.StandardErrorEncoding = $Utf8NoBom
    }
    $StartInfo.Arguments = (@(
        foreach ($Argument in $Arguments) {
            ConvertTo-AiDevProcessArgument -Argument ([string]$Argument)
        }
    ) -join ' ')

    $Process = [System.Diagnostics.Process]::new()
    $Process.StartInfo = $StartInfo
    $StartedAt = Get-Date

    if (-not $Process.Start()) {
        throw "No se pudo iniciar el proceso: $FilePath"
    }

    $StdOutTask = $Process.StandardOutput.ReadToEndAsync()
    $StdErrTask = $Process.StandardError.ReadToEndAsync()
    if ($StandardInput) {
        $InputBytes = $Utf8NoBom.GetBytes($StandardInput)
        $Process.StandardInput.BaseStream.Write($InputBytes, 0, $InputBytes.Length)
        $Process.StandardInput.BaseStream.Flush()
    }
    $Process.StandardInput.Close()

    $Deadline = (Get-Date).AddMinutes($TimeoutMinutes)
    $NextHeartbeat = (Get-Date).AddSeconds(30)
    while (-not $Process.HasExited -and (Get-Date) -lt $Deadline) {
        $null = $Process.WaitForExit(1000)
        if (-not $Process.HasExited -and (Get-Date) -ge $NextHeartbeat) {
            $Elapsed = [int]((Get-Date) - $StartedAt).TotalSeconds
            Write-Host "Agente en ejecución ($Elapsed s). Log: $LogPath" -ForegroundColor DarkGray
            $NextHeartbeat = (Get-Date).AddSeconds(30)
        }
    }
    $TimedOut = -not $Process.HasExited
    if ($TimedOut) {
        try {
            $TaskKill = Get-Command taskkill.exe -ErrorAction SilentlyContinue
            if ($TaskKill) {
                & $TaskKill.Source /PID $Process.Id /T /F 2>$null | Out-Null
            }
            elseif (-not $Process.HasExited) {
                $Process.Kill()
            }
            $Process.WaitForExit()
        }
        catch {
            Write-Host "No se pudo terminar completamente el árbol del agente." -ForegroundColor Yellow
        }
    }

    $StdOut = $StdOutTask.GetAwaiter().GetResult()
    $StdErr = $StdErrTask.GetAwaiter().GetResult()
    $CompletedAt = Get-Date
    $Header = @(
        "ai-dev process log",
        "command: $FilePath",
        "started: $($StartedAt.ToUniversalTime().ToString('o'))",
        "completed: $($CompletedAt.ToUniversalTime().ToString('o'))",
        "timeout: $TimedOut",
        "",
        "--- stdout ---",
        $StdOut,
        "--- stderr ---",
        $StdErr
    ) -join "`r`n"

    [System.IO.File]::WriteAllText($LogPath, $Header, [System.Text.UTF8Encoding]::new($false))
    if ($StdOut) { Write-Host $StdOut.TrimEnd() }
    if ($StdErr) { Write-Host $StdErr.TrimEnd() -ForegroundColor Yellow }

    if ($TimedOut) {
        Write-Host "El agente superó el timeout de $TimeoutMinutes minuto(s)." -ForegroundColor Red
        return 124
    }
    return $Process.ExitCode
}

function Invoke-Codex {
    param(
        [string]$Path,
        [string]$Instruction,
        [hashtable]$AgentConfig,
        [string]$Model,
        [int]$TimeoutMinutes,
        [string]$LogPath,
        [ValidateSet("read-only", "workspace-write", "danger-full-access")]
        [string]$Sandbox = "workspace-write"
    )

    $Exe = $null
    $CodexCommand = Get-Command codex -ErrorAction SilentlyContinue
    if ($CodexCommand) {
        $Exe = $CodexCommand.Source
    }
    if (-not $Exe) {
        $Exe = Get-ChildItem (Join-Path $AgentConfig.Root "*\codex.exe") -File -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 1 -ExpandProperty FullName
    }

    if (-not $Exe) {
        throw "No se encontró Codex CLI en: $($AgentConfig.Root)"
    }

    $CliArgs = @("exec", "--sandbox", $Sandbox, "--cd", $Path)
    if ($Model) {
        $CliArgs += @("--model", $Model)
    }
    $CliArgs += "-"

    return Invoke-AiDevProcess `
        -FilePath $Exe `
        -Arguments $CliArgs `
        -WorkingDirectory $Path `
        -StandardInput $Instruction `
        -TimeoutMinutes $TimeoutMinutes `
        -LogPath $LogPath
}

function Invoke-OpenCode {
    param(
        [string]$Path,
        [string]$Instruction,
        [hashtable]$AgentConfig,
        [string]$Model,
        [int]$TimeoutMinutes,
        [string]$LogPath
    )

    $Cmd = $AgentConfig.Command

    if (-not (Get-Command $Cmd -ErrorAction SilentlyContinue)) {
        throw "No se encontró OpenCode CLI en el PATH: $Cmd"
    }

    $ResolvedModel = if ($Model) { $Model } else { $AgentConfig.Model }

    $ResolvedCommand = (Get-Command $Cmd -ErrorAction Stop).Source
    $Executable = $ResolvedCommand
    $Arguments = @("run", $Instruction, "--dir", $Path, "--model", $ResolvedModel)
    $ExecutableExtension = [System.IO.Path]::GetExtension($Executable).ToLowerInvariant()
    if ($ExecutableExtension -eq ".ps1") {
        $Pwsh = (Get-Process -Id $PID).Path
        $Arguments = @(
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy", "Bypass",
            "-File", $Executable
        ) + $Arguments
        $Executable = $Pwsh
    }
    elseif ($ExecutableExtension -in @(".cmd", ".bat")) {
        $CommandProcessor = if ($env:ComSpec) { $env:ComSpec } else { "cmd.exe" }
        $BatchCommand = (@($Executable) + $Arguments | ForEach-Object {
            ConvertTo-AiDevProcessArgument -Argument ([string]$_)
        }) -join " "
        $Arguments = @("/d", "/s", "/c", $BatchCommand)
        $Executable = $CommandProcessor
    }

    return Invoke-AiDevProcess `
        -FilePath $Executable `
        -Arguments $Arguments `
        -WorkingDirectory $Path `
        -TimeoutMinutes $TimeoutMinutes `
        -LogPath $LogPath
}

function Invoke-CustomAgent {
    param(
        [string]$AgentName,
        [string]$Path,
        [string]$Instruction,
        [string]$Model,
        [object]$ProjectConfig,
        [int]$TimeoutMinutes,
        [string]$LogPath
    )

    $AgentProperty = if ($ProjectConfig -and $ProjectConfig.agents) {
        $ProjectConfig.agents.PSObject.Properties[$AgentName]
    }
    else {
        $null
    }
    if (-not $AgentProperty) {
        throw "Agente desconocido '$AgentName'. Defínelo en .ai-dev.json o usa codex/opencode."
    }

    $Definition = $AgentProperty.Value
    if (-not $Model -and $Definition.model) {
        $Model = [string]$Definition.model
    }
    $Command = [string]$Definition.command
    if (-not $Command) {
        throw "El agente '$AgentName' no define 'command' en .ai-dev.json."
    }
    $Resolved = Get-Command $Command -ErrorAction SilentlyContinue
    if (-not $Resolved) {
        throw "No se encontró el comando del agente '$AgentName': $Command"
    }

    $Arguments = @()
    $InstructionInArguments = $false
    foreach ($ArgumentTemplate in @($Definition.arguments)) {
        $Argument = [string]$ArgumentTemplate
        if ($Argument.Contains("{instruction}")) {
            $InstructionInArguments = $true
        }
        $Argument = $Argument.Replace("{project}", $Path)
        $Argument = $Argument.Replace("{model}", $Model)
        $Argument = $Argument.Replace("{instruction}", $Instruction)
        $Arguments += $Argument
    }

    $Executable = $Resolved.Source
    $ExecutableExtension = [System.IO.Path]::GetExtension($Executable).ToLowerInvariant()
    if ($ExecutableExtension -eq ".ps1") {
        $Pwsh = (Get-Process -Id $PID).Path
        $Arguments = @(
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy", "Bypass",
            "-File", $Executable
        ) + $Arguments
        $Executable = $Pwsh
    }
    elseif ($ExecutableExtension -in @(".cmd", ".bat")) {
        $CommandProcessor = if ($env:ComSpec) { $env:ComSpec } else { "cmd.exe" }
        $BatchCommand = (@($Executable) + $Arguments | ForEach-Object {
            ConvertTo-AiDevProcessArgument -Argument ([string]$_)
        }) -join " "
        $Arguments = @("/d", "/s", "/c", $BatchCommand)
        $Executable = $CommandProcessor
    }

    return Invoke-AiDevProcess `
        -FilePath $Executable `
        -Arguments $Arguments `
        -WorkingDirectory $Path `
        -StandardInput $(if ($InstructionInArguments) { "" } else { $Instruction }) `
        -TimeoutMinutes $TimeoutMinutes `
        -LogPath $LogPath
}

function Invoke-Agent {
    param(
        [string]$AgentName,
        [string]$Path,
        [string]$Instruction,
        [string]$Model,
        [object]$ProjectConfig,
        [int]$TimeoutMinutes,
        [string]$LogPath
    )

    switch ($AgentName) {
        "codex" {
            return Invoke-Codex -Path $Path -Instruction $Instruction -AgentConfig $Config.codex -Model $Model -TimeoutMinutes $TimeoutMinutes -LogPath $LogPath
        }
        "opencode" {
            return Invoke-OpenCode -Path $Path -Instruction $Instruction -AgentConfig $Config.opencode -Model $Model -TimeoutMinutes $TimeoutMinutes -LogPath $LogPath
        }
        default {
            return Invoke-CustomAgent -AgentName $AgentName -Path $Path -Instruction $Instruction -Model $Model -ProjectConfig $ProjectConfig -TimeoutMinutes $TimeoutMinutes -LogPath $LogPath
        }
    }
}

function Test-PrChecksGreen {
    param([string]$PrNumber)

    $RawChecks = gh pr checks $PrNumber --json name,state 2>&1 | Out-String
    $ChecksExitCode = $LASTEXITCODE
    # gh usa exit 8 cuando todavía hay checks pendientes, aunque devuelve JSON
    # válido que necesitamos interpretar.
    if ($ChecksExitCode -notin @(0, 8)) {
        return @{ Green = $false; Reason = "No se pudo consultar el estado de los checks del PR #$PrNumber." }
    }

    try {
        $Checks = @(($RawChecks | ConvertFrom-Json))
    }
    catch {
        return @{ Green = $false; Reason = "El formato de checks del PR #$PrNumber no se pudo interpretar de forma segura." }
    }

    if ($Checks.Count -eq 0) {
        return @{ Green = $false; Reason = "El PR #$PrNumber no tiene checks registrados." }
    }

    foreach ($Check in $Checks) {
        $State = ([string]$Check.state).ToUpperInvariant()
        if (-not $State) {
            return @{ Green = $false; Reason = "El PR #$PrNumber contiene un check sin estado interpretable." }
        }

        if ($State -ne "SUCCESS") {
            return @{ Green = $false; Reason = "El PR #$PrNumber contiene un check en estado $State; no está completamente verde." }
        }
    }

    return @{ Green = $true; Reason = "Todos los checks del PR #$PrNumber terminaron correctamente." }
}

function Invoke-PrMerge {
    param(
        [string]$PrNumber,
        [switch]$Squash
    )

    $State = ((gh pr view $PrNumber --json mergeStateStatus --jq .mergeStateStatus) -join "").Trim()

    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo consultar el estado de merge del PR #$PrNumber."
    }

    if ($State -ne "CLEAN") {
        throw "El PR #$PrNumber no tiene un estado de merge seguro (estado $State)."
    }

    $Checks = Test-PrChecksGreen -PrNumber $PrNumber
    if (-not $Checks.Green) {
        throw $Checks.Reason
    }

    $Mode = if ($Squash) { "--squash" } else { "--merge" }

    if (-not (Confirm-AiDevAction "¿Merge del PR #$PrNumber ($Mode)? (s/n)")) {
        Write-Host ""
        Write-Host "Merge cancelado." -ForegroundColor Yellow
        return $false
    }

    gh pr merge $PrNumber $Mode --delete-branch
    $MergeExitCode = $LASTEXITCODE

    $PostMergeState = ((gh pr view $PrNumber --json state --jq .state) -join "").Trim()
    $PostMergeQueryExitCode = $LASTEXITCODE

    if ($PostMergeQueryExitCode -ne 0 -or -not $PostMergeState) {
        throw "No se pudo verificar el estado final del PR #$PrNumber después del merge."
    }

    $PostMergeState = $PostMergeState.ToUpperInvariant()

    if ($PostMergeState -eq "MERGED") {
        if ($MergeExitCode -ne 0) {
            Write-Host ""
            Write-Host "El PR #$PrNumber fue mergeado, pero la limpieza posterior de la rama devolvió un error." -ForegroundColor Yellow
            Write-Host "El merge remoto se considera exitoso." -ForegroundColor Yellow
        }

        return $true
    }

    if ($MergeExitCode -ne 0) {
        throw "El merge del PR #$PrNumber falló y el PR permanece en estado $PostMergeState."
    }

    throw "La operación terminó sin error, pero el PR #$PrNumber no aparece como MERGED; estado: $PostMergeState."
}

$ProjectPath = (Resolve-Path $ProjectPath).Path
$ProjectConfig = Read-AiDevProjectConfig -Path $ProjectPath
$ConfiguredValidations = @($ValidationCommand)
if ($ProjectConfig) {
    $ConfiguredValidations += @($ProjectConfig.validationCommands)
    if (-not $PSBoundParameters.ContainsKey("AgentTimeoutMinutes") -and $ProjectConfig.agentTimeoutMinutes) {
        $AgentTimeoutMinutes = [int]$ProjectConfig.agentTimeoutMinutes
    }
    if (-not $PSBoundParameters.ContainsKey("CiTimeoutMinutes") -and $ProjectConfig.ciTimeoutMinutes) {
        $CiTimeoutMinutes = [int]$ProjectConfig.ciTimeoutMinutes
    }
    if (-not $PSBoundParameters.ContainsKey("CiPollSeconds") -and $ProjectConfig.ciPollSeconds) {
        $CiPollSeconds = [int]$ProjectConfig.ciPollSeconds
    }
    if (-not $PSBoundParameters.ContainsKey("MaxRetries") -and $null -ne $ProjectConfig.maxRetries) {
        $MaxRetries = [int]$ProjectConfig.maxRetries
    }
    if (-not $PSBoundParameters.ContainsKey("RetryDelaySeconds") -and $ProjectConfig.retryDelaySeconds) {
        $RetryDelaySeconds = [int]$ProjectConfig.retryDelaySeconds
    }
    if (-not $Model -and $ProjectConfig.model) {
        $Model = [string]$ProjectConfig.model
    }
}
$ConfiguredValidations = @(
    $ConfiguredValidations |
        ForEach-Object { if ($null -ne $_) { ([string]$_).Trim() } } |
        Where-Object { -not [string]::IsNullOrWhiteSpace($_) } |
        Select-Object -Unique
)

if ($AgentTimeoutMinutes -lt 1 -or $AgentTimeoutMinutes -gt 1440) { throw "agentTimeoutMinutes debe estar entre 1 y 1440." }
if ($CiTimeoutMinutes -lt 1 -or $CiTimeoutMinutes -gt 1440) { throw "ciTimeoutMinutes debe estar entre 1 y 1440." }
if ($CiPollSeconds -lt 1 -or $CiPollSeconds -gt 300) { throw "ciPollSeconds debe estar entre 1 y 300." }
if ($MaxRetries -lt 0 -or $MaxRetries -gt 10) { throw "maxRetries debe estar entre 0 y 10." }
if ($RetryDelaySeconds -lt 1 -or $RetryDelaySeconds -gt 300) { throw "retryDelaySeconds debe estar entre 1 y 300." }

if ($Doctor) {
    Write-Host "=== AI-DEV DOCTOR ===" -ForegroundColor Cyan
    $DoctorFailed = $false
    Write-Host "[OK] Proyecto: $ProjectPath" -ForegroundColor Green
    Write-Host "[OK] Git: $((git --version) -join ' ')" -ForegroundColor Green
    if (Test-Path (Join-Path $ProjectPath "TASKS.md")) {
        Write-Host "[OK] TASKS.md encontrado" -ForegroundColor Green
    }
    else {
        Write-Host "[ERROR] Falta TASKS.md" -ForegroundColor Red
        $DoctorFailed = $true
    }

    $AgentAvailable = if ($Agent -eq "codex") {
        [bool](Get-Command codex -ErrorAction SilentlyContinue) -or
        [bool](Get-ChildItem (Join-Path $Config.codex.Root "*\codex.exe") -File -ErrorAction SilentlyContinue | Select-Object -First 1)
    }
    elseif ($Agent -eq "opencode") {
        [bool](Get-Command $Config.opencode.Command -ErrorAction SilentlyContinue)
    }
    elseif ($ProjectConfig -and $ProjectConfig.agents -and $ProjectConfig.agents.PSObject.Properties[$Agent]) {
        [bool](Get-Command ([string]$ProjectConfig.agents.PSObject.Properties[$Agent].Value.command) -ErrorAction SilentlyContinue)
    }
    else {
        $false
    }
    if ($AgentAvailable) {
        Write-Host "[OK] Agente disponible: $Agent" -ForegroundColor Green
    }
    else {
        Write-Host "[ERROR] Agente no disponible: $Agent" -ForegroundColor Red
        $DoctorFailed = $true
    }

    $Staged = @(Get-AiDevStagedPaths -Path $ProjectPath)
    if ($Staged.Count -eq 0) {
        Write-Host "[OK] No hay cambios staged preexistentes" -ForegroundColor Green
    }
    else {
        Write-Host "[WARN] Hay cambios staged; una ejecución real se detendrá:" -ForegroundColor Yellow
        Write-Host $Staged
    }
    if (Get-Command gh -ErrorAction SilentlyContinue) {
        gh auth status 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "[OK] GitHub CLI autenticado" -ForegroundColor Green
        }
        else {
            Write-Host "[WARN] GitHub CLI instalado pero sin autenticación válida" -ForegroundColor Yellow
        }
    }
    else {
        Write-Host "[WARN] GitHub CLI no instalado; PR/CI/Merge no estarán disponibles" -ForegroundColor Yellow
    }
    Write-Host "Validaciones configuradas: $($ConfiguredValidations.Count)"
    if ($DoctorFailed) { exit 2 }
    exit 0
}

$AiDevLockPath = $null
if (-not ($Batch -or $Review)) {
    $AiDevLockPath = Enter-AiDevLock -Path $ProjectPath
}

try {
$ProjectPath = Test-Project -Path $ProjectPath -Resume:$Resume
$TasksFile = Join-Path $ProjectPath "TASKS.md"
if ($UpdateDefault) {
$UpdateState = $null

    if ($Resume) {
        $UpdateState = Read-RunState -Path $ProjectPath

        if (-not $UpdateState -or $UpdateState.phase -ne "merged") {
            throw "-Resume -UpdateDefault solo es válido para una ejecución en fase 'merged'."
        }
    }

    $UpdateDirty = @(
        git -C $ProjectPath status --porcelain |
            Where-Object {
                $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$'
            }
    )

    if ($UpdateDirty.Count -gt 0) {
        throw "No se puede actualizar la rama default con cambios locales pendientes. Revisa antes de continuar."
    }

    $DefaultBranch = Get-DefaultBranch -Path $ProjectPath

    try {
        Update-DefaultBranch -Path $ProjectPath -Branch $DefaultBranch

        Write-Host ""
        Write-Host "Rama local $DefaultBranch actualizada correctamente." -ForegroundColor Green
    }
    catch {
        Write-Host ""
        Write-Host "No se pudo actualizar la rama local $DefaultBranch." -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Yellow
        exit 2
    }
    if ($UpdateState) {
        Remove-RunState -Path $ProjectPath
    }
    exit 0
}
if ($Plan) {
    if ($Resume) {
        throw "-Plan no puede combinarse con -Resume."
    }

    if ($Agent -ne "codex") {
        throw "-Plan solo admite el agente codex, porque requiere sandbox de solo lectura."
    }

    $Task = Get-PendingTask -Path $ProjectPath

    if (-not $Task) {
        Write-Host "No hay tareas pendientes para planificar." -ForegroundColor Yellow
        exit 0
    }

    $PlanInstruction = @"
Revisa la primera tarea pendiente de TASKS.md en este repositorio.

Explica en una sola línea si la tarea es clara y, si no lo es, qué información falta.
No modifiques archivos, incluido TASKS.md.
No ejecutes comandos que escriban, no hagas commit, push, PR ni merge.
"@

    $PlanLogDirectory = Get-AiDevLogDirectory -Path $ProjectPath
    $null = New-Item -ItemType Directory -Path $PlanLogDirectory -Force
    $PlanLogPath = Join-Path $PlanLogDirectory "$(Get-Date -Format 'yyyyMMdd-HHmmss')-plan.log"

    $PlanExitCode = Invoke-Codex `
        -Path $ProjectPath `
        -Instruction $PlanInstruction `
        -AgentConfig $Config.codex `
        -Model $Model `
        -TimeoutMinutes $AgentTimeoutMinutes `
        -LogPath $PlanLogPath `
        -Sandbox "read-only"

    exit $PlanExitCode
}
if ($DryRun) {
    if ($Resume) {
        throw "-DryRun no puede combinarse con -Resume."
    }

    $DryTask = Get-PendingTask -Path $ProjectPath
    Write-Host ""
    Write-Host "=== AI-DEV DRY RUN ===" -ForegroundColor Cyan
    Write-Host "Proyecto: $ProjectPath"
    Write-Host "Agente: $Agent"
    if (-not $DryTask) {
        Write-Host "No hay tareas pendientes." -ForegroundColor Yellow
        exit 0
    }

    $DryTaskId = Get-AiDevTaskId -Task $DryTask
    Write-Host "Task ID: $DryTaskId"
    Write-Host "Tarea:" -ForegroundColor Yellow
    Write-Host $DryTask
    if ($Branch) {
        $DryBranch = $BranchName
        if (-not $DryBranch) {
            $DryTitle = ($DryTask -split '\r?\n')[0].Trim()
            $DryNormalized = $DryTitle.Normalize([System.Text.NormalizationForm]::FormD)
            $DrySlug = (($DryNormalized -replace '\p{M}', '') -replace '[^a-zA-Z0-9]+', '-').Trim('-').ToLower()
            $DryBranch = "ai-dev/$DrySlug"
        }
        Write-Host "Rama prevista: $DryBranch"
    }
    $DryActions = @()
    if ($Commit) { $DryActions += "commit" }
    if ($Push) { $DryActions += "push" }
    if ($PR) { $DryActions += "PR" }
    if ($CI) { $DryActions += "CI" }
    if ($Merge) { $DryActions += "merge" }
    if ($DryActions.Count -eq 0) { $DryActions += "solo agente" }
    Write-Host "Acciones: $($DryActions -join ', ')"
    $DryDirty = @(Get-AiDevChangedPaths -Path $ProjectPath)
    if ($DryDirty.Count -gt 0) {
        Write-Host "Cambios existentes que se preservarían:" -ForegroundColor Yellow
        Write-Host $DryDirty
    }
    Write-Host "No se modificó ningún archivo." -ForegroundColor Green
    exit 0
}
$RunState = Read-RunState -Path $ProjectPath
function Find-CompletedRunCommit {
    param(
        [string]$Path,
        [object]$State
    )

    if (-not $State.expected_commit_tree) {
        return $null
    }

    $null = git -C $Path rev-parse --verify "$($State.base_commit)^{commit}" 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw "El base_commit guardado no identifica un commit válido."
    }

    $null = git -C $Path cat-file -e "$($State.expected_commit_tree)^{tree}" 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw "El expected_commit_tree guardado no identifica un árbol válido."
    }

    $Head = ((git -C $Path rev-parse HEAD) -join "").Trim()
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo determinar HEAD durante la recuperación."
    }

    if ($Head -eq $State.base_commit) {
        return $null
    }

    git -C $Path merge-base --is-ancestor $State.base_commit $Head
    if ($LASTEXITCODE -ne 0) {
        throw "HEAD no desciende de base_commit; se detiene la recuperación para evitar un commit duplicado."
    }

    $DirectChildren = @(
        git -C $Path rev-list --parents "$($State.base_commit)..$Head" |
            ForEach-Object {
                $Parts = $_ -split '\s+'

                if ($Parts.Count -ge 2 -and
                    $Parts[1..($Parts.Count - 1)] -contains $State.base_commit) {
                    $Parts[0]
                }
            }
    )

    if ($DirectChildren.Count -ne 1) {
        throw "El historial posterior a base_commit es ambiguo; no se puede demostrar de forma segura qué commit corresponde a la ejecución recuperada."
    }

    $Candidate = $DirectChildren[0]
    $CandidateTree = ((git -C $Path rev-parse "$Candidate^{tree}") -join "").Trim()

    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo leer el árbol del commit candidato de recuperación."
    }

    if ($CandidateTree -ne $State.expected_commit_tree) {
        throw "HEAD avanzó después de base_commit, pero el commit inmediato no coincide con el árbol esperado; se bloquea la recuperación."
    }

    return $Candidate
}
if ($Resume) {
    if (-not $RunState -or $RunState.phase -notin @("ready-to-commit", "running", "committed", "pushed", "pr-created", "ci-passed", "merged")) {
        throw "No existe una ejecución válida para reanudar."
    }

    $Task = $RunState.task
    # Recupera también la intención remota cuando el proceso se interrumpió
    # antes de actualizar la fase desde ready-to-commit a committed.
    $Push = $Push -or [bool]$RunState.push_requested
    $PR = $PR -or [bool]$RunState.pr_requested
    $CI = $CI -or [bool]$RunState.ci_requested
    $Merge = $Merge -or [bool]$RunState.merge_requested
    if ($RunState.phase -eq "merged" -and -not $UpdateDefault) {
        Write-Host ""
        Write-Host "El PR ya fue mergeado remotamente." -ForegroundColor Green
        Write-Host "Usa -Resume -UpdateDefault para actualizar la rama local." -ForegroundColor Yellow
        exit 5
    }
    if (
        $RunState.phase -in @("committed", "pushed", "pr-created", "ci-passed", "merged") `
        -and -not ($Push -or $PR -or $CI -or $Merge)
    ) {
        Write-Host ""
        Write-Host "La ejecución tiene un commit confirmado, pero no se solicitó ninguna operación posterior." -ForegroundColor Yellow
        Write-Host "Usa -Resume junto con -Push, -PR, -CI o -Merge para continuar." -ForegroundColor Yellow
        exit 5
    }
    if (-not $Task) {
        throw "La ejecución de recuperación no contiene la tarea original."
    }
    $RecoveredCommit = Find-CompletedRunCommit -Path $ProjectPath -State $RunState

    if ($RecoveredCommit -and $RunState.phase -in @("ready-to-commit", "running")) {
        Write-Host ""
        Write-Host "Se confirmó el commit recuperado: $RecoveredCommit" -ForegroundColor Green
        Write-Host "No se volverá a ejecutar el commit." -ForegroundColor Yellow
        $RunState.phase = "committed"
        $RunState.commit_hash = [string]$RecoveredCommit
        $RunState.branch = ((git -C $ProjectPath branch --show-current) -join "").Trim()
        Write-RunState -Path $ProjectPath -State $RunState

        if (-not ($Push -or $PR -or $CI -or $Merge)) {
            Remove-RunState -Path $ProjectPath
            exit 0
        }
    }

    $TasksBeforeContent = $RunState.tasks_before_content
    $TasksBeforeHash = $RunState.tasks_before_hash
    $TasksWasDirty = $RunState.tasks_was_dirty
    $ExpectedCommitTree = $RunState.expected_commit_tree
    $Commit = ($RunState.phase -notin @("committed", "pushed", "pr-created", "ci-passed", "merged"))

    Write-Host ""
    Write-Host "=== REANUDANDO TAREA ===" -ForegroundColor Cyan
    Write-Host $Task
    Write-Host ""
}
else {
    $Task = Get-PendingTask -Path $ProjectPath
    if ($Task -and -not ($Batch -or $Review)) {
    $TasksBeforeContent = [System.IO.File]::ReadAllText($TasksFile, [System.Text.Encoding]::UTF8)
    $TasksBeforeHash = (Get-FileHash $TasksFile -Algorithm SHA256).Hash

    git -C $ProjectPath diff --quiet HEAD -- TASKS.md
    $TasksWasDirty = ($LASTEXITCODE -ne 0)
    $InitialBeforePaths = @(Get-AiDevChangedPaths -Path $ProjectPath)

    $RunState = @{
        version = 2
        run_id = [System.Guid]::NewGuid().ToString("N")
        phase = "running"
        task_id = Get-AiDevTaskId -Task $Task
        task = $Task
        base_commit = ((git -C $ProjectPath rev-parse HEAD) -join "").Trim()
        tasks_before_content = $TasksBeforeContent
        tasks_before_hash = $TasksBeforeHash
        tasks_was_dirty = $TasksWasDirty
        before_status = @(git -C $ProjectPath status --porcelain)
        before_paths = $InitialBeforePaths
        before_fingerprints = @(Get-AiDevFingerprints -Path $ProjectPath -RelativePaths $InitialBeforePaths)
        started_at = (Get-Date).ToUniversalTime().ToString("o")
        push_requested = [bool]$Push
        pr_requested = [bool]$PR
        ci_requested = [bool]$CI
        merge_requested = [bool]$Merge
    }

    Write-RunState -Path $ProjectPath -State $RunState
    }
}

if ($Batch -or $Review) {
    $Header = if ($Batch) { "LOTE" } else { "REVIEW" }
    $Action = if ($Batch) { "ejecuta cada tarea hasta el merge" } else { "deja la siguiente tarea en PR con CI verde (sin merge)" }

    Write-Host ""
    Write-Host "=== $Header ===" -ForegroundColor Cyan
    Write-Host "Procesando secuencialmente todas las tareas pendientes de TASKS.md: $Action..." -ForegroundColor Yellow

    $ChildArgs = @("-ProjectPath", $ProjectPath, "-Agent", $Agent)
    if ($Model) {
        $ChildArgs += @("-Model", $Model)
    }
    $ChildArgs += @("-Branch", "-Commit", "-Push", "-PR", "-CI")
    $ChildArgs += @(
        "-AgentTimeoutMinutes", $AgentTimeoutMinutes,
        "-CiTimeoutMinutes", $CiTimeoutMinutes,
        "-CiPollSeconds", $CiPollSeconds,
        "-MaxRetries", $MaxRetries,
        "-RetryDelaySeconds", $RetryDelaySeconds
    )
    if ($Yes) {
        $ChildArgs += "-Yes"
    }
    if ($ValidationCommand.Count -gt 0) {
        $ChildArgs += "-ValidationCommand"
        $ChildArgs += @($ValidationCommand)
    }
    if ($Batch) {
        $ChildArgs += "-Merge"
        if ($Squash) {
            $ChildArgs += "-Squash"
        }
    }

    $PowerShellHost = (Get-Process -Id $PID).Path
    if ($Review) {
        $ReviewTask = Get-PendingTask -Path $ProjectPath
        if (-not $ReviewTask) {
            Write-Host "No quedan tareas pendientes." -ForegroundColor Green
            exit 0
        }
        & $PowerShellHost -NoProfile -File $PSCommandPath @ChildArgs
        exit $LASTEXITCODE
    }

    $LastHead = $null
    $Iterations = 0
    do {
        $Head = Get-PendingTask -Path $ProjectPath
        if (-not $Head) {
            Write-Host ""
            Write-Host "$Header completado: no quedan tareas pendientes." -ForegroundColor Green
            break
        }
        if ($Head -eq $LastHead) {
            Write-Host ""
            Write-Host "Sin progreso en la tarea actual. $Header cancelado (revisa la confirmación o el estado del PR)." -ForegroundColor Red
            exit 4
        }
        $LastHead = $Head
        $Iterations++
        Write-Host ""
        Write-Host "=== ${Header}: procesando tarea #$Iterations ===" -ForegroundColor Yellow
        & $PowerShellHost -NoProfile -File $PSCommandPath @ChildArgs
        if ($LASTEXITCODE -ne 0) {
            Write-Host ""
            Write-Host "El $Header se interrumpió (código $LASTEXITCODE)." -ForegroundColor Red
            exit $LASTEXITCODE
        }
    } while ($true)
    exit 0
}

if ($MergePending) {
    Write-Host ""
    Write-Host "=== MERGE PENDIENTE ===" -ForegroundColor Cyan

    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
        throw "-MergePending requiere GitHub CLI (gh)."
    }

    $PrListJson = gh pr list --state open --json number,headRefName,mergeStateStatus --jq '[.[] | select(.headRefName | startswith("ai-dev/"))]' 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo consultar la lista de PR pendientes: $($PrListJson.Trim())"
    }
    try {
        $PrList = @($PrListJson | ConvertFrom-Json)
    }
    catch {
        throw "GitHub devolvió una lista de PR no interpretable."
    }

    if ($null -eq $PrList -or $PrList.Count -eq 0) {
        Write-Host "No hay PRs pendientes de la cola (rama ai-dev/*)." -ForegroundColor Yellow
        exit 0
    }

    $Ready = @()
    $Blocked = @()
    foreach ($Pr in $PrList) {
        $Checks = Test-PrChecksGreen -PrNumber $Pr.number
        if ($Pr.mergeStateStatus -eq "CLEAN" -and $Checks.Green) {
            $Ready += $Pr
        }
        else {
            $Blocked += $Pr
        }
    }

    Write-Host ""
    Write-Host "PRs listos para merge (checks en verde):" -ForegroundColor Green
    foreach ($Pr in $Ready) { Write-Host "  #$($Pr.number) $($Pr.headRefName)" }
    if ($Blocked.Count -gt 0) {
        Write-Host "PRs no mergeables ahora:" -ForegroundColor Red
        foreach ($Pr in $Blocked) {
            $Checks = Test-PrChecksGreen -PrNumber $Pr.number
            Write-Host "  #$($Pr.number) $($Pr.headRefName) (merge $($Pr.mergeStateStatus); checks: $($Checks.Reason))"
        }
    }

    if ($Ready.Count -eq 0) {
        Write-Host "Ningún PR listo para merge." -ForegroundColor Red
        exit 2
    }

    if (-not (Confirm-AiDevAction "¿Mergear $($Ready.Count) PR(s) con checks en verde? (s/n)")) {
        Write-Host ""
        Write-Host "Merge pendiente cancelado." -ForegroundColor Yellow
        exit 0
    }

    foreach ($Pr in $Ready) {
        try {
            $Merged = Invoke-PrMerge -PrNumber $Pr.number

            if (-not $Merged) {
                exit 0
            }
        }
        catch {
            Write-Host ""
            Write-Host $_.Exception.Message -ForegroundColor Red
            exit 2
        }
    }

    $DefaultBranch = Get-DefaultBranch -Path $ProjectPath

    try {
        Update-DefaultBranch -Path $ProjectPath -Branch $DefaultBranch

        Write-Host ""
        Write-Host "Merge completado: $($Ready.Count) PR(s) fusionados y rama local $DefaultBranch actualizada." -ForegroundColor Green
    }
    catch {
        Write-Host ""
        Write-Host "Los PR(s) fueron mergeados correctamente en GitHub." -ForegroundColor Green
        Write-Host "No se pudo actualizar la rama local $DefaultBranch." -ForegroundColor Yellow
        Write-Host $_.Exception.Message -ForegroundColor Yellow
        Write-Host "Usa -UpdateDefault después de revisar el árbol local." -ForegroundColor Yellow
        exit 2
    }

    exit 0

    Write-Host ""
    Write-Host "Merge completado: $($Ready.Count) PR(s) fusionados." -ForegroundColor Green
    exit 0
}

if (-not $Task -and ($Commit -or $Branch)) {
    throw "-Commit y -Branch requieren una tarea pendiente en TASKS.md."
}

if (-not $Task -and -not $Push -and -not $PR -and -not $CI -and -not $Merge -and -not $UpdateDefault) {
    Write-Host ""
    Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
    Write-Host "No hay tareas pendientes." -ForegroundColor Green
    exit 0
}

if ($Branch -and -not $Task) {
    Write-Host ""
    Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
    Write-Host "La creación de rama (-Branch) requiere una tarea pendiente." -ForegroundColor Red
    exit 2
}

if ($Push) {
    $Remotes = @(git -C $ProjectPath remote)
    if ($Remotes -notcontains 'origin') {
        Write-Host ""
        Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
        Write-Host "Solicitado push (-Push) pero no hay remote 'origin' configurado." -ForegroundColor Red
        Write-Host "Crea el repositorio en GitHub y añádelo con:" -ForegroundColor Yellow
        Write-Host "  git remote add origin <url>"
        exit 2
    }
}

if ($PR -and -not $Push) {
    $CurrentBranch = ((git -C $ProjectPath branch --show-current) -join "").Trim()
    $RemoteBranch = git -C $ProjectPath ls-remote --heads origin $CurrentBranch

    if (-not $RemoteBranch) {
        Write-Host ""
        Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
        Write-Host "La rama $CurrentBranch no está publicada en origin. Usa -Push antes de crear el PR." -ForegroundColor Red
        exit 2
    }
}

if ($PR -or $CI -or $Merge) {
    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
        Write-Host ""
        Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
        Write-Host "El flujo de PR/CI/merge (-PR -CI -Merge) requiere GitHub CLI (gh)." -ForegroundColor Red
        exit 2
    }
}

if ($Task) {
if ($Branch) {
    $DefaultBranch = Get-DefaultBranch -Path $ProjectPath
    git -C $ProjectPath fetch origin $DefaultBranch
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo actualizar origin/$DefaultBranch antes de crear la rama de tarea."
    }

    $BranchWasAutomatic = -not $BranchName
    if ($BranchWasAutomatic) {
        $RawTitle = ($Task -split '\r?\n')[0].Trim()
        $Normalized = $RawTitle.Normalize([System.Text.NormalizationForm]::FormD)
        $SlugTitle = (($Normalized -replace '\p{M}', '') -replace '[^a-zA-Z0-9]+', '-').Trim('-').ToLower()
        if ($SlugTitle.Length -gt 48) {
            $SlugTitle = $SlugTitle.Substring(0, 48).Trim('-')
        }
        $BranchName = "ai-dev/" + $SlugTitle

        git -C $ProjectPath show-ref --verify --quiet "refs/heads/$BranchName"
        $LocalBranchExists = ($LASTEXITCODE -eq 0)
        $RemoteBranchExists = [bool](git -C $ProjectPath ls-remote --heads origin $BranchName)
        if ($LocalBranchExists -or $RemoteBranchExists) {
            $BranchName = "$BranchName-$($RunState.task_id.Substring(0, 8))"
        }
    }
    New-TaskBranch -Path $ProjectPath -Branch $BranchName -DefaultBranch $DefaultBranch
    Write-Host "Rama creada desde origin/$DefaultBranch`: $BranchName" -ForegroundColor Green
    $AfterBranch = ((git -C $ProjectPath branch --show-current) -join "").Trim()
    if ($AfterBranch -ne $BranchName) {
        Write-Host "No se pudo usar la rama $BranchName. Revisa cambios sin commitear que bloqueen el checkout." -ForegroundColor Red
        exit 2
    }
    Write-Host ""
}
Write-Host ""
Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
Write-Host "Proyecto: $ProjectPath"
Write-Host "Agente: $Agent"
Write-Host ""
Write-Host "Tarea:" -ForegroundColor Yellow
Write-Host $Task
Write-Host ""

$Instruction = @"
Trabaja únicamente en la siguiente tarea.

$Task

Reglas:
- Respeta AGENTS.md.
- No realices tareas adicionales.
- No modifiques archivos no relacionados.
- Implementa exactamente el objetivo indicado.
- Ejecuta únicamente las validaciones indicadas.
- Si la tarea queda terminada, marca SOLO esta tarea como [x] en TASKS.md.
- No actualices CHANGELOG.md.
- No hagas commit.
- No hagas push.

Al finalizar, informa brevemente:
1. archivos modificados;
2. validaciones ejecutadas;
3. resultado.
"@

if ($Resume) {
    $AgentExitCode = 0

    Write-Host ""
    Write-Host "=== RECUPERACIÓN ===" -ForegroundColor Cyan
    Write-Host "El agente ya terminó durante la ejecución anterior." -ForegroundColor Green
    Write-Host "No se volverá a ejecutar la tarea. Se continuará con el commit." -ForegroundColor Yellow
}
else {
    $LogDirectory = Get-AiDevLogDirectory -Path $ProjectPath
    $null = New-Item -ItemType Directory -Path $LogDirectory -Force
    $AgentLogPath = Join-Path $LogDirectory "$(Get-Date -Format 'yyyyMMdd-HHmmss')-$($RunState.task_id)-$Agent.log"
    $RunState.agent_log = $AgentLogPath
    Write-RunState -Path $ProjectPath -State $RunState
    Write-Host "Log del agente: $AgentLogPath" -ForegroundColor DarkGray
    $AgentExitCode = Invoke-Agent `
        -AgentName $Agent `
        -Path $ProjectPath `
        -Instruction $Instruction `
        -Model $Model `
        -ProjectConfig $ProjectConfig `
        -TimeoutMinutes $AgentTimeoutMinutes `
        -LogPath $AgentLogPath

    $AfterAgentStatus = @(git -C $ProjectPath status --porcelain)

    $RunState.phase = if ($AgentExitCode -eq 0) {
        "ready-to-commit"
    }
    else {
        "agent-failed"
    }

    $RunState.agent_exit_code = $AgentExitCode
    $RunState.after_status = $AfterAgentStatus
    $RunState.finished_at = (Get-Date).ToUniversalTime().ToString("o")

    Write-RunState -Path $ProjectPath -State $RunState
}

Write-Host ""
Write-Host "=== RESULTADO AGENTE (exit $AgentExitCode) ===" -ForegroundColor Cyan
if ($AgentExitCode -ne 0) {
    Write-Host "El agente terminó con error." -ForegroundColor Red
}

Write-Host ""
Write-Host "=== CAMBIOS DETECTADOS ===" -ForegroundColor Cyan
git -C $ProjectPath status --short

if (
    $AgentExitCode -eq 0 -and
    $ConfiguredValidations.Count -gt 0 -and
    $RunState.phase -in @("running", "ready-to-commit")
) {
    $ValidationLogDirectory = Get-AiDevLogDirectory -Path $ProjectPath
    $null = New-Item -ItemType Directory -Path $ValidationLogDirectory -Force
    $ValidationExit = Invoke-AiDevValidations `
        -Path $ProjectPath `
        -Commands $ConfiguredValidations `
        -TimeoutMinutes $AgentTimeoutMinutes `
        -LogDirectory $ValidationLogDirectory `
        -TaskId $RunState.task_id
    if ($ValidationExit -ne 0) {
        exit $ValidationExit
    }
}

if (
    -not ($Commit -or $Push) `
    -and -not ($Resume -and $RunState.phase -in @("committed", "pushed", "pr-created", "ci-passed","merged"))
) {
    exit $AgentExitCode
}

if ($AgentExitCode -ne 0) {
    Write-Host ""
    Write-Host "El agente terminó con error. No se prepara commit ni push." -ForegroundColor Red
    exit $AgentExitCode
}
}
else {
    Write-Host ""
    Write-Host "=== AI-DEV ===" -ForegroundColor Cyan
    Write-Host "No hay tareas pendientes." -ForegroundColor Green

    if ($Push -and -not ($PR -or $CI -or $Merge)) {
        Write-Host "Solo se ejecutará el push." -ForegroundColor Green
    }
    elseif ($PR -or $CI -or $Merge) {
        Write-Host "Se continuará con las operaciones solicitadas." -ForegroundColor Green
    }
}

if ($Commit) {
    $TasksAfterContent = [System.IO.File]::ReadAllText($TasksFile, [System.Text.Encoding]::UTF8)
    $TasksChangedByAgent = ($TasksAfterContent -ne $TasksBeforeContent)

    $TaskCompletionOnly = $false

    if ($TasksChangedByAgent) {
        $BeforeLines = @(
            $TasksBeforeContent.TrimEnd("`r", "`n") -split '\r?\n' |
            Where-Object { $_.Trim() -ne "" }
        )

        $AfterLines = @(
            $TasksAfterContent.TrimEnd("`r", "`n") -split '\r?\n' |
            Where-Object { $_.Trim() -ne "" }
        )

        $PendingIndex = -1

        for ($i = 0; $i -lt $BeforeLines.Count; $i++) {
            if ($BeforeLines[$i] -match '^-\s*\[\s*\]\s*') {
                $PendingIndex = $i
                break
            }
        }

        if ($PendingIndex -ge 0 -and $PendingIndex -lt $AfterLines.Count) {
            $ExpectedLines = @($BeforeLines)
            $ExpectedLines[$PendingIndex] =
                $ExpectedLines[$PendingIndex] -replace '^(-\s*)\[\s*\]', '$1[x]'

            $Differences = @(
                for ($i = 0; $i -lt $BeforeLines.Count; $i++) {
                    if ($i -ne $PendingIndex -and $BeforeLines[$i] -ne $AfterLines[$i]) {
                        $i
                    }
                }
            )

            $TaskCompletionOnly = (
                $BeforeLines.Count -eq $AfterLines.Count -and
                $Differences.Count -eq 0 -and
                $AfterLines[$PendingIndex] -eq $ExpectedLines[$PendingIndex]
            )
        }
    }

    if ($TasksChangedByAgent -and -not $TaskCompletionOnly) {
        $TasksProtectionReason = if ($TasksWasDirty) {
            "mientras ya tenía cambios preexistentes"
        }
        else {
            "fuera de la marca de finalización permitida"
        }
        throw "TASKS.md cambió durante la tarea $TasksProtectionReason. Commit detenido para proteger la cola de trabajo."
    }

    if ($RunState.before_fingerprints) {
        Assert-AiDevPreexistingChangesUnmodified `
            -Path $ProjectPath `
            -Fingerprints @($RunState.before_fingerprints)
    }

    $BeforeStatusPaths = if ($RunState.before_paths) {
        @($RunState.before_paths)
    }
    else {
        @(
            $RunState.before_status |
            ForEach-Object {
                if ($_.Length -ge 3) {
                    $_.Substring(3).Trim().Trim('"')
                }
            }
        )
    }

    $CurrentPaths = @(Get-AiDevChangedPaths -Path $ProjectPath)

    foreach ($ChangedPath in $CurrentPaths) {
        if ($ChangedPath -and $ChangedPath -notin $BeforeStatusPaths -and $ChangedPath -ne "TASKS.md") {
            git -C $ProjectPath add -A -- $ChangedPath
            if ($LASTEXITCODE -ne 0) {
                throw "No se pudo preparar el archivo de la tarea: $ChangedPath"
            }
        }
    }

    if ($TasksChangedByAgent -and $TaskCompletionOnly) {
        git -C $ProjectPath add -- TASKS.md
        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo preparar TASKS.md."
        }
    }
    $ExpectedCommitTree = ((git -C $ProjectPath write-tree) -join "").Trim()

    if ($LASTEXITCODE -ne 0 -or -not $ExpectedCommitTree) {
        throw "No se pudo determinar el árbol esperado para el commit."
    }

    $RunState.expected_commit_tree = $ExpectedCommitTree
    Write-RunState -Path $ProjectPath -State $RunState
    $Status = @(git -C $ProjectPath diff --cached --name-status)

    if ($Status.Count -gt 0) {
        Write-Host ""
        Write-Host "=== PREPARANDO COMMIT ===" -ForegroundColor Cyan
        Write-Host "Cambios a commitear:" -ForegroundColor Yellow
        Write-Host $Status
        Write-Host ""
        git -C $ProjectPath diff --cached --stat

        if (-not (Confirm-AiDevAction "¿Commitear estos cambios? (s/n)")) {
            git -C $ProjectPath reset
            Write-Host ""
            Write-Host "Commit cancelado. Cambios sin commitear." -ForegroundColor Yellow
            exit 3
        }

        if ($CommitMessage) {
            $Message = $CommitMessage
        }
        else {
            $Title = ($Task -split '\r?\n')[0].Trim()
            $Message = "feat: $Title"
        }

        $GitExe = (Get-Command git.exe -ErrorAction Stop).Source
        $CommitMessageFile = Join-Path $ProjectPath ".git\ai-dev-commit-message.txt"

        [System.IO.File]::WriteAllText(
            $CommitMessageFile,
            $Message,
            [System.Text.UTF8Encoding]::new($false)
        )

        & $GitExe "-C" $ProjectPath "commit" "--file=$CommitMessageFile"
        $CommitExitCode = $LASTEXITCODE

        Remove-Item -LiteralPath $CommitMessageFile -Force -ErrorAction SilentlyContinue

        if ($CommitExitCode -ne 0) {
            throw "El commit falló. El estado de ejecución se conserva para poder reanudar."
        }

        $RunState.phase = "committed"
        $RunState.commit_hash = ((git -C $ProjectPath rev-parse HEAD) -join "").Trim()
        $RunState.branch = ((git -C $ProjectPath branch --show-current) -join "").Trim()
        Write-RunState -Path $ProjectPath -State $RunState

        Write-Host ""
        Write-Host "=== COMMIT REALIZADO ===" -ForegroundColor Cyan
    }
    else {
        Write-Host ""
        Write-Host "=== COMMIT ===" -ForegroundColor Cyan
        Write-Host "No hay cambios que commitear." -ForegroundColor Green
    }
}

if ($Push -and -not ($Resume -and $RunState -and $RunState.phase -in @("pushed", "pr-created", "ci-passed","merged"))) {
    Write-Host ""
    Write-Host "=== PUSH ===" -ForegroundColor Cyan
    $CurrentBranch = git -C $ProjectPath branch --show-current
    $Url = git -C $ProjectPath remote get-url origin
    Write-Host "Remote: origin ($Url)"
    Write-Host "Rama actual: $CurrentBranch"

    if (-not (Confirm-AiDevAction "¿Hacer push de $CurrentBranch a origin? (s/n)")) {
        Write-Host ""
        Write-Host "Push cancelado." -ForegroundColor Yellow
        exit 0
    }

    $PushExitCode = Invoke-AiDevGitPush -Path $ProjectPath -Remote "origin" -Branch $CurrentBranch
    if ($PushExitCode -ne 0) {
        Write-Host ""
        Write-Host "El push falló." -ForegroundColor Red
        exit $PushExitCode
    }

    Write-Host ""
    Write-Host "Push completado." -ForegroundColor Green

    if ($RunState) {
        $RunState.phase = "pushed"
        Write-RunState -Path $ProjectPath -State $RunState
    }
}

$PrNumber = $null

if ($PR -or $CI -or $Merge) {
    Write-Host ""
    Write-Host "=== PR ===" -ForegroundColor Cyan

    $HeadBranch = ((git -C $ProjectPath branch --show-current) -join "").Trim()
    $DefaultBranch = ((gh repo view --json defaultBranchRef --jq .defaultBranchRef.name) -join "").Trim()
    $DefaultBranchExitCode = $LASTEXITCODE

    if (-not $HeadBranch) {
        throw "No se puede operar con PR desde un HEAD separado; cambia a una rama local."
    }
    if ($DefaultBranchExitCode -ne 0 -or -not $DefaultBranch) {
        throw "No se pudo determinar la rama por defecto del repositorio con GitHub CLI."
    }

    if ($HeadBranch -eq $DefaultBranch) {
        Write-Host "La rama actual ($HeadBranch) es la rama por defecto. Usa -Branch para crear una rama de trabajo." -ForegroundColor Red
        exit 2
    }

    $ExistingPrJson = gh pr list `
        --head $HeadBranch `
        --state all `
        --json number,state,url,headRefName `
        --jq '.'

    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo consultar el historial de PR de la rama $HeadBranch."
    }

    $ExistingPrs = @()

    if ($ExistingPrJson) {
        try {
            $ExistingPrs = @($ExistingPrJson | ConvertFrom-Json)
        }
        catch {
            throw "La respuesta de GitHub sobre los PR existentes no se pudo interpretar."
        }
    }

    $OpenPr = $ExistingPrs |
        Where-Object { $_.state -eq "OPEN" } |
        Select-Object -First 1

    $HistoricalPr = $ExistingPrs |
        Where-Object { $_.state -ne "OPEN" } |
        Select-Object -First 1

    if ($OpenPr) {
        $PrNumber = [string]$OpenPr.number
        Write-Host "PR abierto existente: $($OpenPr.url)" -ForegroundColor Yellow
    }
    elseif ($HistoricalPr) {
        $HistoricalState = ([string]$HistoricalPr.state).ToUpperInvariant()

        if ($HistoricalState -eq "MERGED") {
            throw "La rama $HeadBranch ya tiene un PR mergeado (#$($HistoricalPr.number)). No se creará otro PR; usa -UpdateDefault para sincronizar la rama local."
        }

        throw "La rama $HeadBranch ya tiene un PR cerrado (#$($HistoricalPr.number)). Revisa ese PR antes de crear otro."
    }
    elseif ($PR) {
        $PrBodyFile = $null
        if ($Task) {
            $PrTitle = ($Task -split '\r?\n')[0].Trim()
            $PrBody = $Task
            $PrBodyFile = Join-Path $ProjectPath ".git\ai-dev-pr-body.txt"

            [System.IO.File]::WriteAllText(
                $PrBodyFile,
                $PrBody,
                [System.Text.UTF8Encoding]::new($false)
            )

            $PrArgs = @(
                "pr", "create",
                "--base", $DefaultBranch,
                "--head", $HeadBranch,
                "--title", $PrTitle,
                "--body-file", $PrBodyFile
            )
        }
        else {
            $PrArgs = @(
                "pr", "create",
                "--base", $DefaultBranch,
                "--head", $HeadBranch,
                "--fill"
            )
        }

        # Invocar siempre mediante un array conserva cada valor como un solo
        # argumento, incluso cuando el título o las rutas contienen espacios.
        $PrCreated = gh @PrArgs
        $PrCreateExitCode = $LASTEXITCODE

        if ($PrBodyFile -and (Test-Path $PrBodyFile)) {
            Remove-Item -LiteralPath $PrBodyFile -Force
        }

        if ($PrCreateExitCode -ne 0) {
            Write-Host ""
            Write-Host "No se pudo crear el PR." -ForegroundColor Red
            exit $PrCreateExitCode
        }

        $PrNumber = ((gh pr view $HeadBranch --json number --jq .number) -join "").Trim()

        if ($LASTEXITCODE -ne 0 -or -not $PrNumber) {
            throw "El PR se creó, pero no se pudo determinar su número."
        }

        Write-Host ""
        Write-Host "PR creado: $PrCreated" -ForegroundColor Green
    }
    else {
        throw "No hay un PR abierto para la rama $HeadBranch y no se solicitó crear uno con -PR."
    }

    if ($RunState -and $PrNumber) {
        $RunState.phase = "pr-created"
        $RunState.pr_number = [string]$PrNumber
        Write-RunState -Path $ProjectPath -State $RunState
    }
}

if (
    $CI `
    -and $PrNumber `
    -and -not (
        $Resume `
        -and $RunState `
        -and $RunState.phase -in @("ci-passed", "merged")
    )
) {
    Write-Host ""
    Write-Host "=== CI ===" -ForegroundColor Cyan
    Write-Host "Esperando checks del PR #$PrNumber..." -ForegroundColor Yellow
    $ChecksReady = $false

    $CiDeadline = (Get-Date).AddMinutes($CiTimeoutMinutes)
    do {
        $StatusCheckRollup = (gh pr view $PrNumber --json statusCheckRollup --jq '.statusCheckRollup | length' 2>$null | Out-String).Trim()
        $CheckExitCode = $LASTEXITCODE

        if ($CheckExitCode -eq 0 -and $StatusCheckRollup -match '^\d+$' -and [int]$StatusCheckRollup -gt 0) {
            $ChecksReady = $true
            break
        }

        Start-Sleep -Seconds $CiPollSeconds
    } while ((Get-Date) -lt $CiDeadline)

    if (-not $ChecksReady) {
        Write-Host "No se registraron checks en el PR #$PrNumber durante $CiTimeoutMinutes minuto(s). No se continúa al merge." -ForegroundColor Red
        exit 1
    }

    $ChecksGreen = $false
    $PendingStates = @("PENDING", "QUEUED", "IN_PROGRESS", "WAITING", "REQUESTED")
    do {
        $RawChecks = gh pr checks $PrNumber --json name,state 2>&1 | Out-String
        $ChecksExitCode = $LASTEXITCODE
        if ($ChecksExitCode -notin @(0, 8)) {
            Write-Host "No se pudo consultar CI del PR #$PrNumber." -ForegroundColor Red
            exit 2
        }
        try {
            $ParsedChecks = @($RawChecks | ConvertFrom-Json)
        }
        catch {
            Write-Host "GitHub devolvió un estado de CI no interpretable." -ForegroundColor Red
            exit 2
        }

        $FailedCheck = $ParsedChecks |
            Where-Object {
                $State = ([string]$_.state).ToUpperInvariant()
                $State -ne "SUCCESS" -and $State -notin $PendingStates
            } |
            Select-Object -First 1
        if ($FailedCheck) {
            Write-Host "Check fallido: $($FailedCheck.name) ($($FailedCheck.state))." -ForegroundColor Red
            exit 2
        }

        $ChecksGreen = (
            $ParsedChecks.Count -gt 0 -and
            @($ParsedChecks | Where-Object { ([string]$_.state).ToUpperInvariant() -ne "SUCCESS" }).Count -eq 0
        )
        if (-not $ChecksGreen) {
            Write-Host "CI pendiente; nueva consulta en $CiPollSeconds segundo(s)..." -ForegroundColor DarkGray
            Start-Sleep -Seconds $CiPollSeconds
        }
    } while (-not $ChecksGreen -and (Get-Date) -lt $CiDeadline)

    if (-not $ChecksGreen) {
        Write-Host "CI no terminó dentro de $CiTimeoutMinutes minuto(s)." -ForegroundColor Red
        exit 1
    }

    Write-Host ""
    Write-Host "Checks completados correctamente." -ForegroundColor Green
    if ($RunState -and $PrNumber) {
        $RunState.phase = "ci-passed"
        $RunState.pr_number = [string]$PrNumber
        Write-RunState -Path $ProjectPath -State $RunState
}
}

if ($Merge -and $PrNumber) {
    Write-Host ""
    Write-Host "=== MERGE ===" -ForegroundColor Cyan

    try {
        $Merged = Invoke-PrMerge -PrNumber $PrNumber -Squash:$Squash

        if (-not $Merged) {
            exit 0
        }
    }
    catch {
        Write-Host $_.Exception.Message -ForegroundColor Red
        exit 2
    }
    if ($RunState) {
        $RunState.phase = "merged"
        $RunState.pr_number = [string]$PrNumber
        Write-RunState -Path $ProjectPath -State $RunState
    }
    $DefaultBranch = Get-DefaultBranch -Path $ProjectPath

    try {
        Update-DefaultBranch -Path $ProjectPath -Branch $DefaultBranch

        Write-Host ""
        Write-Host "PR #$PrNumber mergeado y rama local $DefaultBranch actualizada." -ForegroundColor Green
    }
    catch {
        Write-Host ""
        Write-Host "PR #$PrNumber mergeado correctamente en GitHub." -ForegroundColor Green
        Write-Host "No se pudo actualizar la rama local ${DefaultBranch}: $($_.Exception.Message)" -ForegroundColor Yellow
        Write-Host "No se modificaron ni descartaron los cambios locales." -ForegroundColor Yellow
    }
}
Remove-RunState -Path $ProjectPath
exit 0
}
finally {
    Exit-AiDevLock -LockPath $AiDevLockPath
}
