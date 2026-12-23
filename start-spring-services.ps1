param([switch]$Build)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path
$toolRoot = Join-Path $env:LOCALAPPDATA 'KLL-DevTools'
$java = Join-Path $toolRoot 'jdk-21\bin\java.exe'
$envFile = Join-Path $root 'backend\.env'
$runDir = Join-Path $root 'backend\spring-backend\run'
$logDir = Join-Path $root 'backend\spring-backend\logs'
if (-not (Test-Path $java)) { throw 'Portable Java 21 is missing.' }
if (-not (Test-Path $envFile)) { throw 'backend/.env is missing; existing MySQL credentials are required for shadow services.' }
if ($Build) { & (Join-Path $root 'build-all-services.ps1'); if ($LASTEXITCODE -ne 0) { throw 'Java build failed.' } }
$lines = Get-Content -LiteralPath $envFile
$vars = @{}
foreach ($line in $lines) { if ($line -match '^([A-Z0-9_]+)=(.*)$') { $vars[$Matches[1]] = $Matches[2] } }
$names = @('identity','enquiry','loan','emi','content','faq','feedback','partner','media','gateway')
$databases = @{identity='kll_identity_db';enquiry='kll_enquiry_db';loan='kll_loan_db';emi='kll_calculator_db';content='kll_content_db';faq='kll_faq_db';feedback='kll_feedback_db';partner='kll_partner_db';media='kll_media_db'}
$entries = [System.Collections.Generic.List[object]]::new()
New-Item -ItemType Directory -Force -Path $runDir,$logDir | Out-Null
foreach ($name in $names) {
  $port = if ($name -eq 'gateway') {5100} else {switch($name){identity{5101}enquiry{5102}loan{5103}emi{5104}content{5105}faq{5106}feedback{5107}partner{5108}media{5109}}}
  $jar = Join-Path $root "backend\spring-backend\$name\target\kll-$name-service-1.0.0-SNAPSHOT.jar"
  if (-not (Test-Path $jar)) { throw "Build artifact is missing: backend\spring-backend\$name\target" }
  $already = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  if ($already) { throw "Shadow port $port is already in use; no process was stopped." }
  $dbEnv = $null
  if ($name -ne 'gateway') {
    $db = $databases[$name]; $key = $db.ToUpperInvariant() + '_DATABASE_URL'
    $urlText = $vars[$key]
    if (-not $urlText) { throw "backend/.env has no $key value." }
    $uri = [Uri]$urlText
    $authParts = $uri.UserInfo.Split(':',2)
    if ($authParts.Count -ne 2) { throw "$key is not a usable MySQL URL." }
    $dbEnv = @{ url="jdbc:mysql://$($uri.Host):$($uri.Port)$($uri.AbsolutePath)?useSSL=false&allowPublicKeyRetrieval=true"; user=[Uri]::UnescapeDataString($authParts[0]); password=[Uri]::UnescapeDataString($authParts[1]) }
    $prefix = $db.ToUpperInvariant()
    [Environment]::SetEnvironmentVariable("${prefix}_JDBC_URL",$dbEnv.url,'Process')
    [Environment]::SetEnvironmentVariable("${prefix}_USER",$dbEnv.user,'Process')
    [Environment]::SetEnvironmentVariable("${prefix}_PASSWORD",$dbEnv.password,'Process')
  }
  if ($name -in @('faq','identity','enquiry','content','feedback','partner') -and $vars['JWT_ACCESS_SECRET']) { [Environment]::SetEnvironmentVariable('KLL_JWT_ACCESS_SECRET',$vars['JWT_ACCESS_SECRET'],'Process') }
  if ($name -eq 'media') { $mediaStorage = if ($vars['KLL_MEDIA_STORAGE_DIR']) { $vars['KLL_MEDIA_STORAGE_DIR'] } else { Join-Path $root 'backend\uploads' }; [Environment]::SetEnvironmentVariable('KLL_MEDIA_STORAGE_DIR',$mediaStorage,'Process'); if ($vars['JWT_ACCESS_SECRET']) { [Environment]::SetEnvironmentVariable('KLL_JWT_ACCESS_SECRET',$vars['JWT_ACCESS_SECRET'],'Process') } }
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $stdout = Join-Path $logDir "$name-$stamp.out.log"; $stderr = Join-Path $logDir "$name-$stamp.err.log"
  try {
    $process = Start-Process -FilePath $java -ArgumentList @('-jar',"`"$jar`"") -WorkingDirectory (Split-Path $jar) -RedirectStandardOutput $stdout -RedirectStandardError $stderr -WindowStyle Hidden -PassThru
  } finally {
    if ($name -ne 'gateway') { [Environment]::SetEnvironmentVariable("${prefix}_JDBC_URL",$null,'Process'); [Environment]::SetEnvironmentVariable("${prefix}_USER",$null,'Process'); [Environment]::SetEnvironmentVariable("${prefix}_PASSWORD",$null,'Process') }
    if ($name -in @('faq','identity','enquiry','content','feedback','partner')) { [Environment]::SetEnvironmentVariable('KLL_JWT_ACCESS_SECRET',$null,'Process') }
    if ($name -eq 'media') { [Environment]::SetEnvironmentVariable('KLL_MEDIA_STORAGE_DIR',$null,'Process'); [Environment]::SetEnvironmentVariable('KLL_JWT_ACCESS_SECRET',$null,'Process') }
  }
  $null = $entries.Add([pscustomobject]@{service=$name;port=$port;pid=$process.Id;jar=$jar;startedAt=(Get-Date).ToUniversalTime().ToString('o')})
}
$json = ConvertTo-Json -InputObject $entries.ToArray() -Depth 4
Set-Content -LiteralPath (Join-Path $runDir 'spring-services.json') -Value $json -Encoding utf8
$deadline = (Get-Date).AddSeconds(180)
while ((Get-Date) -lt $deadline) {
  $live = 0
  foreach ($entry in $entries) { try { $null = Invoke-RestMethod "http://127.0.0.1:$($entry.port)/actuator/health/readiness" -TimeoutSec 2; $live++ } catch {} }
  if ($live -eq $entries.Count) { break }
  Start-Sleep -Seconds 2
}
& (Join-Path $root 'health-check-spring.ps1')
