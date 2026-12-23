param([switch]$Build)
$ErrorActionPreference = 'Stop'
$rootPath = (Resolve-Path $PSScriptRoot).Path
$envFile = Join-Path $rootPath 'backend\.env'
if (-not (Test-Path -LiteralPath $envFile)) { throw 'backend/.env is missing; provision the KLL MySQL accounts first.' }
$envLines = Get-Content -LiteralPath $envFile
$hostLine = $envLines | Where-Object { $_ -match '^MYSQL_HOST=' } | Select-Object -First 1
$portLine = $envLines | Where-Object { $_ -match '^MYSQL_PORT=' } | Select-Object -First 1
$dbHost = if ($hostLine) { $hostLine.Substring('MYSQL_HOST='.Length) } else { '127.0.0.1' }
$dbPort = if ($portLine) { [int]$portLine.Substring('MYSQL_PORT='.Length) } else { 3306 }
if (-not (Test-NetConnection -ComputerName $dbHost -Port $dbPort -InformationLevel Quiet)) { throw "Configured MySQL endpoint $dbHost`:$dbPort is not reachable." }
$pidPath = Join-Path $rootPath 'backend\run\supervisor.pid'
if (Test-Path -LiteralPath $pidPath) {
  $existingPid = [int](Get-Content -LiteralPath $pidPath -Raw).Trim()
  if (Get-Process -Id $existingPid -ErrorAction SilentlyContinue) { Write-Output 'Services already have a supervisor.'; exit 0 }
  Remove-Item -LiteralPath $pidPath -Force
}
if ($Build) { & npm.cmd --prefix (Join-Path $rootPath 'backend') run build; if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' } }
$null = New-Item -ItemType Directory -Force -Path (Join-Path $rootPath 'backend\run'), (Join-Path $rootPath 'backend\logs')
$process = Start-Process -FilePath 'node' -ArgumentList 'backend/scripts/supervisor.mjs' -WorkingDirectory $rootPath -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 2
if (-not (Test-Path -LiteralPath $pidPath)) { throw "Supervisor failed to start. See backend/logs and process PID $($process.Id)." }
Write-Output "Started native KLL service supervisor (PID $((Get-Content -LiteralPath $pidPath -Raw).Trim()))."
