$ErrorActionPreference = 'Stop'
$rootPath = (Resolve-Path $PSScriptRoot).Path
Set-Location -LiteralPath $rootPath
$statusPath = Join-Path $rootPath 'backend\run\mysql-recovery-status.json'
$recoveryDir = Join-Path $rootPath 'backend\run\mysql-root-recovery'
$serverProcess = $null
$recoveryStarted = $false
function Set-RecoveryStatus([string]$status, [string]$detail = '') {
  $value = @{status=$status;detail=$detail;time=[DateTime]::UtcNow.ToString('o')}
  [IO.File]::WriteAllText($statusPath, ($value | ConvertTo-Json -Compress), [Text.UTF8Encoding]::new($false))
}
try {
  $principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
  if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'This recovery helper needs an elevated administrator token.' }
  $service = Get-Service -Name MySQL80 -ErrorAction Stop
  if ($service.Status -ne 'Running') { throw 'MySQL80 must be running before recovery begins.' }
  $config = 'C:\ProgramData\MySQL\MySQL Server 8.0\my.ini'
  $server = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe'
  $client = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqladmin.exe'
  if (-not (Test-Path $config) -or -not (Test-Path $server) -or -not (Test-Path $client)) { throw 'Expected native MySQL 8.0 installation files were not found.' }
  $null = New-Item -ItemType Directory -Force -Path $recoveryDir
  $aclArgs = @('/inheritance:r','/grant:r',"$($env:USERDOMAIN)\$($env:USERNAME):(OI)(CI)F",'NT AUTHORITY\SYSTEM:(OI)(CI)F')
  & icacls.exe $recoveryDir @aclArgs | Out-Null
  $randomGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
  $randomBytes = New-Object byte[] 36
  $randomGenerator.GetBytes($randomBytes)
  $randomGenerator.Dispose()
  $rootPassword = [BitConverter]::ToString($randomBytes).Replace('-', '')
  $initPath = Join-Path $recoveryDir 'init.sql'
  [IO.File]::WriteAllText($initPath, "ALTER USER 'root'@'localhost' IDENTIFIED BY '$rootPassword';`r`nFLUSH PRIVILEGES;`r`n", [Text.ASCIIEncoding]::new())
  Set-RecoveryStatus 'stopping_mysql'
  Stop-Service -Name MySQL80
  (Get-Service -Name MySQL80).WaitForStatus('Stopped', [TimeSpan]::FromSeconds(30))
  $stdoutPath = Join-Path $recoveryDir 'mysqld.out.log'
  $stderrPath = Join-Path $recoveryDir 'mysqld.err.log'
  $args = @("--defaults-file=`"$config`"", "--init-file=`"$initPath`"", '--console')
  $serverProcess = Start-Process -FilePath $server -ArgumentList $args -WorkingDirectory 'C:\Program Files\MySQL\MySQL Server 8.0\bin' -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
  $recoveryStarted = $true
  Set-RecoveryStatus 'starting_recovery_server'
  $connected = $false
  for ($attempt = 0; $attempt -lt 60; $attempt++) {
    if ($serverProcess.HasExited) { throw "Recovery MySQL exited early. $((Get-Content $stderrPath -Raw -ErrorAction SilentlyContinue))" }
    $tcp = [Net.Sockets.TcpClient]::new()
    try { $task = $tcp.ConnectAsync('127.0.0.1',3306); if ($task.Wait(500) -and $tcp.Connected) { $connected = $true; break } }
    catch {} finally { $tcp.Dispose() }
    Start-Sleep -Milliseconds 500
  }
  if (-not $connected) { throw 'Recovery MySQL did not open its TCP port.' }
  $env:KLL_DB_ADMIN_USER = 'root'
  $env:KLL_DB_ADMIN_PASSWORD = $rootPassword
  Set-RecoveryStatus 'provisioning_kll_databases'
  & node (Join-Path $rootPath 'backend\scripts\provision-mysql.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'Native MySQL account provisioning failed.' }
  $envFile = Join-Path $rootPath 'backend\.env'
  $envText = [IO.File]::ReadAllText($envFile)
  $envText = [regex]::Replace($envText, '^KLL_DB_ADMIN_USER=.*$', 'KLL_DB_ADMIN_USER=root', [Text.RegularExpressions.RegexOptions]::Multiline)
  $envText = [regex]::Replace($envText, '^KLL_DB_ADMIN_PASSWORD=.*$', "KLL_DB_ADMIN_PASSWORD=$rootPassword", [Text.RegularExpressions.RegexOptions]::Multiline)
  [IO.File]::WriteAllText($envFile, $envText, [Text.UTF8Encoding]::new($false))
  $env:MYSQL_PWD = $rootPassword
  & $client --protocol=tcp --host=127.0.0.1 --port=3306 --user=root shutdown
  Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
  if ($serverProcess -and -not $serverProcess.WaitForExit(15000)) { Stop-Process -Id $serverProcess.Id -Force }
  $recoveryStarted = $false
  Set-RecoveryStatus 'starting_windows_service'
  Start-Service -Name MySQL80
  (Get-Service -Name MySQL80).WaitForStatus('Running', [TimeSpan]::FromSeconds(30))
  & node (Join-Path $rootPath 'backend\scripts\verify-mysql.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'MySQL account verification after service restart failed.' }
  Set-RecoveryStatus 'complete' 'Native MySQL restarted; KLL runtime and migration accounts connected to all nine KLL databases.'
} catch {
  Set-RecoveryStatus 'failed' $_.Exception.Message
  if ($recoveryStarted -and $serverProcess -and -not $serverProcess.HasExited) { try { Stop-Process -Id $serverProcess.Id -Force } catch {} }
  $service = Get-Service -Name MySQL80 -ErrorAction SilentlyContinue
  if ($service -and $service.Status -ne 'Running') { try { Start-Service MySQL80 } catch {} }
  exit 1
} finally {
  Remove-Item Env:KLL_DB_ADMIN_USER, Env:KLL_DB_ADMIN_PASSWORD, Env:MYSQL_PWD -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath (Join-Path $recoveryDir 'init.sql') -Force -ErrorAction SilentlyContinue
}
