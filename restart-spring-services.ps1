param([switch]$Build)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'stop-spring-services.ps1')
& (Join-Path $PSScriptRoot 'start-spring-services.ps1') -Build:$Build
