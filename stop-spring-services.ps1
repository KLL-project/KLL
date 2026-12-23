$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path
$escapedRoot = [regex]::Escape($root)
$pattern = "$escapedRoot\\backend\\spring-backend\\(gateway|identity|enquiry|loan|emi|content|faq|feedback|partner|media)\\target\\kll-[a-z]+-service-1\.0\.0-SNAPSHOT\.jar"
$processes = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'java.exe' -and $_.CommandLine -match $pattern })
foreach ($proc in $processes) { Stop-Process -Id ([int]$proc.ProcessId) -ErrorAction Stop }
$state = Join-Path $root 'backend\spring-backend\run\spring-services.json'
if (Test-Path $state) { Remove-Item -LiteralPath $state -Force }
Write-Output "Stopped $($processes.Count) Java processes running a KLL Spring service jar under this workspace."
