param([string]$Destination = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path
$envFile = Join-Path $root 'backend\.env'
if (-not (Test-Path $envFile)) { throw 'backend/.env is required.' }
foreach ($line in Get-Content $envFile) { if ($line -match '^([A-Z0-9_]+)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process') } }
if (-not $env:MYSQL_APP_USER -or -not $env:MYSQL_APP_PASSWORD) { throw 'MYSQL_APP_USER and MYSQL_APP_PASSWORD must be configured.' }
if (-not $Destination) { $Destination = Join-Path $root ('backend\backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
$Destination = [IO.Path]::GetFullPath($Destination)
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$dump = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe'
if (-not (Test-Path $dump)) { $cmd = Get-Command mysqldump.exe -ErrorAction SilentlyContinue; if (-not $cmd) { throw 'mysqldump.exe was not found.' }; $dump = $cmd.Source }
$env:MYSQL_PWD = $env:MYSQL_APP_PASSWORD
$dbs = 'kll_identity_db','kll_enquiry_db','kll_loan_db','kll_calculator_db','kll_content_db','kll_faq_db','kll_feedback_db','kll_partner_db','kll_media_db'
$manifest = @()
try {
  foreach ($db in $dbs) {
    $path = Join-Path $Destination "$db.sql"
    & $dump --no-tablespaces --single-transaction --routines --triggers --host=$env:MYSQL_HOST --port=$env:MYSQL_PORT --user=$env:MYSQL_APP_USER --result-file=$path $db
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $path) -or (Get-Item $path).Length -eq 0) { throw "Backup failed for $db." }
    $hash = Get-FileHash -LiteralPath $path -Algorithm SHA256
    $manifest += [pscustomobject]@{ database=$db; file=(Split-Path $path -Leaf); bytes=(Get-Item $path).Length; sha256=$hash.Hash }
    Write-Output "$db backup verified: $((Get-Item $path).Length) bytes"
  }
  $manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $Destination 'manifest.json') -Encoding utf8
  Write-Output "Backup set: $Destination"
} finally { Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue }
