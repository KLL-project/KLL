param([string]$ReleaseId = (Get-Date -Format 'yyyyMMdd-HHmmss'))
$ErrorActionPreference = 'Stop'
if ($ReleaseId -notmatch '^[A-Za-z0-9._-]+$') { throw 'ReleaseId may contain only letters, numbers, dot, underscore and hyphen.' }
$root = (Resolve-Path -LiteralPath $PSScriptRoot).Path
$releaseRoot = Join-Path $root 'releases'
$stageRoot = Join-Path $releaseRoot $ReleaseId
$stage = Join-Path $stageRoot 'KLL'
$archive = Join-Path $releaseRoot "KLL-$ReleaseId.zip"
if (Test-Path $stageRoot) { throw "Release staging folder already exists: $stageRoot" }
if (Test-Path $archive) { throw "Release archive already exists: $archive" }

Write-Output 'Building React frontend...'
& npm.cmd --prefix frontend ci
if ($LASTEXITCODE -ne 0) { throw 'React dependency installation failed.' }
& npm.cmd --prefix frontend run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
Write-Output 'Building Spring Boot services...'
& .\build-all-services.ps1
if ($LASTEXITCODE -ne 0) { throw 'Spring Boot build failed.' }

New-Item -ItemType Directory -Force -Path (Join-Path $stage 'frontend\dist'), (Join-Path $stage 'backend\spring-backend') | Out-Null
Get-ChildItem -LiteralPath (Join-Path $root 'frontend\dist') -Force | Copy-Item -Destination (Join-Path $stage 'frontend\dist') -Recurse
Copy-Item -LiteralPath (Join-Path $root 'frontend\package.json') -Destination (Join-Path $stage 'frontend')
Copy-Item -LiteralPath (Join-Path $root 'frontend\package-lock.json') -Destination (Join-Path $stage 'frontend')
foreach ($service in @('gateway','identity','enquiry','loan','emi','content','faq','feedback','partner','media')) {
  $servicePath = Join-Path $root "backend\spring-backend\$service"
  New-Item -ItemType Directory -Force -Path (Join-Path $stage "backend\spring-backend\$service\target") | Out-Null
  $jar = Join-Path $servicePath "target\kll-$service-service-1.0.0-SNAPSHOT.jar"
  if (-not (Test-Path $jar)) { throw "Spring service artifact is missing: $jar" }
  Copy-Item -LiteralPath $jar -Destination (Join-Path $stage "backend\spring-backend\$service\target")
}
Copy-Item -LiteralPath (Join-Path $root 'backend\spring-backend\start-services.sh') -Destination (Join-Path $stage 'backend\spring-backend')
Copy-Item -LiteralPath (Join-Path $root 'backend\.env.example') -Destination (Join-Path $stage 'backend')
Copy-Item -LiteralPath (Join-Path $root 'deployment') -Destination $stage -Recurse
foreach ($file in @('README.md','KLL_DEPLOYMENT_GUIDE.md','KLL_DEPLOYMENT_AND_ROLLBACK.md')) {
  Copy-Item -LiteralPath (Join-Path $root $file) -Destination $stage
}
$manifest = [ordered]@{
  releaseId = $ReleaseId
  preparedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  frontend = 'React + Vite static build'
  backend = 'Java 21 Spring Boot microservices'
  includesEnvironmentSecrets = $false
  includesDatabaseRowsOrBackups = $false
  productionTrafficChanged = $false
}
$manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'RELEASE-MANIFEST.json') -Encoding utf8
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $archive -CompressionLevel Optimal
$hash = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
"SHA256 $hash" | Set-Content -LiteralPath "$archive.sha256" -Encoding ascii
Write-Output "Release package: $archive"
Write-Output "SHA-256: $hash"
