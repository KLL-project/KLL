param([Parameter(Mandatory=$true)][string]$BackupDirectory)
$ErrorActionPreference = 'Stop'
$BackupDirectory = [IO.Path]::GetFullPath($BackupDirectory)
if (-not (Test-Path (Join-Path $BackupDirectory 'manifest.json'))) { throw 'Backup manifest not found.' }
if (-not $env:KLL_RESTORE_USER -or -not $env:KLL_RESTORE_PASSWORD) { throw 'Set KLL_RESTORE_USER and KLL_RESTORE_PASSWORD for the isolated restore account.' }
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'
if (-not (Test-Path $mysql)) { $cmd = Get-Command mysql.exe -ErrorAction SilentlyContinue; if (-not $cmd) { throw 'mysql.exe was not found.' }; $mysql = $cmd.Source }
$manifest = Get-Content -Raw -LiteralPath (Join-Path $BackupDirectory 'manifest.json') | ConvertFrom-Json
$map = [ordered]@{ kll_identity_db='kll_restore_test_20261221_identity_db'; kll_enquiry_db='kll_restore_test_20261221_enquiry_db'; kll_loan_db='kll_restore_test_20261221_loan_db'; kll_calculator_db='kll_restore_test_20261221_calculator_db'; kll_content_db='kll_restore_test_20261221_content_db'; kll_faq_db='kll_restore_test_20261221_faq_db'; kll_feedback_db='kll_restore_test_20261221_feedback_db'; kll_partner_db='kll_restore_test_20261221_partner_db'; kll_media_db='kll_restore_test_20261221_media_db' }
if (@($manifest | ForEach-Object database | Sort-Object) -join ',' -ne (@($map.Keys | Sort-Object) -join ',')) { throw 'Manifest does not contain exactly the nine KLL source databases.' }
$env:MYSQL_PWD = $env:KLL_RESTORE_PASSWORD
try {
  foreach ($entry in $manifest) {
    $source = Join-Path $BackupDirectory $entry.file
    if (-not (Test-Path $source) -or (Get-FileHash $source -Algorithm SHA256).Hash -ne $entry.sha256) { throw "Backup hash verification failed for $($entry.database)." }
    $target = $map[$entry.database]
    if ($target -notmatch '^kll_restore_test_20261221_[a-z_]+$') { throw 'Target name validation failed.' }
    $tables = (& $mysql --batch --skip-column-names "--host=$env:MYSQL_HOST" "--port=$env:MYSQL_PORT" "--user=$env:KLL_RESTORE_USER" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$target' AND table_type='BASE TABLE';").Trim()
    if ($LASTEXITCODE -ne 0 -or [int]$tables -ne 0) { throw "Isolated target $target is unavailable or not empty; no restore performed for this database." }
    $sql = Get-Content -Raw -LiteralPath $source
    $psi = [Diagnostics.ProcessStartInfo]::new($mysql); $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.ArgumentList.Add('--host=' + $env:MYSQL_HOST); $psi.ArgumentList.Add('--port=' + $env:MYSQL_PORT); $psi.ArgumentList.Add('--user=' + $env:KLL_RESTORE_USER); $psi.ArgumentList.Add($target)
    $proc = [Diagnostics.Process]::Start($psi); $proc.StandardInput.Write($sql); $proc.StandardInput.Close(); $proc.WaitForExit()
    if ($proc.ExitCode -ne 0) { throw "Restore failed for isolated target $target." }
    $restoredTables = (& $mysql --batch --skip-column-names "--host=$env:MYSQL_HOST" "--port=$env:MYSQL_PORT" "--user=$env:KLL_RESTORE_USER" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$target' AND table_type='BASE TABLE';").Trim()
    if ($LASTEXITCODE -ne 0 -or [int]$restoredTables -le 0) { throw "Restored schema verification failed for $target." }
    Write-Output "$($entry.database) restored into isolated $target; baseTables=$restoredTables; SHA-256 verified."
  }
  Write-Output 'All nine isolated restore targets passed schema verification. Targets are retained for manual inspection and cleanup.'
} finally { Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue }
