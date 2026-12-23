param([string]$Service)
$ErrorActionPreference = 'Stop'
$rootPath = (Resolve-Path $PSScriptRoot).Path
$pidPath = Join-Path $rootPath 'backend\run\supervisor.pid'
if (-not (Test-Path -LiteralPath $pidPath)) { & (Join-Path $rootPath 'start-all-services.ps1'); exit $LASTEXITCODE }
if ($Service) {
  $allowed = @('gateway','identity','enquiry','loan','emi','content','faq','feedback','partners','media')
  if ($Service -notin $allowed) { throw "Unknown service '$Service'." }
  [IO.File]::WriteAllText((Join-Path $rootPath 'backend\run\control.json'), (@{action='restart';service=$Service} | ConvertTo-Json -Compress), [Text.UTF8Encoding]::new($false))
  Start-Sleep -Seconds 2
  Write-Output "Restarted service $Service under the supervisor."
} else {
  & (Join-Path $rootPath 'stop-all-services.ps1')
  & (Join-Path $rootPath 'start-all-services.ps1')
}
