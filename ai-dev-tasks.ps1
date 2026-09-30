function Get-AiDevTasks {
    param([Parameter(Mandatory = $true)][string]$TasksPath)

    if (-not (Test-Path -LiteralPath $TasksPath -PathType Leaf)) {
        return @()
    }
    $Content = [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
    $TaskMatches = [regex]::Matches($Content, '(?m)^[ \t]*-[ \t]*\[([ xX])\][ \t]*(.+?)[ \t]*$')
    $Items = @()
    for ($Index = 0; $Index -lt $TaskMatches.Count; $Index++) {
        $Match = $TaskMatches[$Index]
        $Completed = $Match.Groups[1].Value.ToLowerInvariant() -eq "x"
        $Items += [PSCustomObject]@{
            Index     = $Index
            Title     = $Match.Groups[2].Value.Trim()
            Completed = $Completed
            State     = if ($Completed) { "Completada" } else { "Pendiente" }
        }
    }
    return @($Items)
}

function Add-AiDevTask {
    param(
        [Parameter(Mandatory = $true)][string]$TasksPath,
        [Parameter(Mandatory = $true)][string]$Title,
        [string]$Objective = "",
        [string]$Validation = ""
    )

    $Title = ($Title -replace '[\r\n]+', ' ').Trim()
    $Objective = ($Objective -replace '[\r\n]+', ' ').Trim()
    $Validation = ($Validation -replace '[\r\n]+', ' ').Trim()
    if ([string]::IsNullOrWhiteSpace($Title)) {
        throw "El titulo de la tarea es obligatorio."
    }

    $Encoding = New-Object System.Text.UTF8Encoding($false)
    $Content = if (Test-Path -LiteralPath $TasksPath -PathType Leaf) {
        [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
    }
    else {
        "# Tareas del proyecto`r`n"
    }
    $Section = "## Tareas añadidas desde AI-DEV Dashboard"
    if ($Content -notmatch '(?im)^##\s+Tareas a(?:ñ|n)adidas desde AI-DEV Dashboard\s*$') {
        $Content = $Content.TrimEnd() + "`r`n`r`n$Section`r`n"
    }
    elseif (-not $Content.EndsWith("`n")) {
        $Content += "`r`n"
    }

    $Block = "`r`n`r`n- [ ] $Title`r`n"
    if ($Objective) { $Block += "      Objetivo: $Objective`r`n" }
    if ($Validation) { $Block += "      Validación: $Validation`r`n" }
    [System.IO.File]::WriteAllText($TasksPath, $Content.TrimEnd() + $Block, $Encoding)
}

function Set-AiDevTaskCompletion {
    param(
        [Parameter(Mandatory = $true)][string]$TasksPath,
        [Parameter(Mandatory = $true)][int]$Index,
        [Parameter(Mandatory = $true)][bool]$Completed
    )

    if (-not (Test-Path -LiteralPath $TasksPath -PathType Leaf)) {
        throw "No existe TASKS.md."
    }
    $Encoding = New-Object System.Text.UTF8Encoding($false)
    $Content = [System.IO.File]::ReadAllText($TasksPath, [System.Text.Encoding]::UTF8)
    $TaskMatches = [regex]::Matches($Content, '(?m)^[ \t]*-[ \t]*\[([ xX])\][ \t]*(.+?)[ \t]*$')
    if ($Index -lt 0 -or $Index -ge $TaskMatches.Count) {
        throw "La tarea seleccionada ya no existe. Actualiza la lista."
    }
    $Marker = if ($Completed) { "x" } else { " " }
    $MarkerIndex = $TaskMatches[$Index].Groups[1].Index
    $Updated = $Content.Substring(0, $MarkerIndex) + $Marker + $Content.Substring($MarkerIndex + 1)
    [System.IO.File]::WriteAllText($TasksPath, $Updated, $Encoding)
}
