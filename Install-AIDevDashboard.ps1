param(
    [string]$InstallDirectory = (Join-Path $env:LOCALAPPDATA "AI-DEV\Controller"),
    [switch]$DesktopShortcut,
    [switch]$NoStartMenuShortcut
)

$ErrorActionPreference = "Stop"
$Files = @(
    "ai-dev.ps1",
    "ai-dev-ui.ps1",
    "ai-dev-ui-launcher.ps1",
    "ai-dev-tasks.ps1",
    ".ai-dev.example.json"
)

foreach ($File in $Files) {
    $Source = Join-Path $PSScriptRoot $File
    if (-not (Test-Path -LiteralPath $Source -PathType Leaf)) {
        throw "Falta un archivo de instalación: $Source"
    }
}

$null = New-Item -ItemType Directory -Path $InstallDirectory -Force
foreach ($File in $Files) {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $File) -Destination (Join-Path $InstallDirectory $File) -Force
}

$LauncherPath = Join-Path $InstallDirectory "Abrir AI-DEV Dashboard.cmd"
$Launcher = @"
@echo off
start "" powershell.exe -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File "$InstallDirectory\ai-dev-ui-launcher.ps1"
"@
[System.IO.File]::WriteAllText($LauncherPath, $Launcher, [System.Text.Encoding]::ASCII)

$PowerShellPath = (Get-Command powershell.exe -ErrorAction Stop).Source
function New-AiDevShortcut {
    param([string]$Path)
    if (-not $script:ShortcutShell) {
        $script:ShortcutShell = New-Object -ComObject WScript.Shell
    }
    $Shortcut = $script:ShortcutShell.CreateShortcut($Path)
    $Shortcut.TargetPath = $PowerShellPath
    $Shortcut.Arguments = "-NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$InstallDirectory\ai-dev-ui-launcher.ps1`""
    $Shortcut.WorkingDirectory = $InstallDirectory
    $Shortcut.Description = "AI-DEV Dashboard"
    $Shortcut.Save()
}

if (-not $NoStartMenuShortcut) {
    $StartMenuDirectory = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\AI-DEV"
    $null = New-Item -ItemType Directory -Path $StartMenuDirectory -Force
    New-AiDevShortcut -Path (Join-Path $StartMenuDirectory "AI-DEV Dashboard.lnk")
}
if ($DesktopShortcut) {
    $DesktopDirectory = [Environment]::GetFolderPath("Desktop")
    New-AiDevShortcut -Path (Join-Path $DesktopDirectory "AI-DEV Dashboard.lnk")
}

Write-Host "AI-DEV Dashboard instalado en: $InstallDirectory" -ForegroundColor Green
Write-Host "Puedes abrirlo desde el menú Inicio buscando 'AI-DEV Dashboard'." -ForegroundColor Green
