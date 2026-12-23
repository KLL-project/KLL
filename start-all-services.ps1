param([switch]$Build)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'start-spring-services.ps1') -Build:$Build
