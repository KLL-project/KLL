$ErrorActionPreference = 'Stop'
$rootPath = (Resolve-Path $PSScriptRoot).Path
$runPath = Join-Path $rootPath 'backend\run'
$pidPath = Join-Path $runPath 'supervisor.pid'
if (-not (Test-Path -LiteralPath $pidPath)) { Write-Output 'KLL service supervisor is not running.'; exit 0 }
$controlPath = Join-Path $runPath 'control.json'
[IO.File]::WriteAllText($controlPath, '{"action":"stop"}', [Text.UTF8Encoding]::new($false))
for ($i = 0; $i -lt 30 -and (Test-Path -LiteralPath $pidPath); $i++) { Start-Sleep -Milliseconds 300 }
if (Test-Path -LiteralPath $pidPath) { throw 'Supervisor did not stop within 9 seconds.' }
Write-Output 'Stopped all KLL Node services.'
