param(
    [string]$ProjectPath = (Get-Location).Path,
    [ValidateSet("codex", "opencode")]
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
    [switch]$Resume
)

$ErrorActionPreference = "Stop"

function Get-RunStatePath {
    param([string]$Path)

    $GitPath = (git -C $Path rev-parse --git-dir).Trim()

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
        phase                = $State.phase
        task                 = [string]$State.task
        base_commit          = [string]$State.base_commit
        expected_commit_tree  = [string]$State.expected_commit_tree
        tasks_before_content = [string]$State.tasks_before_content
        tasks_before_hash    = [string]$State.tasks_before_hash
        tasks_was_dirty      = [bool]$State.tasks_was_dirty
        before_status        = @($State.before_status | ForEach-Object { [string]$_ })
        started_at           = [string]$State.started_at
        commit_hash           = [string]$State.commit_hash
        branch               = [string]$State.branch
        push_requested       = [bool]$State.push_requested
        pr_requested         = [bool]$State.pr_requested
        ci_requested         = [bool]$State.ci_requested
        merge_requested      = [bool]$State.merge_requested
        pr_number            = [string]$State.pr_number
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

    Set-Content -LiteralPath $StatePath -Value $Json -Encoding UTF8
}

function Remove-RunState {
    param([string]$Path)

    $StatePath = Get-RunStatePath -Path $Path

    if (Test-Path $StatePath) {
        Remove-Item $StatePath -Force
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

        if ($CurrentText -ne $ExpectedText) {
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

    # TASKS.md es la cola de trabajo: se permite modificada sin commit.
    $Dirty = @(git -C $Path status --porcelain) |
        Where-Object {
            $_ -notmatch 'TASKS\.md' -and
            $_ -notmatch '^\s*[MADRCU?]{1,2}\s+ai-dev\.ps1$'
        }

    if ($Dirty.Count -gt 0 -and -not $RecoveryAllowed) {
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

    $TaskFile = Get-Content (Join-Path $Path "TASKS.md") -Raw

    $PendingTask = [regex]::Match(
        $TaskFile,
        '(?ms)^-\s*\[\s*\]\s*(.+?)(?=\r?\n-\s*\[|\z)'
    )

    if (-not $PendingTask.Success) {
        return $null
    }

    return $PendingTask.Groups[1].Value.Trim()
}

function Get-DefaultBranch {
    param([string]$Path)

    $RemoteHead = ((git -C $Path symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>$null) -join "").Trim()
    if ($RemoteHead -match '^origin/(.+)$') {
        return $Matches[1]
    }

    $GhBranch = ((gh repo view --json defaultBranchRef --jq .defaultBranchRef.name 2>$null) -join "").Trim()
    if ($GhBranch) {
        return $GhBranch
    }

    foreach ($Candidate in @('main', 'master')) {
        $Exists = git -C $Path show-ref --verify --quiet "refs/remotes/origin/$Candidate"
        if ($LASTEXITCODE -eq 0) {
            return $Candidate
        }
    }

    throw "No se pudo determinar la rama por defecto. Configura origin/HEAD o verifica el repositorio remoto."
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

    $CurrentBranch = (git -C $Path branch --show-current).Trim()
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

    if ($BranchExists) {
        $CurrentBranch = (git -C $Path branch --show-current).Trim()

        if ($CurrentBranch -eq $Branch) {
            Write-Host "La rama $Branch ya es la rama actual. Se reutiliza para esta tarea." -ForegroundColor Yellow
        }
        else {
            throw "La rama $Branch ya existe. No se reutiliza automáticamente: no se puede demostrar que pertenezca exclusivamente a la tarea actual. Usa otro -BranchName o inspecciónala manualmente."
        }
    }
    else {
        git -C $Path checkout -b $Branch "origin/$DefaultBranch"

        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo crear $Branch desde origin/$DefaultBranch."
        }
    }
}

function Invoke-Codex {
    param(
        [string]$Path,
        [string]$Instruction,
        [hashtable]$AgentConfig,
        [string]$Model,
        [ValidateSet("read-only", "workspace-write", "danger-full-access")]
        [string]$Sandbox = "workspace-write"
    )

    $Exe = Get-ChildItem (Join-Path $AgentConfig.Root "*\codex.exe") -File -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1 -ExpandProperty FullName

    if (-not $Exe) {
        throw "No se encontró Codex CLI en: $($AgentConfig.Root)"
    }

    $CliArgs = @("exec", "--sandbox", $Sandbox, "--cd", $Path)
    if ($Model) {
        $CliArgs += @("--model", $Model)
    }
    $CliArgs += "-"

    $Instruction | & $Exe @CliArgs | Out-Host
    return $LASTEXITCODE
}

function Invoke-OpenCode {
    param(
        [string]$Path,
        [string]$Instruction,
        [hashtable]$AgentConfig,
        [string]$Model
    )

    $Cmd = $AgentConfig.Command

    if (-not (Get-Command $Cmd -ErrorAction SilentlyContinue)) {
        throw "No se encontró OpenCode CLI en el PATH: $Cmd"
    }

    $ResolvedModel = if ($Model) { $Model } else { $AgentConfig.Model }

    & $Cmd run $Instruction --dir $Path --model $ResolvedModel | Out-Host

    return $LASTEXITCODE
}

function Invoke-Agent {
    param(
        [string]$AgentName,
        [string]$Path,
        [string]$Instruction,
        [string]$Model
    )

    switch ($AgentName) {
        "codex" {
            return Invoke-Codex -Path $Path -Instruction $Instruction -AgentConfig $Config.codex -Model $Model
        }
        "opencode" {
            return Invoke-OpenCode -Path $Path -Instruction $Instruction -AgentConfig $Config.opencode -Model $Model
        }
    }
}

function Test-PrChecksGreen {
    param([string]$PrNumber)

    $RawChecks = gh pr checks $PrNumber --json name,state 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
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

    $State = (gh pr view $PrNumber --json mergeStateStatus --jq .mergeStateStatus).Trim()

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

    $Confirm = Read-Host "¿Merge del PR #$PrNumber ($Mode)? (s/n)"

    if ($Confirm -notmatch '^[sS]') {
        Write-Host ""
        Write-Host "Merge cancelado." -ForegroundColor Yellow
        return $false
    }

    gh pr merge $PrNumber $Mode --delete-branch
    $MergeExitCode = $LASTEXITCODE

    $PostMergeState = (gh pr view $PrNumber --json state --jq .state).Trim()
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

    $PlanExitCode = Invoke-Codex `
        -Path $ProjectPath `
        -Instruction $PlanInstruction `
        -AgentConfig $Config.codex `
        -Model $Model `
        -Sandbox "read-only"

    exit $PlanExitCode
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

    $Head = (git -C $Path rev-parse HEAD).Trim()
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
    $CandidateTree = (git -C $Path rev-parse "$Candidate^{tree}").Trim()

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
    if ($RunState.phase -eq "merged" -and -not $UpdateDefault) {
        Write-Host ""
        Write-Host "El PR ya fue mergeado remotamente." -ForegroundColor Green
        Write-Host "Usa -Resume -UpdateDefault para actualizar la rama local." -ForegroundColor Yellow
        exit 5
    }
    if ($RunState.phase -in @("committed", "pushed", "pr-created", "ci-passed", "merged")) {
        $Push = $Push -or [bool]$RunState.push_requested
        $PR = $PR -or [bool]$RunState.pr_requested
        $CI = $CI -or [bool]$RunState.ci_requested
        $Merge = $Merge -or [bool]$RunState.merge_requested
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
        Remove-RunState -Path $ProjectPath
        exit 0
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
    if ($Task) {
    $TasksBeforeContent = [System.IO.File]::ReadAllText($TasksFile, [System.Text.Encoding]::UTF8)
    $TasksBeforeHash = (Get-FileHash $TasksFile -Algorithm SHA256).Hash

    git -C $ProjectPath diff --quiet HEAD -- TASKS.md
    $TasksWasDirty = ($LASTEXITCODE -ne 0)

    $RunState = @{
        version = 1
        phase = "running"
        task = $Task
        base_commit = (git -C $ProjectPath rev-parse HEAD).Trim()
        tasks_before_content = $TasksBeforeContent
        tasks_before_hash = $TasksBeforeHash
        tasks_was_dirty = $TasksWasDirty
        before_status = @(git -C $ProjectPath status --porcelain)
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
    $Action = if ($Batch) { "ejecuta cada tarea hasta el merge" } else { "deja cada tarea en PR con CI verde (sin merge)" }

    Write-Host ""
    Write-Host "=== $Header ===" -ForegroundColor Cyan
    Write-Host "Procesando secuencialmente todas las tareas pendientes de TASKS.md: $Action..." -ForegroundColor Yellow

    $ChildArgs = @("-ProjectPath", $ProjectPath, "-Agent", $Agent)
    if ($Model) {
        $ChildArgs += @("-Model", $Model)
    }
    $ChildArgs += @("-Branch", "-Commit", "-Push", "-PR", "-CI")
    if ($Batch) {
        $ChildArgs += "-Merge"
        if ($Squash) {
            $ChildArgs += "-Squash"
        }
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
        pwsh -NoProfile -File $PSCommandPath @ChildArgs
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

    $PrList = (gh pr list --state open --json number,headRefName,mergeStateStatus --jq '[.[] | select(.headRefName | startswith("ai-dev/"))]' | ConvertFrom-Json)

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

    $Confirm = Read-Host "¿Mergear $($Ready.Count) PR(s) con checks en verde? (s/n)"

    if ($Confirm -notmatch '^[sS]') {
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
    $CurrentBranch = (git -C $ProjectPath branch --show-current).Trim()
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

    if (-not $BranchName) {
        $RawTitle = ($Task -split '\r?\n')[0].Trim()
        $Normalized = $RawTitle.Normalize([System.Text.NormalizationForm]::FormD)
        $SlugTitle = (($Normalized -replace '\p{M}', '') -replace '[^a-zA-Z0-9]+', '-').Trim('-').ToLower()
        $BranchName = "ai-dev/" + $SlugTitle
    }
    New-TaskBranch -Path $ProjectPath -Branch $BranchName -DefaultBranch $DefaultBranch
    Write-Host "Rama creada desde origin/$DefaultBranch`: $BranchName" -ForegroundColor Green
    $AfterBranch = (git -C $ProjectPath branch --show-current).Trim()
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
    $AgentExitCode = Invoke-Agent -AgentName $Agent -Path $ProjectPath -Instruction $Instruction -Model $Model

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

    if ($TasksWasDirty -and $TasksChangedByAgent -and -not $TaskCompletionOnly) {
        throw "TASKS.md cambió durante la tarea de forma inesperada mientras ya tenía cambios preexistentes. Commit detenido para protegerlos."
    }

    $BeforeStatusPaths = @(
        $RunState.before_status |
        ForEach-Object {
            if ($_.Length -ge 3) {
                $_.Substring(3).Trim()
            }
        }
    )

    $CurrentStatus = @(git -C $ProjectPath status --porcelain)

    foreach ($StatusLine in $CurrentStatus) {
        if ($StatusLine.Length -lt 3) {
            continue
        }

        $Path = $StatusLine.Substring(3).Trim()
        if ($Path -and $Path -notin $BeforeStatusPaths -and $Path -ne "TASKS.md") {
            git -C $ProjectPath add -- $Path
        }
    }

    if ($TasksChangedByAgent -and $TaskCompletionOnly) {
        git -C $ProjectPath add -- TASKS.md
    }
    $ExpectedCommitTree = (git -C $ProjectPath write-tree).Trim()

    if ($LASTEXITCODE -ne 0 -or -not $ExpectedCommitTree) {
        throw "No se pudo determinar el árbol esperado para el commit."
    }

    $RunState.expected_commit_tree = $ExpectedCommitTree
    Write-RunState -Path $ProjectPath -State $RunState
    $Status = git -C $ProjectPath status --porcelain

    if ($Status) {
        Write-Host ""
        Write-Host "=== PREPARANDO COMMIT ===" -ForegroundColor Cyan
        Write-Host "Cambios a commitear:" -ForegroundColor Yellow
        Write-Host $Status
        Write-Host ""
        git -C $ProjectPath diff --cached --stat

        $Confirm = Read-Host "¿Commitear estos cambios? (s/n)"

        if ($Confirm -notmatch '^[sS]') {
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
        $RunState.commit_hash = (git -C $ProjectPath rev-parse HEAD).Trim()
        $RunState.branch = (git -C $ProjectPath branch --show-current).Trim()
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

    $Confirm = Read-Host "¿Hacer push de $CurrentBranch a origin? (s/n)"

    if ($Confirm -notmatch '^[sS]') {
        Write-Host ""
        Write-Host "Push cancelado." -ForegroundColor Yellow
        exit 0
    }

    git -C $ProjectPath push -u origin $CurrentBranch
    if ($LASTEXITCODE -ne 0) {
        Write-Host ""
        Write-Host "El push falló." -ForegroundColor Red
        exit $LASTEXITCODE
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

    $HeadBranch = (git -C $ProjectPath branch --show-current).Trim()
    $DefaultBranch = (gh repo view --json defaultBranchRef --jq .defaultBranchRef.name).Trim()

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

        if ($Task) {
            $PrCreated = gh pr create `
                "--base=$DefaultBranch" `
                "--head=$HeadBranch" `
                "--fill" `
                "--body-file=$PrBodyFile"
        }
        else {
            $PrCreated = gh @PrArgs
        }
        $PrCreateExitCode = $LASTEXITCODE

        if ($PrBodyFile -and (Test-Path $PrBodyFile)) {
            Remove-Item -LiteralPath $PrBodyFile -Force
        }

        if ($PrCreateExitCode -ne 0) {
            Write-Host ""
            Write-Host "No se pudo crear el PR." -ForegroundColor Red
            exit $LASTEXITCODE
        }

        $PrNumber = (gh pr view $HeadBranch --json number --jq .number).Trim()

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

    for ($i = 0; $i -lt 12; $i++) {
        $StatusCheckRollup = (gh pr view $PrNumber --json statusCheckRollup --jq '.statusCheckRollup | length' 2>$null | Out-String).Trim()
        $CheckExitCode = $LASTEXITCODE

        if ($CheckExitCode -eq 0 -and $StatusCheckRollup -match '^\d+$' -and [int]$StatusCheckRollup -gt 0) {
            $ChecksReady = $true
            break
        }

        Start-Sleep -Seconds 5
    }

    if (-not $ChecksReady) {
        Write-Host "No se registraron checks en el PR #$PrNumber en tiempo. No se continúa al merge." -ForegroundColor Red
        exit 1
    }

    gh pr checks $PrNumber --watch 2>&1 | Out-Host
    $CheckExit = $LASTEXITCODE

    if ($CheckExit -ne 0) {
        Write-Host ""
        Write-Host "Checks fallidos. No se continúa al merge." -ForegroundColor Red
        exit $CheckExit
    }

    $Checks = Test-PrChecksGreen -PrNumber $PrNumber
    if (-not $Checks.Green) {
        Write-Host $Checks.Reason -ForegroundColor Red
        exit 2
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
