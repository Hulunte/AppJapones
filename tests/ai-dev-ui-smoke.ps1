param(
    [string]$UiPath = (Join-Path (Split-Path $PSScriptRoot -Parent) "ai-dev-ui.ps1"),
    [string]$InstallerPath = (Join-Path (Split-Path $PSScriptRoot -Parent) "Install-AIDevDashboard.ps1")
)

$ErrorActionPreference = "Stop"
$InstallRoot = Join-Path ([System.IO.Path]::GetTempPath()) "ai-dev-ui-$([System.Guid]::NewGuid().ToString('N'))"

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw "ASSERTION FAILED: $Message" }
}

try {
    $Validation = & powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File $UiPath -ValidateOnly 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0) "La interfaz debe superar ValidateOnly."
    Assert-True ($Validation -match "AI_DEV_UI_VALIDATION_OK") "La interfaz debe emitir su marca de validacion."

    $PreviewPath = Join-Path $InstallRoot "dashboard-preview.png"
    $Preview = & powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File $UiPath `
        -InitialProjectPath (Split-Path $PSScriptRoot -Parent) `
        -PreviewPath $PreviewPath 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0) "La interfaz debe poder renderizar una vista previa."
    Assert-True (($Preview -match "AI_DEV_UI_PREVIEW_OK") -and (Test-Path -LiteralPath $PreviewPath -PathType Leaf)) "Debe generar la vista previa del panel."

    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $InstallerPath `
        -InstallDirectory $InstallRoot `
        -NoStartMenuShortcut | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) "El instalador local debe terminar correctamente."
    foreach ($Expected in @("ai-dev.ps1", "ai-dev-ui.ps1", "ai-dev-ui-launcher.ps1", "ai-dev-tasks.ps1", ".ai-dev.example.json", "Abrir AI-DEV Dashboard.cmd")) {
        Assert-True (Test-Path -LiteralPath (Join-Path $InstallRoot $Expected) -PathType Leaf) "Falta $Expected en la instalacion."
    }
    $LauncherPreviewPath = Join-Path $InstallRoot "launcher-preview.png"
    $Launcher = & powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File (Join-Path $InstallRoot "ai-dev-ui-launcher.ps1") `
        -ControllerPath (Join-Path $InstallRoot "ai-dev.ps1") `
        -InitialProjectPath (Split-Path $PSScriptRoot -Parent) `
        -PreviewPath $LauncherPreviewPath 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0) "El lanzador debe iniciar la interfaz."
    Assert-True (($Launcher -match "AI_DEV_UI_PREVIEW_OK") -and (Test-Path -LiteralPath $LauncherPreviewPath -PathType Leaf)) "El lanzador debe delegar correctamente."
    $LauncherContent = [System.IO.File]::ReadAllText((Join-Path $InstallRoot "Abrir AI-DEV Dashboard.cmd"))
    Assert-True ($LauncherContent -match "WindowStyle Hidden") "El lanzador debe ocultar la consola auxiliar."

    Write-Host "AI_DEV_UI_SMOKE_OK" -ForegroundColor Green
}
finally {
    if ($InstallRoot -and $InstallRoot.StartsWith([System.IO.Path]::GetTempPath()) -and (Test-Path -LiteralPath $InstallRoot)) {
        Remove-Item -LiteralPath $InstallRoot -Recurse -Force
    }
}
