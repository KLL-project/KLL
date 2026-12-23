param([switch]$Build)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path
$toolRoot = Join-Path $env:LOCALAPPDATA 'KLL-DevTools'
$javaHome = Join-Path $toolRoot 'jdk-21'
$maven = Join-Path $toolRoot 'maven\bin\mvn.cmd'
$java = Join-Path $javaHome 'bin\java.exe'
if (-not (Test-Path $java)) { throw 'Portable Java 21 is missing.' }
if (-not (Test-Path $maven)) { throw 'Portable Maven is missing.' }
$env:JAVA_HOME = $javaHome
$env:Path = "$javaHome\bin;$env:Path"
if ($Build) { & $maven -f (Join-Path $root 'backend\spring-backend\pom.xml') -DskipTests package; if ($LASTEXITCODE -ne 0) { throw 'Spring Boot build failed.' } }
$envFile = Join-Path $root 'backend\.env'
if (-not (Test-Path $envFile)) { throw 'backend/.env is missing.' }
$lines = Get-Content $envFile
$vars = @{}
foreach ($line in $lines) { if ($line -match '^([A-Z0-9_]+)=(.*)$') { $vars[$Matches[1]] = $Matches[2] } }
$required = @('MYSQL_APP_USER','MYSQL_APP_PASSWORD','MYSQL_MIGRATION_USER','MYSQL_MIGRATION_PASSWORD','JWT_ACCESS_SECRET')
foreach ($key in $required) { if (-not $vars[$key]) { throw "backend/.env is missing $key." } }
$names = @('identity','enquiry','loan','emi','content','faq','feedback','partner','media','gateway')
$dbNames = @{identity='kll_identity_db';enquiry='kll_enquiry_db';loan='kll_loan_db';emi='kll_calculator_db';content='kll_content_db';faq='kll_faq_db';feedback='kll_feedback_db';partner='kll_partner_db';media='kll_media_db'}
$entries = [System.Collections.Generic.List[object]]::new()
$runDir = Join-Path $root 'backend\spring-backend\run'
$logDir = Join-Path $root 'backend\spring-backend\logs'
New-Item -ItemType Directory -Force -Path $runDir,$logDir | Out-Null
foreach ($name in $names) {
  $port = if ($name -eq 'gateway') { 5100 } else { 5100 + (@('identity','enquiry','loan','emi','content','faq','feedback','partner','media').IndexOf($name) + 1) }
  $jar = Join-Path $root "backend\spring-backend\$name\target\kll-$name-service-1.0.0-SNAPSHOT.jar"
  if (-not (Test-Path $jar)) { throw "Missing Spring artifact $jar. Run start-spring-services.ps1 -Build." }
  if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) { throw "Port $port is already in use; no process was stopped." }
  if ($name -ne 'gateway') {
    $prefix = switch ($name) { 'emi' {'CALCULATOR'} default {$name.ToUpperInvariant()} }
    $db = $dbNames[$name]
    $hostName = if ($vars['MYSQL_HOST']) { $vars['MYSQL_HOST'] } else { '127.0.0.1' }
    $dbPort = if ($vars['MYSQL_PORT']) { $vars['MYSQL_PORT'] } else { '3306' }
    [Environment]::SetEnvironmentVariable("KLL_${prefix}_DB_JDBC_URL", "jdbc:mysql://${hostName}:${dbPort}/${db}?useSSL=false&allowPublicKeyRetrieval=true", 'Process')
    [Environment]::SetEnvironmentVariable("KLL_${prefix}_DB_USER", $vars['MYSQL_APP_USER'], 'Process')
    [Environment]::SetEnvironmentVariable("KLL_${prefix}_DB_PASSWORD", $vars['MYSQL_APP_PASSWORD'], 'Process')
  }
  [Environment]::SetEnvironmentVariable('KLL_MIGRATION_USER', $vars['MYSQL_MIGRATION_USER'], 'Process')
  [Environment]::SetEnvironmentVariable('KLL_MIGRATION_PASSWORD', $vars['MYSQL_MIGRATION_PASSWORD'], 'Process')
  [Environment]::SetEnvironmentVariable('KLL_JWT_ACCESS_SECRET', $vars['JWT_ACCESS_SECRET'], 'Process')
  if ($name -eq 'media') { [Environment]::SetEnvironmentVariable('KLL_MEDIA_STORAGE_DIR', $(if ($vars['KLL_MEDIA_STORAGE_DIR']) {$vars['KLL_MEDIA_STORAGE_DIR']} else {Join-Path $root 'backend\uploads'}), 'Process') }
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $process = Start-Process -FilePath $java -ArgumentList @('-jar', "`"$jar`"") -WorkingDirectory (Split-Path $jar) -RedirectStandardOutput (Join-Path $logDir "$name-$stamp.out.log") -RedirectStandardError (Join-Path $logDir "$name-$stamp.err.log") -WindowStyle Hidden -PassThru
  if ($name -ne 'gateway') { [Environment]::SetEnvironmentVariable("KLL_${prefix}_DB_JDBC_URL",$null,'Process'); [Environment]::SetEnvironmentVariable("KLL_${prefix}_DB_USER",$null,'Process'); [Environment]::SetEnvironmentVariable("KLL_${prefix}_DB_PASSWORD",$null,'Process') }
  [Environment]::SetEnvironmentVariable('KLL_MIGRATION_USER',$null,'Process'); [Environment]::SetEnvironmentVariable('KLL_MIGRATION_PASSWORD',$null,'Process'); [Environment]::SetEnvironmentVariable('KLL_JWT_ACCESS_SECRET',$null,'Process')
  if ($name -eq 'media') { [Environment]::SetEnvironmentVariable('KLL_MEDIA_STORAGE_DIR',$null,'Process') }
  $null = $entries.Add([pscustomobject]@{service=$name;port=$port;pid=$process.Id})
}
$entries | ConvertTo-Json -Depth 3 | Set-Content (Join-Path $runDir 'spring-services.json')
$deadline = (Get-Date).AddSeconds(180)
while ((Get-Date) -lt $deadline) {
  $ready = 0
  foreach ($entry in $entries) { try { Invoke-RestMethod "http://127.0.0.1:$($entry.port)/actuator/health/readiness" -TimeoutSec 2 | Out-Null; $ready++ } catch {} }
  if ($ready -eq $entries.Count) { & (Join-Path $root 'health-check-spring.ps1'); exit $LASTEXITCODE }
  Start-Sleep -Seconds 2
}
throw "Spring readiness timed out. Inspect logs at $logDir."
