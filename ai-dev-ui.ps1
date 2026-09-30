param(
    [string]$ControllerPath = (Join-Path $PSScriptRoot "ai-dev.ps1"),
    [string]$InitialProjectPath = "",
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
        return [PSCustomObject]@{ Count = 0; Text = "No existe TASKS.md." }
    }
    $Content = [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
    $Matches = [regex]::Matches($Content, '(?m)^-\s*\[\s*\]\s*(.+)$')
    $First = [regex]::Match($Content, '(?ms)^-\s*\[\s*\]\s*(.+?)(?=\r?\n(?:-\s*\[[ xX]\]|#{1,6}\s)|\z)')
    $Text = if ($First.Success) { $First.Groups[1].Value.Trim() } else { "No hay tareas pendientes." }
    return [PSCustomObject]@{ Count = $Matches.Count; Text = $Text }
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
        return
    }
    $ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
    $ProjectCombo.Text = $ProjectPath
    Add-RecentProject -Path $ProjectPath

    $Preview = Get-PendingTaskPreview -ProjectPath $ProjectPath
    $TaskPreview.Text = $Preview.Text
    $ProjectStatusLabel.Text = "Tareas pendientes: $($Preview.Count)"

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
$ProjectStatusLabel.Size = New-Object System.Drawing.Size(300, 22)
$Form.Controls.Add($ProjectStatusLabel)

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
$ProfileCombo.Size = New-Object System.Drawing.Size(230, 28)
$ProfileCombo.DropDownStyle = "DropDownList"
foreach ($Profile in @("Solo agente", "Commit local", "PR completo", "Entrega automática", "Lote automático", "Personalizado")) {
    $null = $ProfileCombo.Items.Add($Profile)
}
$ProfileCombo.Text = "Commit local"
$Form.Controls.Add($ProfileCombo)

$ConfigButton = New-Object System.Windows.Forms.Button
$ConfigButton.Text = "Configurar proyecto"
$ConfigButton.Location = New-Object System.Drawing.Point(910, 260)
$ConfigButton.Size = New-Object System.Drawing.Size(170, 30)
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
$ProjectCombo.Add_SelectionChangeCommitted({ Refresh-Project })
$ProjectCombo.Add_KeyDown({ if ($_.KeyCode -eq "Enter") { Refresh-Project } })
$AgentCombo.Add_SelectedIndexChanged({ Refresh-ModelOptions })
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
$ModelCombo.Text = if ($Saved -and $Saved.selectedModel) { [string]$Saved.selectedModel } else { "" }
$ProfileCombo.Text = if ($Saved -and $Saved.selectedProfile -and $ProfileCombo.Items -contains $Saved.selectedProfile) { [string]$Saved.selectedProfile } else { "Commit local" }
Set-Profile
Refresh-Project

[System.Windows.Forms.Application]::Run($Form)
