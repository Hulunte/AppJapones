param(
    [string]$ControllerPath = (Join-Path $PSScriptRoot "ai-dev.ps1"),
    [string]$InitialProjectPath = "",
    [string]$PreviewPath = "",
    [ValidateSet("Execution", "Tasks")]
    [string]$PreviewTab = "Execution",
    [switch]$ValidateOnly
)

$ErrorActionPreference = "Stop"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = $Utf8NoBom

if ($env:OS -ne "Windows_NT") {
    throw "AI-DEV Dashboard requiere Windows."
}
if (-not (Test-Path -LiteralPath $ControllerPath -PathType Leaf)) {
    throw "No se encontró el controlador AI-DEV: $ControllerPath"
}
$TasksModulePath = Join-Path $PSScriptRoot "ai-dev-tasks.ps1"
if (-not (Test-Path -LiteralPath $TasksModulePath -PathType Leaf)) {
    throw "No se encontró el módulo de tareas: $TasksModulePath"
}
. $TasksModulePath

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

if ($ValidateOnly) {
    Write-Output "AI_DEV_UI_VALIDATION_OK"
    exit 0
}

[System.Windows.Forms.Application]::EnableVisualStyles()

$SettingsDirectory = Join-Path $env:LOCALAPPDATA "AI-DEV"
$SettingsPath = Join-Path $SettingsDirectory "ui-settings.json"
$script:ModelsByAgent = @{}
$script:RecentProjects = @()
$script:ActiveProcess = $null
$script:StdOutTask = $null
$script:StdErrTask = $null
$script:StdOutEnded = $false
$script:StdErrEnded = $false
$script:LastExitCode = $null

function ConvertTo-UiProcessArgument {
    param([AllowEmptyString()][string]$Argument)

    if ($Argument.Length -gt 0 -and $Argument -notmatch '[\s"]') {
        return $Argument
    }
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

function Read-JsonFile {
    param([string]$Path)

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        return $null
    }
    try {
        return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    }
    catch {
        throw "El archivo JSON no es válido: $Path`r`n$($_.Exception.Message)"
    }
}

function Add-ModelOption {
    param([string]$Agent, [string]$Model)

    if ([string]::IsNullOrWhiteSpace($Agent) -or [string]::IsNullOrWhiteSpace($Model)) {
        return
    }
    if (-not $script:ModelsByAgent.ContainsKey($Agent)) {
        $script:ModelsByAgent[$Agent] = @()
    }
    if ($script:ModelsByAgent[$Agent] -notcontains $Model.Trim()) {
        $script:ModelsByAgent[$Agent] = @($script:ModelsByAgent[$Agent]) + $Model.Trim()
    }
}

function Import-UiSettings {
    $Settings = Read-JsonFile -Path $SettingsPath
    if (-not $Settings) {
        return
    }
    $script:RecentProjects = @($Settings.recentProjects | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Container) })
    if ($Settings.models) {
        foreach ($Property in $Settings.models.PSObject.Properties) {
            foreach ($Model in @($Property.Value)) {
                Add-ModelOption -Agent $Property.Name -Model ([string]$Model)
            }
        }
    }
}

function Save-UiSettings {
    $null = New-Item -ItemType Directory -Path $SettingsDirectory -Force
    $Models = [ordered]@{}
    foreach ($AgentName in @($script:ModelsByAgent.Keys | Sort-Object)) {
        $Models[$AgentName] = @($script:ModelsByAgent[$AgentName] | Sort-Object -Unique)
    }
    $Payload = [ordered]@{
        version = 1
        lastProject = [string]$ProjectCombo.Text
        recentProjects = @($script:RecentProjects | Select-Object -First 15)
        selectedAgent = [string]$AgentCombo.Text
        selectedModel = [string]$ModelCombo.Text
        selectedProfile = [string]$ProfileCombo.Text
        models = $Models
    } | ConvertTo-Json -Depth 6
    for ($Attempt = 1; $Attempt -le 4; $Attempt++) {
        try {
            [System.IO.File]::WriteAllText($SettingsPath, $Payload, $Utf8NoBom)
            return
        }
        catch [System.IO.IOException] {
            if ($Attempt -eq 4) { return }
            Start-Sleep -Milliseconds (50 * $Attempt)
        }
    }
}

function Add-RecentProject {
    param([string]$Path)

    if ([string]::IsNullOrWhiteSpace($Path)) { return }
    $Resolved = try { (Resolve-Path -LiteralPath $Path).Path } catch { $Path }
    $script:RecentProjects = @($Resolved) + @($script:RecentProjects | Where-Object { $_ -ne $Resolved })
    $ProjectCombo.Items.Clear()
    foreach ($Recent in @($script:RecentProjects | Select-Object -First 15)) {
        $null = $ProjectCombo.Items.Add($Recent)
    }
}

function Get-ProjectConfig {
    param([string]$ProjectPath)
    return Read-JsonFile -Path (Join-Path $ProjectPath ".ai-dev.json")
}

function Get-PendingTaskPreview {
    param([string]$ProjectPath)

    $TasksPath = Join-Path $ProjectPath "TASKS.md"
    if (-not (Test-Path -LiteralPath $TasksPath -PathType Leaf)) {
        return [PSCustomObject]@{ Count = 0; Total = 0; Completed = 0; Text = "No existe TASKS.md." }
    }
    $Content = [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
    $Tasks = @(Get-AiDevTasks -TasksPath $TasksPath)
    $Pending = @($Tasks | Where-Object { -not $_.Completed })
    $First = [regex]::Match($Content, '(?ms)^-\s*\[\s*\]\s*(.+?)(?=\r?\n(?:-\s*\[[ xX]\]|#{1,6}\s)|\z)')
    $Text = if ($First.Success) { $First.Groups[1].Value.Trim() } else { "No hay tareas pendientes." }
    return [PSCustomObject]@{
        Count = $Pending.Count
        Total = $Tasks.Count
        Completed = @($Tasks | Where-Object Completed).Count
        Text = $Text
    }
}

function Refresh-TaskList {
    param([string]$ProjectPath)

    $TaskList.BeginUpdate()
    try {
        $TaskList.Items.Clear()
        $TasksPath = Join-Path $ProjectPath "TASKS.md"
        $Tasks = @(Get-AiDevTasks -TasksPath $TasksPath)
        foreach ($Task in $Tasks) {
            $Item = New-Object System.Windows.Forms.ListViewItem($Task.State)
            $null = $Item.SubItems.Add($Task.Title)
            $Item.Tag = $Task.Index
            if ($Task.Completed) {
                $Item.ForeColor = [System.Drawing.Color]::FromArgb(63, 126, 82)
            }
            $null = $TaskList.Items.Add($Item)
        }
    }
    finally {
        $TaskList.EndUpdate()
    }
}

function Add-TaskFromEditor {
    $ProjectPath = [string]$ProjectCombo.Text
    if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
        [System.Windows.Forms.MessageBox]::Show("Selecciona primero una carpeta de proyecto válida.", "AI-DEV") | Out-Null
        return
    }
    try {
        Add-AiDevTask `
            -TasksPath (Join-Path $ProjectPath "TASKS.md") `
            -Title $TaskTitleText.Text `
            -Objective $TaskObjectiveText.Text `
            -Validation $TaskValidationText.Text
        $TaskTitleText.Clear()
        $TaskObjectiveText.Clear()
        $TaskValidationText.Clear()
        Refresh-Project
        $MainTabs.SelectedTab = $TasksTab
        if ($TaskList.Items.Count -gt 0) {
            $LastItem = $TaskList.Items[$TaskList.Items.Count - 1]
            $LastItem.Selected = $true
            $LastItem.EnsureVisible()
        }
        $TaskTitleText.Focus()
    }
    catch {
        [System.Windows.Forms.MessageBox]::Show($_.Exception.Message, "AI-DEV") | Out-Null
    }
}

