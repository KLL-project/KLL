param([switch]$Build)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'restart-spring-services.ps1') -Build:$Build
