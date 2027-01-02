#Requires -Version 7.3
[CmdletBinding()]
param(
    [string] $AppHome = $env:HERDR_APP_HOME
)

$ErrorActionPreference = 'Stop'
if (-not $AppHome) { $AppHome = Join-Path $HOME '.config\herdr-app' }
$AppHome = (Resolve-Path -LiteralPath $AppHome).ProviderPath

# 打开过一次 App 才有完整的默认键位。仓库里的 JSON 只含需要合并的部分。
function Read-HerdrJson([string] $Path) {
    $value = Get-Content -Raw -LiteralPath $Path -Encoding utf8 | ConvertFrom-Json -AsHashtable
    if ($value -isnot [System.Collections.IDictionary]) { throw "Expected JSON object in $Path" }
    return $value
}

$keys = Read-HerdrJson (Join-Path $AppHome 'keys.json')
$shortcut = Read-HerdrJson (Join-Path $PSScriptRoot 'keys.json')
foreach ($section in $shortcut.psbase.Keys) {
    if (-not $keys.Contains($section)) { $keys[$section] = [ordered]@{} }
    foreach ($key in $shortcut[$section].psbase.Keys) {
        $keys[$section][$key] = $shortcut[$section][$key]
    }
}

$settingsPath = Join-Path $AppHome 'settings.json'
$settings = if (Test-Path -LiteralPath $settingsPath) { Read-HerdrJson $settingsPath } else { [ordered]@{} }
$look = Read-HerdrJson (Join-Path $PSScriptRoot 'settings.json')
foreach ($key in $look.psbase.Keys) { $settings[$key] = $look[$key] }

$files = [ordered]@{}
foreach ($relative in @(
    'themes\catppuccin-mocha.json',
    'mods\tui-prefix\move.js',
    'mods\tui-prefix\main.js',
    'mods\tui-prefix\mod.json'
)) {
    $files[$relative] = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $relative))
}
$files['settings.json'] = ($settings | ConvertTo-Json -Depth 100) + "`n"
$files['keys.json'] = ($keys | ConvertTo-Json -Depth 100) + "`n"

# 先备份全部将被改写的文件，最后才启用入口键。
$backup = Join-Path $AppHome ('backups\tui-prefix-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
$changes = foreach ($relative in $files.psbase.Keys) {
    $path = Join-Path $AppHome $relative
    if (Test-Path -LiteralPath $path) {
        if ([IO.File]::ReadAllText($path) -ceq $files[$relative]) { continue }
        $saved = Join-Path $backup $relative
        [void][IO.Directory]::CreateDirectory((Split-Path $saved))
        [IO.File]::Copy($path, $saved)
    }
    $relative
}
if (-not $changes) { Write-Output "Already installed in $AppHome"; return }
if (Test-Path -LiteralPath $backup) { Write-Output "Backup: $backup" }
foreach ($relative in $changes) {
    $path = Join-Path $AppHome $relative
    [void][IO.Directory]::CreateDirectory((Split-Path $path))
    [IO.File]::WriteAllText($path, $files[$relative])
    Write-Output "Updated $path"
}
