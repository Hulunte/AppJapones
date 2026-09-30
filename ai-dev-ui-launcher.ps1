param(
    [string]$UiPath = (Join-Path $PSScriptRoot "ai-dev-ui.ps1"),
    [string]$ControllerPath = "",
    [string]$InitialProjectPath = "",
    [string]$PreviewPath = "",
    [ValidateSet("Execution", "Tasks")]
    [string]$PreviewTab = "Execution"
)

$ErrorActionPreference = "Stop"
try {
    if (-not (Test-Path -LiteralPath $UiPath -PathType Leaf)) {
        throw "No se encontró la interfaz gráfica: $UiPath"
    }
    $UiParameters = @{}
    if ($ControllerPath) { $UiParameters["ControllerPath"] = $ControllerPath }
    if ($InitialProjectPath) { $UiParameters["InitialProjectPath"] = $InitialProjectPath }
    if ($PreviewPath) {
        $UiParameters["PreviewPath"] = $PreviewPath
        $UiParameters["PreviewTab"] = $PreviewTab
    }
    & $UiPath @UiParameters
    exit $LASTEXITCODE
}
catch {
    $Message = $_.Exception.Message
    $LogPath = Join-Path $env:TEMP "AI-DEV-Dashboard-error.log"
    try { [System.IO.File]::WriteAllText($LogPath, ($_ | Out-String), [System.Text.Encoding]::UTF8) } catch { }
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            "$Message`r`n`r`nDetalles guardados en:`r`n$LogPath",
            "AI-DEV Dashboard",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    }
    catch {
        Write-Error $Message
    }
    exit 1
}
