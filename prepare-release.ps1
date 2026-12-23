param([string]$ReleaseId = (Get-Date -Format 'yyyyMMdd-HHmmss'))
$ErrorActionPreference = 'Stop'
if ($ReleaseId -notmatch '^[A-Za-z0-9._-]+$') { throw 'ReleaseId may contain only letters, numbers, dot, underscore and hyphen.' }
$root = (Resolve-Path -LiteralPath $PSScriptRoot).Path
$releaseRoot = Join-Path $root 'releases'
$stageRoot = Join-Path $releaseRoot $ReleaseId
$stage = Join-Path $stageRoot 'KLL'
$archive = Join-Path $releaseRoot "KLL-$ReleaseId.zip"
if (Test-Path -LiteralPath $stageRoot) { throw "Release staging folder already exists: $stageRoot" }
if (Test-Path -LiteralPath $archive) { throw "Release archive already exists: $archive" }

Write-Output 'Building static frontend...'
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
Write-Output 'Building Node API services and Prisma clients...'
& npm.cmd run backend:node-build
if ($LASTEXITCODE -ne 0) { throw 'Node backend build failed.' }
Write-Output 'Checking local runtime configuration and MySQL read connectivity...'
& npm.cmd run start:check
if ($LASTEXITCODE -ne 0) { throw 'Environment or MySQL preflight failed; no archive was created.' }

$required = @(
  'frontend\dist\index.html', 'backend\dist\services\gateway.js',
  'backend\generated\kll_identity_db', 'backend\generated\kll_faq_db',
  'backend\package.json', 'backend\package-lock.json', 'backend\.env.example'
)
foreach ($relative in $required) {
  if (-not (Test-Path -LiteralPath (Join-Path $root $relative))) { throw "Required build output is missing: $relative" }
}

New-Item -ItemType Directory -Force -Path $stage | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $stage 'frontend'), (Join-Path $stage 'backend') | Out-Null
Copy-Item -LiteralPath (Join-Path $root 'frontend\dist') -Destination (Join-Path $stage 'frontend\dist') -Recurse
Copy-Item -LiteralPath (Join-Path $root 'backend\dist') -Destination (Join-Path $stage 'backend\dist') -Recurse
Copy-Item -LiteralPath (Join-Path $root 'backend\generated') -Destination (Join-Path $stage 'backend\generated') -Recurse
Copy-Item -LiteralPath (Join-Path $root 'backend\package.json') -Destination (Join-Path $stage 'backend\package.json')
Copy-Item -LiteralPath (Join-Path $root 'backend\package-lock.json') -Destination (Join-Path $stage 'backend\package-lock.json')
Copy-Item -LiteralPath (Join-Path $root 'backend\.env.example') -Destination (Join-Path $stage 'backend\.env.example')
Copy-Item -LiteralPath (Join-Path $root 'package.json') -Destination (Join-Path $stage 'package.json')
foreach ($file in @('README.md','KLL_DEPLOYMENT_GUIDE.md','KLL_DEPLOYMENT_AND_ROLLBACK.md','KLL_API_DOCUMENTATION.md','KLL_SECURITY_REVIEW.md','KLL_TEST_REPORT.md','start-all-services.ps1','stop-all-services.ps1','restart-all-services.ps1','health-check.ps1')) {
  $path = Join-Path $root $file
  if (Test-Path -LiteralPath $path) { Copy-Item -LiteralPath $path -Destination (Join-Path $stage $file) }
}
Copy-Item -LiteralPath (Join-Path $root 'deployment') -Destination $stage -Recurse

$manifest = [ordered]@{
  releaseId = $ReleaseId
  preparedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  frontend = 'static vanilla JavaScript/HTML/CSS'
  api = 'Node.js/TypeScript services'
  includesLocalEnvironment = $false
  includesDatabaseRowsOrBackups = $false
  includesUploads = $false
  productionTrafficChanged = $false
}
$manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'RELEASE-MANIFEST.json') -Encoding utf8
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $archive -CompressionLevel Optimal
$hash = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
"SHA256 $hash" | Set-Content -LiteralPath "$archive.sha256" -Encoding ascii
Write-Output "Staging archive created: $archive"
Write-Output "SHA-256: $hash"