function Set-SelectedTaskCompletion {
    param([bool]$Completed)

    if ($TaskList.SelectedItems.Count -ne 1) {
        [System.Windows.Forms.MessageBox]::Show("Selecciona una tarea de la lista.", "AI-DEV") | Out-Null
        return
    }
    try {
        $SelectedIndex = [int]$TaskList.SelectedItems[0].Tag
        Set-AiDevTaskCompletion `
            -TasksPath (Join-Path ([string]$ProjectCombo.Text) "TASKS.md") `
            -Index $SelectedIndex `
            -Completed $Completed
        Refresh-Project
        if ($SelectedIndex -lt $TaskList.Items.Count) {
            $TaskList.Items[$SelectedIndex].Selected = $true
            $TaskList.Items[$SelectedIndex].EnsureVisible()
        }
    }
    catch {
        [System.Windows.Forms.MessageBox]::Show($_.Exception.Message, "AI-DEV") | Out-Null
    }
}

function Refresh-ModelOptions {
    $CurrentModel = [string]$ModelCombo.Text
    $AgentName = [string]$AgentCombo.Text
    $ModelCombo.Items.Clear()
    foreach ($Model in @($script:ModelsByAgent[$AgentName] | Sort-Object -Unique)) {
        $null = $ModelCombo.Items.Add($Model)
    }
    $ModelCombo.Text = $CurrentModel
}

function Find-AgentModels {
    $AgentName = [string]$AgentCombo.Text
    if ($AgentName -ne "opencode") {
        [System.Windows.Forms.MessageBox]::Show(
            "La deteccion automatica esta disponible para OpenCode. Para Codex o agentes personalizados, escribe el identificador exacto y pulsa Guardar.",
            "AI-DEV"
        ) | Out-Null
        return
    }

    $OpenCode = Get-Command opencode -ErrorAction SilentlyContinue
    if (-not $OpenCode) {
        [System.Windows.Forms.MessageBox]::Show("No se encontro OpenCode CLI en el PATH.", "AI-DEV") | Out-Null
        return
    }

    $RunStatusLabel.Text = "Consultando modelos de OpenCode..."
    $Form.UseWaitCursor = $true
    [System.Windows.Forms.Application]::DoEvents()
    $PreviousPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = "Continue"
        $Models = @(& $OpenCode.Source models 2>$null | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ })
        $ExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $PreviousPreference
        $Form.UseWaitCursor = $false
    }
    if ($ExitCode -ne 0 -or $Models.Count -eq 0) {
        $RunStatusLabel.Text = "No se pudieron detectar modelos"
        [System.Windows.Forms.MessageBox]::Show("OpenCode no devolvio una lista de modelos.", "AI-DEV") | Out-Null
        return
    }
    foreach ($DiscoveredModel in $Models) {
        Add-ModelOption -Agent "opencode" -Model $DiscoveredModel
    }
    Refresh-ModelOptions
    Save-UiSettings
    $RunStatusLabel.Text = "$($Models.Count) modelos de OpenCode disponibles"
}

function Refresh-Project {
    $ProjectPath = [string]$ProjectCombo.Text
    if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
        $TaskPreview.Text = "Selecciona una carpeta de proyecto válida."
        $ProjectStatusLabel.Text = "Proyecto no disponible"
        $ProgressSummaryLabel.Text = "Progreso: sin proyecto"
        $TaskProgressBar.Maximum = 1
        $TaskProgressBar.Value = 0
        $TaskList.Items.Clear()
        return
    }
    $ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
    $ProjectCombo.Text = $ProjectPath
    Add-RecentProject -Path $ProjectPath

    $Preview = Get-PendingTaskPreview -ProjectPath $ProjectPath
    $TaskPreview.Text = $Preview.Text
    $ProjectStatusLabel.Text = "Tareas pendientes: $($Preview.Count)"
    $TaskProgressBar.Maximum = [Math]::Max(1, $Preview.Total)
    $TaskProgressBar.Value = [Math]::Min($Preview.Completed, $TaskProgressBar.Maximum)
    $Percentage = if ($Preview.Total -gt 0) { [Math]::Round(($Preview.Completed * 100.0) / $Preview.Total) } else { 0 }
    $ProgressSummaryLabel.Text = "Progreso: $($Preview.Completed) de $($Preview.Total) completadas ($Percentage%)"
    Refresh-TaskList -ProjectPath $ProjectPath

    $CurrentAgent = [string]$AgentCombo.Text
    $AgentCombo.Items.Clear()
    foreach ($BuiltIn in @("codex", "opencode")) { $null = $AgentCombo.Items.Add($BuiltIn) }
    $Config = Get-ProjectConfig -ProjectPath $ProjectPath
    if ($Config -and $Config.agents) {
        foreach ($Property in $Config.agents.PSObject.Properties) {
            if (-not $AgentCombo.Items.Contains($Property.Name)) {
                $null = $AgentCombo.Items.Add($Property.Name)
            }
            if ($Property.Value.models) {
                foreach ($Model in @($Property.Value.models)) {
                    Add-ModelOption -Agent $Property.Name -Model ([string]$Model)
                }
            }
        }
    }
    if ($Config -and $Config.ui -and $Config.ui.models) {
        foreach ($Property in $Config.ui.models.PSObject.Properties) {
            foreach ($Model in @($Property.Value)) {
                Add-ModelOption -Agent $Property.Name -Model ([string]$Model)
            }
        }
    }

    $PreferredAgent = if ($Config -and $Config.ui.defaultAgent) { [string]$Config.ui.defaultAgent } else { $CurrentAgent }
    if (-not $PreferredAgent) { $PreferredAgent = "codex" }
    if ($PreferredAgent -ne $CurrentAgent) { $ModelCombo.Text = "" }
    $AgentCombo.Text = $PreferredAgent
    Refresh-ModelOptions
    if ($Config -and $Config.ui.defaultModel) { $ModelCombo.Text = [string]$Config.ui.defaultModel }
    if ($Config -and $Config.ui.defaultProfile -and $ProfileCombo.Items.Contains([string]$Config.ui.defaultProfile)) {
        $ProfileCombo.Text = [string]$Config.ui.defaultProfile
    }

    $Validations = @($Config.validationCommands | Where-Object { $_ })
    $ValidationLabel.Text = if ($Validations.Count -gt 0) {
        "Validaciones del proyecto: " + ($Validations -join " · ")
    }
    else {
        "Validaciones del proyecto: ninguna configurada"
    }
    Save-UiSettings
}

function Set-Profile {
    $Profile = [string]$ProfileCombo.Text
    $Custom = $Profile -eq "Personalizado"
    foreach ($Control in @($BranchCheck, $CommitCheck, $PushCheck, $PrCheck, $CiCheck, $MergeCheck)) {
        $Control.Enabled = $Custom
        $Control.Checked = $false
    }
    switch ($Profile) {
        "Commit local" { $CommitCheck.Checked = $true }
        "PR completo" {
            $BranchCheck.Checked = $true; $CommitCheck.Checked = $true; $PushCheck.Checked = $true
            $PrCheck.Checked = $true; $CiCheck.Checked = $true
        }
        "Entrega automática" {
            $BranchCheck.Checked = $true; $CommitCheck.Checked = $true; $PushCheck.Checked = $true
            $PrCheck.Checked = $true; $CiCheck.Checked = $true; $MergeCheck.Checked = $true
        }
        "Personalizado" { }
    }
}

function Append-Log {
    param([string]$Text)
    if ($null -eq $Text -or $Text.Length -eq 0) { return }
    $LogBox.AppendText($Text + [Environment]::NewLine)
    $LogBox.SelectionStart = $LogBox.TextLength
    $LogBox.ScrollToCaret()
}

function Set-RunningState {
    param([bool]$Running)
    $RunButton.Enabled = -not $Running
    $PlanButton.Enabled = -not $Running
    $DoctorButton.Enabled = -not $Running
    $DryRunButton.Enabled = -not $Running
    $ResumeButton.Enabled = -not $Running
    $StopButton.Enabled = $Running
    $AddTaskButton.Enabled = -not $Running
    $CompleteTaskButton.Enabled = -not $Running
    $PendingTaskButton.Enabled = -not $Running
    if ($Running) { $RunStatusLabel.Text = "Ejecución activa" }
}

function Start-ControllerRun {
    param([ValidateSet("Run", "Plan", "Doctor", "DryRun", "Resume")][string]$Mode)

    if ($script:ActiveProcess -and -not $script:ActiveProcess.HasExited) {
        [System.Windows.Forms.MessageBox]::Show("Ya existe una ejecución activa.", "AI-DEV") | Out-Null
        return
    }
    $ProjectPath = [string]$ProjectCombo.Text
    if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
        [System.Windows.Forms.MessageBox]::Show("Selecciona una carpeta de proyecto válida.", "AI-DEV") | Out-Null
        return
    }
    $ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
    $AgentName = if ($AgentCombo.Text) { [string]$AgentCombo.Text } else { "codex" }
    if ($Mode -eq "Plan" -and $AgentName -ne "codex") {
        [System.Windows.Forms.MessageBox]::Show("El modo Plan usa Codex porque exige sandbox de solo lectura.", "AI-DEV") | Out-Null
        return
    }

    $ControllerArguments = @("-ProjectPath", $ProjectPath, "-Agent", $AgentName)
    if ($ModelCombo.Text) { $ControllerArguments += @("-Model", [string]$ModelCombo.Text) }
    switch ($Mode) {
        "Doctor" { $ControllerArguments += "-Doctor" }
        "Plan" { $ControllerArguments += "-Plan" }
        "Resume" { $ControllerArguments += @("-Resume", "-Yes") }
        default {
            if ($ProfileCombo.Text -eq "Lote automático" -and $Mode -eq "Run") {
                $ControllerArguments += @("-Batch", "-Yes")
            }
            else {
                $SimulateBatch = $ProfileCombo.Text -eq "Lote automático" -and $Mode -eq "DryRun"
                if ($BranchCheck.Checked -or $SimulateBatch) { $ControllerArguments += "-Branch" }
                if ($CommitCheck.Checked -or $SimulateBatch) { $ControllerArguments += "-Commit" }
                if ($PushCheck.Checked -or $SimulateBatch) { $ControllerArguments += "-Push" }
                if ($PrCheck.Checked -or $SimulateBatch) { $ControllerArguments += "-PR" }
                if ($CiCheck.Checked -or $SimulateBatch) { $ControllerArguments += "-CI" }
                if ($MergeCheck.Checked -or $SimulateBatch) { $ControllerArguments += "-Merge" }
                if ($Mode -eq "DryRun") { $ControllerArguments += "-DryRun" }
                else { $ControllerArguments += "-Yes" }
            }
        }
    }

    if ($Mode -eq "Run") {
        $Summary = "Proyecto: $ProjectPath`r`nAgente: $AgentName`r`nModelo: $(if ($ModelCombo.Text) { $ModelCombo.Text } else { 'predeterminado' })`r`nPerfil: $($ProfileCombo.Text)"
        $Answer = [System.Windows.Forms.MessageBox]::Show(
            "$Summary`r`n`r`n¿Iniciar la ejecución?",
            "Confirmar ejecución de AI-DEV",
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Question
        )
        if ($Answer -ne [System.Windows.Forms.DialogResult]::Yes) { return }
    }

    Add-RecentProject -Path $ProjectPath
    if ($ModelCombo.Text) { Add-ModelOption -Agent $AgentName -Model ([string]$ModelCombo.Text) }
    Save-UiSettings
    $LogBox.Clear()
    Append-Log "AI-DEV Dashboard"
    Append-Log ("Argumentos: " + ($ControllerArguments -join " "))
    Append-Log ""

    $PowerShellCommand = Get-Command powershell.exe -ErrorAction SilentlyContinue
    $PowerShellHost = if ($PowerShellCommand) { $PowerShellCommand.Source } else { (Get-Process -Id $PID).Path }
    $Arguments = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $ControllerPath) + $ControllerArguments
    $StartInfo = New-Object System.Diagnostics.ProcessStartInfo
    $StartInfo.FileName = $PowerShellHost
    $StartInfo.WorkingDirectory = $ProjectPath
    $StartInfo.UseShellExecute = $false
    $StartInfo.CreateNoWindow = $true
    $StartInfo.RedirectStandardOutput = $true
    $StartInfo.RedirectStandardError = $true
    $StartInfo.Arguments = (@($Arguments | ForEach-Object { ConvertTo-UiProcessArgument -Argument ([string]$_) }) -join " ")
    if ($StartInfo.PSObject.Properties.Name -contains "StandardOutputEncoding") {
        $StartInfo.StandardOutputEncoding = $Utf8NoBom
        $StartInfo.StandardErrorEncoding = $Utf8NoBom
    }

    $script:ActiveProcess = New-Object System.Diagnostics.Process
    $script:ActiveProcess.StartInfo = $StartInfo
    if (-not $script:ActiveProcess.Start()) { throw "No se pudo iniciar AI-DEV." }
    $script:StdOutEnded = $false
    $script:StdErrEnded = $false
    $script:StdOutTask = $script:ActiveProcess.StandardOutput.ReadLineAsync()
    $script:StdErrTask = $script:ActiveProcess.StandardError.ReadLineAsync()
    $script:LastExitCode = $null
    Set-RunningState -Running $true
    $OutputTimer.Start()
}

function Poll-StreamTask {
    param([string]$StreamName)
    $TaskVariable = if ($StreamName -eq "stdout") { "StdOutTask" } else { "StdErrTask" }
    $EndedVariable = if ($StreamName -eq "stdout") { "StdOutEnded" } else { "StdErrEnded" }
    $Reader = if ($StreamName -eq "stdout") { $script:ActiveProcess.StandardOutput } else { $script:ActiveProcess.StandardError }
    $Task = Get-Variable -Scope Script -Name $TaskVariable -ValueOnly
    if (-not $Task -or -not $Task.IsCompleted) { return }
    $Line = $Task.GetAwaiter().GetResult()
    if ($null -eq $Line) {
        Set-Variable -Scope Script -Name $EndedVariable -Value $true
        Set-Variable -Scope Script -Name $TaskVariable -Value $null
    }
    else {
        Append-Log $Line
        Set-Variable -Scope Script -Name $TaskVariable -Value ($Reader.ReadLineAsync())
    }
}

Import-UiSettings

$Form = New-Object System.Windows.Forms.Form
$Form.Text = "AI-DEV Dashboard"
$Form.StartPosition = "CenterScreen"
$Form.Size = New-Object System.Drawing.Size(1120, 790)
$Form.MinimumSize = New-Object System.Drawing.Size(980, 680)
$Form.Font = New-Object System.Drawing.Font("Segoe UI", 9)
$Form.BackColor = [System.Drawing.Color]::FromArgb(246, 248, 251)

$TitleLabel = New-Object System.Windows.Forms.Label
$TitleLabel.Text = "AI-DEV Dashboard"
$TitleLabel.Font = New-Object System.Drawing.Font("Segoe UI Semibold", 18)
$TitleLabel.Location = New-Object System.Drawing.Point(20, 14)
$TitleLabel.AutoSize = $true
$Form.Controls.Add($TitleLabel)

$ProjectLabel = New-Object System.Windows.Forms.Label
$ProjectLabel.Text = "Proyecto"
$ProjectLabel.Location = New-Object System.Drawing.Point(22, 58)
$ProjectLabel.AutoSize = $true
$Form.Controls.Add($ProjectLabel)

$ProjectCombo = New-Object System.Windows.Forms.ComboBox
$ProjectCombo.Location = New-Object System.Drawing.Point(22, 78)
$ProjectCombo.Size = New-Object System.Drawing.Size(720, 28)
$ProjectCombo.Anchor = "Top,Left,Right"
$ProjectCombo.DropDownStyle = "DropDown"
$Form.Controls.Add($ProjectCombo)

$BrowseButton = New-Object System.Windows.Forms.Button
$BrowseButton.Text = "Examinar…"
$BrowseButton.Location = New-Object System.Drawing.Point(754, 76)
$BrowseButton.Size = New-Object System.Drawing.Size(100, 30)
$BrowseButton.Anchor = "Top,Right"
$Form.Controls.Add($BrowseButton)

$InitializeButton = New-Object System.Windows.Forms.Button
$InitializeButton.Text = "Inicializar"
$InitializeButton.Location = New-Object System.Drawing.Point(862, 76)
$InitializeButton.Size = New-Object System.Drawing.Size(100, 30)
$InitializeButton.Anchor = "Top,Right"
$Form.Controls.Add($InitializeButton)

$RefreshButton = New-Object System.Windows.Forms.Button
$RefreshButton.Text = "Actualizar"
$RefreshButton.Location = New-Object System.Drawing.Point(970, 76)
$RefreshButton.Size = New-Object System.Drawing.Size(110, 30)
$RefreshButton.Anchor = "Top,Right"
$Form.Controls.Add($RefreshButton)

$ProjectStatusLabel = New-Object System.Windows.Forms.Label
$ProjectStatusLabel.Location = New-Object System.Drawing.Point(22, 112)
$ProjectStatusLabel.Size = New-Object System.Drawing.Size(270, 22)
$Form.Controls.Add($ProjectStatusLabel)

$ProgressSummaryLabel = New-Object System.Windows.Forms.Label
$ProgressSummaryLabel.Text = "Progreso: 0 de 0 completadas (0%)"
$ProgressSummaryLabel.Location = New-Object System.Drawing.Point(304, 112)
$ProgressSummaryLabel.Size = New-Object System.Drawing.Size(330, 22)
$Form.Controls.Add($ProgressSummaryLabel)

$TaskProgressBar = New-Object System.Windows.Forms.ProgressBar
$TaskProgressBar.Location = New-Object System.Drawing.Point(640, 112)
$TaskProgressBar.Size = New-Object System.Drawing.Size(440, 18)
$TaskProgressBar.Anchor = "Top,Left,Right"
$TaskProgressBar.Minimum = 0
$TaskProgressBar.Maximum = 1
$Form.Controls.Add($TaskProgressBar)

$TaskPreview = New-Object System.Windows.Forms.TextBox
$TaskPreview.Location = New-Object System.Drawing.Point(22, 136)
$TaskPreview.Size = New-Object System.Drawing.Size(1058, 92)
$TaskPreview.Anchor = "Top,Left,Right"
$TaskPreview.Multiline = $true
$TaskPreview.ReadOnly = $true
$TaskPreview.ScrollBars = "Vertical"
$TaskPreview.BackColor = [System.Drawing.Color]::White
$Form.Controls.Add($TaskPreview)

$AgentLabel = New-Object System.Windows.Forms.Label
$AgentLabel.Text = "Agente"
$AgentLabel.Location = New-Object System.Drawing.Point(22, 242)
$AgentLabel.AutoSize = $true
$Form.Controls.Add($AgentLabel)

$AgentCombo = New-Object System.Windows.Forms.ComboBox
$AgentCombo.Location = New-Object System.Drawing.Point(22, 262)
$AgentCombo.Size = New-Object System.Drawing.Size(180, 28)
$AgentCombo.DropDownStyle = "DropDownList"
$Form.Controls.Add($AgentCombo)

$ModelLabel = New-Object System.Windows.Forms.Label
$ModelLabel.Text = "Modelo (opcional y editable)"
$ModelLabel.Location = New-Object System.Drawing.Point(216, 242)
$ModelLabel.AutoSize = $true
$Form.Controls.Add($ModelLabel)

$ModelCombo = New-Object System.Windows.Forms.ComboBox
$ModelCombo.Location = New-Object System.Drawing.Point(216, 262)
$ModelCombo.Size = New-Object System.Drawing.Size(220, 28)
$ModelCombo.DropDownStyle = "DropDown"
$Form.Controls.Add($ModelCombo)

$SaveModelButton = New-Object System.Windows.Forms.Button
$SaveModelButton.Text = "Guardar modelo"
$SaveModelButton.Location = New-Object System.Drawing.Point(444, 260)
$SaveModelButton.Size = New-Object System.Drawing.Size(105, 30)
$Form.Controls.Add($SaveModelButton)

$FindModelsButton = New-Object System.Windows.Forms.Button
$FindModelsButton.Text = "Detectar"
$FindModelsButton.Location = New-Object System.Drawing.Point(557, 260)
$FindModelsButton.Size = New-Object System.Drawing.Size(97, 30)
$Form.Controls.Add($FindModelsButton)

$ProfileLabel = New-Object System.Windows.Forms.Label
$ProfileLabel.Text = "Perfil de ejecución"
$ProfileLabel.Location = New-Object System.Drawing.Point(670, 242)
$ProfileLabel.AutoSize = $true
$Form.Controls.Add($ProfileLabel)

$ProfileCombo = New-Object System.Windows.Forms.ComboBox
$ProfileCombo.Location = New-Object System.Drawing.Point(670, 262)
$ProfileCombo.Size = New-Object System.Drawing.Size(205, 28)
$ProfileCombo.DropDownStyle = "DropDownList"
foreach ($Profile in @("Solo agente", "Commit local", "PR completo", "Entrega automática", "Lote automático", "Personalizado")) {
    $null = $ProfileCombo.Items.Add($Profile)
}
$ProfileCombo.Text = "Commit local"
$Form.Controls.Add($ProfileCombo)

$ConfigButton = New-Object System.Windows.Forms.Button
$ConfigButton.Text = "Configurar proyecto"
$ConfigButton.Location = New-Object System.Drawing.Point(910, 260)
$ConfigButton.Size = New-Object System.Drawing.Size(150, 30)
$ConfigButton.Anchor = "Top,Right"
$Form.Controls.Add($ConfigButton)

$ActionsPanel = New-Object System.Windows.Forms.Panel
$ActionsPanel.Location = New-Object System.Drawing.Point(22, 302)
$ActionsPanel.Size = New-Object System.Drawing.Size(1058, 34)
$ActionsPanel.Anchor = "Top,Left,Right"
$Form.Controls.Add($ActionsPanel)

$ActionDefinitions = @(
    @{ Name = "BranchCheck"; Text = "Rama"; X = 0 },
    @{ Name = "CommitCheck"; Text = "Commit"; X = 105 },
    @{ Name = "PushCheck"; Text = "Push"; X = 215 },
    @{ Name = "PrCheck"; Text = "PR"; X = 315 },
    @{ Name = "CiCheck"; Text = "CI"; X = 395 },
    @{ Name = "MergeCheck"; Text = "Merge"; X = 470 }
)
foreach ($Definition in $ActionDefinitions) {
    $Check = New-Object System.Windows.Forms.CheckBox
    $Check.Text = $Definition.Text
    $Check.Location = New-Object System.Drawing.Point($Definition.X, 6)
    $Check.AutoSize = $true
    Set-Variable -Name $Definition.Name -Value $Check
    $ActionsPanel.Controls.Add($Check)
}

$ValidationLabel = New-Object System.Windows.Forms.Label
$ValidationLabel.Location = New-Object System.Drawing.Point(22, 338)
$ValidationLabel.Size = New-Object System.Drawing.Size(1058, 22)
$ValidationLabel.Anchor = "Top,Left,Right"
$ValidationLabel.ForeColor = [System.Drawing.Color]::FromArgb(70, 78, 90)
$Form.Controls.Add($ValidationLabel)

$RunButton = New-Object System.Windows.Forms.Button
$RunButton.Text = "Ejecutar"
$RunButton.Location = New-Object System.Drawing.Point(22, 366)
$RunButton.Size = New-Object System.Drawing.Size(110, 34)
$RunButton.BackColor = [System.Drawing.Color]::FromArgb(31, 111, 235)
$RunButton.ForeColor = [System.Drawing.Color]::White
$RunButton.FlatStyle = "Flat"
$Form.Controls.Add($RunButton)

$PlanButton = New-Object System.Windows.Forms.Button
$PlanButton.Text = "Planificar"
$PlanButton.Location = New-Object System.Drawing.Point(140, 366)
$PlanButton.Size = New-Object System.Drawing.Size(100, 34)
$Form.Controls.Add($PlanButton)

$DryRunButton = New-Object System.Windows.Forms.Button
$DryRunButton.Text = "Simular"
$DryRunButton.Location = New-Object System.Drawing.Point(248, 366)
$DryRunButton.Size = New-Object System.Drawing.Size(100, 34)
$Form.Controls.Add($DryRunButton)

$DoctorButton = New-Object System.Windows.Forms.Button
$DoctorButton.Text = "Diagnóstico"
$DoctorButton.Location = New-Object System.Drawing.Point(356, 366)
$DoctorButton.Size = New-Object System.Drawing.Size(110, 34)
$Form.Controls.Add($DoctorButton)

$ResumeButton = New-Object System.Windows.Forms.Button
$ResumeButton.Text = "Reanudar"
$ResumeButton.Location = New-Object System.Drawing.Point(474, 366)
$ResumeButton.Size = New-Object System.Drawing.Size(100, 34)
$Form.Controls.Add($ResumeButton)

$StopButton = New-Object System.Windows.Forms.Button
$StopButton.Text = "Detener"
$StopButton.Location = New-Object System.Drawing.Point(582, 366)
$StopButton.Size = New-Object System.Drawing.Size(100, 34)
$StopButton.Enabled = $false
$Form.Controls.Add($StopButton)

$RunStatusLabel = New-Object System.Windows.Forms.Label
$RunStatusLabel.Text = "Listo"
$RunStatusLabel.Location = New-Object System.Drawing.Point(700, 374)
$RunStatusLabel.Size = New-Object System.Drawing.Size(380, 22)
$RunStatusLabel.TextAlign = "MiddleRight"
$RunStatusLabel.Anchor = "Top,Left,Right"
$Form.Controls.Add($RunStatusLabel)

$LogBox = New-Object System.Windows.Forms.RichTextBox
$LogBox.Location = New-Object System.Drawing.Point(22, 410)
$LogBox.Size = New-Object System.Drawing.Size(1058, 320)
$LogBox.Anchor = "Top,Bottom,Left,Right"
$LogBox.ReadOnly = $true
$LogBox.BackColor = [System.Drawing.Color]::FromArgb(20, 24, 31)
$LogBox.ForeColor = [System.Drawing.Color]::FromArgb(225, 230, 238)
$LogBox.Font = New-Object System.Drawing.Font("Consolas", 9)
$Form.Controls.Add($LogBox)

$MainTabs = New-Object System.Windows.Forms.TabControl
$MainTabs.Location = New-Object System.Drawing.Point(22, 136)
$MainTabs.Size = New-Object System.Drawing.Size(1058, 594)
$MainTabs.Anchor = "Top,Bottom,Left,Right"
$Form.Controls.Add($MainTabs)

$ExecutionTab = New-Object System.Windows.Forms.TabPage
$ExecutionTab.Text = "Ejecución"
$ExecutionTab.BackColor = [System.Drawing.Color]::FromArgb(246, 248, 251)
$MainTabs.TabPages.Add($ExecutionTab)

$TasksTab = New-Object System.Windows.Forms.TabPage
$TasksTab.Text = "Tareas y progreso"
$TasksTab.BackColor = [System.Drawing.Color]::FromArgb(246, 248, 251)
$MainTabs.TabPages.Add($TasksTab)

$ExecutionLayout = @(
    @{ Control = $TaskPreview; X = 8; Y = 8; Width = 1026; Height = 84; Anchor = "Top,Left,Right" },
    @{ Control = $AgentLabel; X = 8; Y = 103; Anchor = "Top,Left" },
    @{ Control = $AgentCombo; X = 8; Y = 123; Anchor = "Top,Left" },
    @{ Control = $ModelLabel; X = 202; Y = 103; Anchor = "Top,Left" },
    @{ Control = $ModelCombo; X = 202; Y = 123; Anchor = "Top,Left" },
    @{ Control = $SaveModelButton; X = 430; Y = 121; Anchor = "Top,Left" },
    @{ Control = $FindModelsButton; X = 543; Y = 121; Anchor = "Top,Left" },
    @{ Control = $ProfileLabel; X = 656; Y = 103; Anchor = "Top,Left" },
    @{ Control = $ProfileCombo; X = 656; Y = 123; Anchor = "Top,Left" },
    @{ Control = $ConfigButton; X = 896; Y = 121; Anchor = "Top,Right" },
    @{ Control = $ActionsPanel; X = 8; Y = 163; Width = 1026; Height = 34; Anchor = "Top,Left,Right" },
    @{ Control = $ValidationLabel; X = 8; Y = 199; Width = 1026; Height = 22; Anchor = "Top,Left,Right" },
    @{ Control = $RunButton; X = 8; Y = 227; Anchor = "Top,Left" },
    @{ Control = $PlanButton; X = 126; Y = 227; Anchor = "Top,Left" },
    @{ Control = $DryRunButton; X = 234; Y = 227; Anchor = "Top,Left" },
    @{ Control = $DoctorButton; X = 342; Y = 227; Anchor = "Top,Left" },
    @{ Control = $ResumeButton; X = 460; Y = 227; Anchor = "Top,Left" },
    @{ Control = $StopButton; X = 568; Y = 227; Anchor = "Top,Left" },
    @{ Control = $RunStatusLabel; X = 686; Y = 235; Width = 340; Height = 22; Anchor = "Top,Left,Right" },
    @{ Control = $LogBox; X = 8; Y = 271; Width = 1026; Height = 276; Anchor = "Top,Bottom,Left,Right" }
)
foreach ($Layout in $ExecutionLayout) {
    $Control = $Layout.Control
    $ExecutionTab.Controls.Add($Control)
    $Control.Location = New-Object System.Drawing.Point($Layout.X, $Layout.Y)
    if ($Layout.ContainsKey("Width")) {
        $Control.Size = New-Object System.Drawing.Size($Layout.Width, $Layout.Height)
    }
    $Control.Anchor = $Layout.Anchor
}

$TaskList = New-Object System.Windows.Forms.ListView
$TaskList.Location = New-Object System.Drawing.Point(8, 8)
$TaskList.Size = New-Object System.Drawing.Size(1026, 318)
$TaskList.Anchor = "None"
$TaskList.View = "Details"
$TaskList.FullRowSelect = $true
$TaskList.GridLines = $true
$TaskList.HideSelection = $false
$null = $TaskList.Columns.Add("Estado", 120)
$null = $TaskList.Columns.Add("Tarea", 850)
$TasksTab.Controls.Add($TaskList)

$TaskEditorGroup = New-Object System.Windows.Forms.GroupBox
$TaskEditorGroup.Text = "Añadir una tarea"
$TaskEditorGroup.Location = New-Object System.Drawing.Point(8, 338)
$TaskEditorGroup.Size = New-Object System.Drawing.Size(1026, 205)
$TaskEditorGroup.Anchor = "None"
$TasksTab.Controls.Add($TaskEditorGroup)

$TaskTitleLabel = New-Object System.Windows.Forms.Label
$TaskTitleLabel.Text = "Título"
$TaskTitleLabel.Location = New-Object System.Drawing.Point(14, 29)
$TaskTitleLabel.AutoSize = $true
$TaskEditorGroup.Controls.Add($TaskTitleLabel)

$TaskTitleText = New-Object System.Windows.Forms.TextBox
$TaskTitleText.Location = New-Object System.Drawing.Point(112, 25)
$TaskTitleText.Size = New-Object System.Drawing.Size(895, 25)
$TaskTitleText.Anchor = "Top,Left,Right"
$TaskEditorGroup.Controls.Add($TaskTitleText)

$TaskObjectiveLabel = New-Object System.Windows.Forms.Label
$TaskObjectiveLabel.Text = "Objetivo"
$TaskObjectiveLabel.Location = New-Object System.Drawing.Point(14, 63)
$TaskObjectiveLabel.AutoSize = $true
$TaskEditorGroup.Controls.Add($TaskObjectiveLabel)

$TaskObjectiveText = New-Object System.Windows.Forms.TextBox
$TaskObjectiveText.Location = New-Object System.Drawing.Point(112, 59)
$TaskObjectiveText.Size = New-Object System.Drawing.Size(895, 25)
$TaskObjectiveText.Anchor = "Top,Left,Right"
$TaskEditorGroup.Controls.Add($TaskObjectiveText)

$TaskValidationLabel = New-Object System.Windows.Forms.Label
$TaskValidationLabel.Text = "Validación"
$TaskValidationLabel.Location = New-Object System.Drawing.Point(14, 97)
$TaskValidationLabel.AutoSize = $true
$TaskEditorGroup.Controls.Add($TaskValidationLabel)

$TaskValidationText = New-Object System.Windows.Forms.TextBox
$TaskValidationText.Location = New-Object System.Drawing.Point(112, 93)
$TaskValidationText.Size = New-Object System.Drawing.Size(895, 25)
$TaskValidationText.Anchor = "Top,Left,Right"
$TaskEditorGroup.Controls.Add($TaskValidationText)

$AddTaskButton = New-Object System.Windows.Forms.Button
$AddTaskButton.Text = "Añadir a la lista"
$AddTaskButton.Location = New-Object System.Drawing.Point(14, 145)
$AddTaskButton.Size = New-Object System.Drawing.Size(135, 34)
$AddTaskButton.BackColor = [System.Drawing.Color]::FromArgb(31, 111, 235)
$AddTaskButton.ForeColor = [System.Drawing.Color]::White
$AddTaskButton.FlatStyle = "Flat"
$TaskEditorGroup.Controls.Add($AddTaskButton)

$CompleteTaskButton = New-Object System.Windows.Forms.Button
$CompleteTaskButton.Text = "Marcar completada"
$CompleteTaskButton.Location = New-Object System.Drawing.Point(159, 145)
$CompleteTaskButton.Size = New-Object System.Drawing.Size(150, 34)
$TaskEditorGroup.Controls.Add($CompleteTaskButton)

$PendingTaskButton = New-Object System.Windows.Forms.Button
$PendingTaskButton.Text = "Marcar pendiente"
$PendingTaskButton.Location = New-Object System.Drawing.Point(319, 145)
$PendingTaskButton.Size = New-Object System.Drawing.Size(140, 34)
$TaskEditorGroup.Controls.Add($PendingTaskButton)

$OpenTasksButton = New-Object System.Windows.Forms.Button
$OpenTasksButton.Text = "Abrir TASKS.md"
$OpenTasksButton.Location = New-Object System.Drawing.Point(469, 145)
$OpenTasksButton.Size = New-Object System.Drawing.Size(130, 34)
$TaskEditorGroup.Controls.Add($OpenTasksButton)

$RefreshTasksButton = New-Object System.Windows.Forms.Button
$RefreshTasksButton.Text = "Actualizar lista"
$RefreshTasksButton.Location = New-Object System.Drawing.Point(609, 145)
$RefreshTasksButton.Size = New-Object System.Drawing.Size(125, 34)
$TaskEditorGroup.Controls.Add($RefreshTasksButton)

function Update-ExecutionTabLayout {
    $Width = [Math]::Max(760, $ExecutionTab.ClientSize.Width)
    $Height = [Math]::Max(480, $ExecutionTab.ClientSize.Height)
    $TaskPreview.Width = $Width - 16
    $ConfigButton.Left = $Width - 158
    $ActionsPanel.Width = $Width - 16
    $ValidationLabel.Width = $Width - 16
    $RunStatusLabel.Width = [Math]::Max(120, $Width - $RunStatusLabel.Left - 8)
    $LogBox.Width = $Width - 16
    $LogBox.Height = [Math]::Max(160, $Height - $LogBox.Top - 8)
}

function Update-TasksTabLayout {
    $Width = [Math]::Max(760, $TasksTab.ClientSize.Width)
    $Height = [Math]::Max(480, $TasksTab.ClientSize.Height)
    $EditorHeight = 205
    $EditorTop = $Height - $EditorHeight - 8
    $TaskList.Location = New-Object System.Drawing.Point(8, 8)
    $TaskList.Size = New-Object System.Drawing.Size(($Width - 16), ($EditorTop - 16))
    $TaskEditorGroup.Location = New-Object System.Drawing.Point(8, $EditorTop)
    $TaskEditorGroup.Size = New-Object System.Drawing.Size(($Width - 16), $EditorHeight)
    $TaskTitleText.Width = $TaskEditorGroup.ClientSize.Width - 131
    $TaskObjectiveText.Width = $TaskEditorGroup.ClientSize.Width - 131
    $TaskValidationText.Width = $TaskEditorGroup.ClientSize.Width - 131
    if ($TaskList.Columns.Count -ge 2) {
        $TaskList.Columns[1].Width = [Math]::Max(300, $TaskList.ClientSize.Width - 145)
    }
}

$ExecutionTab.Add_Resize({ Update-ExecutionTabLayout })
$TasksTab.Add_Resize({ Update-TasksTabLayout })
Update-ExecutionTabLayout
Update-TasksTabLayout

$OutputTimer = New-Object System.Windows.Forms.Timer
$OutputTimer.Interval = 150
$OutputTimer.Add_Tick({
    if (-not $script:ActiveProcess) { return }
    Poll-StreamTask -StreamName "stdout"
    Poll-StreamTask -StreamName "stderr"
    if ($script:ActiveProcess.HasExited -and $script:StdOutEnded -and $script:StdErrEnded) {
        $OutputTimer.Stop()
        $script:LastExitCode = $script:ActiveProcess.ExitCode
        Append-Log ""
        Append-Log "=== FIN (exit $($script:LastExitCode)) ==="
        $script:ActiveProcess.Dispose()
        $script:ActiveProcess = $null
        Set-RunningState -Running $false
        $RunStatusLabel.Text = if ($script:LastExitCode -eq 0) { "Completado correctamente" } else { "Terminó con error $($script:LastExitCode)" }
        Refresh-Project
    }
})

$BrowseButton.Add_Click({
    $Dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $Dialog.Description = "Selecciona el proyecto que utilizará AI-DEV"
    if (Test-Path -LiteralPath $ProjectCombo.Text -PathType Container) { $Dialog.SelectedPath = $ProjectCombo.Text }
    if ($Dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
        $ProjectCombo.Text = $Dialog.SelectedPath
        Refresh-Project
    }
    $Dialog.Dispose()
})

$InitializeButton.Add_Click({
    $ProjectPath = [string]$ProjectCombo.Text
    if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
        [System.Windows.Forms.MessageBox]::Show("Selecciona primero una carpeta válida.", "AI-DEV") | Out-Null
        return
    }
    $Created = @()
    $TasksPath = Join-Path $ProjectPath "TASKS.md"
    if (-not (Test-Path -LiteralPath $TasksPath)) {
        $Template = "# Tareas del proyecto`r`n`r`n- [ ] Primera tarea`r`n      Objetivo: describir el cambio esperado.`r`n      Validación: indicar cómo comprobarlo.`r`n"
        [System.IO.File]::WriteAllText($TasksPath, $Template, $Utf8NoBom)
        $Created += "TASKS.md"
    }
    $ConfigPath = Join-Path $ProjectPath ".ai-dev.json"
    if (-not (Test-Path -LiteralPath $ConfigPath)) {
        $Commands = if (Test-Path -LiteralPath (Join-Path $ProjectPath "package.json")) { @("npm test", "npm run build") } else { @() }
        $ConfigPayload = [ordered]@{
            model = ""
            agentTimeoutMinutes = 60
            ciTimeoutMinutes = 30
            ciPollSeconds = 10
            maxRetries = 2
            retryDelaySeconds = 5
            validationCommands = $Commands
            ui = [ordered]@{
                defaultAgent = "codex"
                defaultModel = ""
                defaultProfile = "Commit local"
                models = [ordered]@{ codex = @(); opencode = @() }
            }
            agents = [ordered]@{}
        } | ConvertTo-Json -Depth 8
        [System.IO.File]::WriteAllText($ConfigPath, $ConfigPayload, $Utf8NoBom)
        $Created += ".ai-dev.json"
    }
    if (-not (Test-Path -LiteralPath (Join-Path $ProjectPath ".git"))) {
        $Answer = [System.Windows.Forms.MessageBox]::Show(
            "El proyecto no usa Git. ¿Inicializar un repositorio Git?",
            "AI-DEV",
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Question
        )
        if ($Answer -eq [System.Windows.Forms.DialogResult]::Yes) {
            & git -C $ProjectPath init | Out-Null
            if ($LASTEXITCODE -eq 0) { $Created += ".git" }
        }
    }
    [System.Windows.Forms.MessageBox]::Show("Inicialización terminada.`r`nCreado: $($Created -join ', ')", "AI-DEV") | Out-Null
    Refresh-Project
})

$RefreshButton.Add_Click({ Refresh-Project })
$RefreshTasksButton.Add_Click({ Refresh-Project })
$AddTaskButton.Add_Click({ Add-TaskFromEditor })
$TaskValidationText.Add_KeyDown({
    if ($_.KeyCode -eq "Enter") {
        $_.SuppressKeyPress = $true
        Add-TaskFromEditor
    }
})
$CompleteTaskButton.Add_Click({ Set-SelectedTaskCompletion -Completed $true })
$PendingTaskButton.Add_Click({ Set-SelectedTaskCompletion -Completed $false })
$TaskList.Add_DoubleClick({
    if ($TaskList.SelectedItems.Count -eq 1) {
        $SelectedState = [string]$TaskList.SelectedItems[0].SubItems[0].Text
        Set-SelectedTaskCompletion -Completed ($SelectedState -ne "Completada")
    }
})
$OpenTasksButton.Add_Click({
    $TasksPath = Join-Path ([string]$ProjectCombo.Text) "TASKS.md"
    if (-not (Test-Path -LiteralPath $TasksPath -PathType Leaf)) {
        [System.Windows.Forms.MessageBox]::Show("Inicializa el proyecto para crear TASKS.md.", "AI-DEV") | Out-Null
        return
    }
    Start-Process notepad.exe -ArgumentList ('"{0}"' -f $TasksPath)
})
$ProjectCombo.Add_SelectionChangeCommitted({ Refresh-Project })
$ProjectCombo.Add_KeyDown({ if ($_.KeyCode -eq "Enter") { Refresh-Project } })
$AgentCombo.Add_SelectedIndexChanged({
    $ModelCombo.Text = ""
    Refresh-ModelOptions
})
$ProfileCombo.Add_SelectedIndexChanged({ Set-Profile })
$SaveModelButton.Add_Click({
    Add-ModelOption -Agent ([string]$AgentCombo.Text) -Model ([string]$ModelCombo.Text)
    Refresh-ModelOptions
    Save-UiSettings
})
$FindModelsButton.Add_Click({ Find-AgentModels })
$ConfigButton.Add_Click({
    $ConfigPath = Join-Path ([string]$ProjectCombo.Text) ".ai-dev.json"
    if (-not (Test-Path -LiteralPath $ConfigPath)) {
        [System.Windows.Forms.MessageBox]::Show("Inicializa el proyecto para crear .ai-dev.json.", "AI-DEV") | Out-Null
        return
    }
    Start-Process notepad.exe -ArgumentList ('"{0}"' -f $ConfigPath)
})
$RunButton.Add_Click({ Start-ControllerRun -Mode "Run" })
$PlanButton.Add_Click({ Start-ControllerRun -Mode "Plan" })
$DryRunButton.Add_Click({ Start-ControllerRun -Mode "DryRun" })
$DoctorButton.Add_Click({ Start-ControllerRun -Mode "Doctor" })
$ResumeButton.Add_Click({ Start-ControllerRun -Mode "Resume" })
$StopButton.Add_Click({
    if ($script:ActiveProcess -and -not $script:ActiveProcess.HasExited) {
        $TaskKill = Get-Command taskkill.exe -ErrorAction SilentlyContinue
        if ($TaskKill) { & $TaskKill.Source /PID $script:ActiveProcess.Id /T /F 2>$null | Out-Null }
        else { $script:ActiveProcess.Kill() }
        Append-Log "Ejecución detenida por el usuario."
    }
})
$Form.Add_FormClosing({
    Save-UiSettings
    if ($script:ActiveProcess -and -not $script:ActiveProcess.HasExited) {
        $Answer = [System.Windows.Forms.MessageBox]::Show(
            "Hay una ejecución activa. ¿Detenerla y cerrar?",
            "AI-DEV",
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Warning
        )
        if ($Answer -ne [System.Windows.Forms.DialogResult]::Yes) { $_.Cancel = $true; return }
        $TaskKill = Get-Command taskkill.exe -ErrorAction SilentlyContinue
        if ($TaskKill) { & $TaskKill.Source /PID $script:ActiveProcess.Id /T /F 2>$null | Out-Null }
    }
})

foreach ($Recent in $script:RecentProjects) { $null = $ProjectCombo.Items.Add($Recent) }
$Saved = Read-JsonFile -Path $SettingsPath
$StartProject = if ($InitialProjectPath -and (Test-Path -LiteralPath $InitialProjectPath -PathType Container)) {
    (Resolve-Path -LiteralPath $InitialProjectPath).Path
}
elseif ($Saved -and $Saved.lastProject -and (Test-Path -LiteralPath $Saved.lastProject -PathType Container)) {
    [string]$Saved.lastProject
}
else { (Get-Location).Path }
$ProjectCombo.Text = $StartProject
$AgentCombo.Items.AddRange(@("codex", "opencode"))
$AgentCombo.Text = if ($Saved -and $Saved.selectedAgent) { [string]$Saved.selectedAgent } else { "codex" }
$SavedModel = if ($Saved -and $Saved.selectedModel) { [string]$Saved.selectedModel } else { "" }
$ModelCombo.Text = if ($SavedModel -and @($script:ModelsByAgent[[string]$AgentCombo.Text]) -contains $SavedModel) { $SavedModel } else { "" }
$ProfileCombo.Text = if ($Saved -and $Saved.selectedProfile -and $ProfileCombo.Items -contains $Saved.selectedProfile) { [string]$Saved.selectedProfile } else { "Commit local" }
Set-Profile
Refresh-Project

if ($PreviewPath) {
    $PreviewDirectory = Split-Path -Parent $PreviewPath
    if ($PreviewDirectory) { $null = New-Item -ItemType Directory -Path $PreviewDirectory -Force }
    if ($PreviewTab -eq "Tasks") { $MainTabs.SelectedTab = $TasksTab }
    $Form.Show()
    [System.Windows.Forms.Application]::DoEvents()
    $Bitmap = New-Object System.Drawing.Bitmap($Form.Width, $Form.Height)
    try {
        $Form.DrawToBitmap($Bitmap, (New-Object System.Drawing.Rectangle(0, 0, $Form.Width, $Form.Height)))
        $Bitmap.Save($PreviewPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
        $Bitmap.Dispose()
        $Form.Close()
    }
    Write-Output "AI_DEV_UI_PREVIEW_OK=$PreviewPath"
    exit 0
}

[System.Windows.Forms.Application]::Run($Form)
