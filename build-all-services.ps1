$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path
$javaHome = Join-Path $env:LOCALAPPDATA 'KLL-DevTools\jdk-21'
$maven = Join-Path $env:LOCALAPPDATA 'KLL-DevTools\maven\bin\mvn.cmd'
if (-not (Test-Path (Join-Path $javaHome 'bin\java.exe'))) { throw 'Portable Java 21 is missing under the user profile.' }
if (-not (Test-Path $maven)) { throw 'Portable Maven is missing under the user profile.' }
$env:JAVA_HOME = $javaHome
$env:Path = "$javaHome\bin;$env:Path"
Push-Location $root
try { & $maven -f backend\spring-backend\pom.xml clean verify; if ($LASTEXITCODE -ne 0) { throw "Maven build/tests failed with exit code $LASTEXITCODE." } }
finally { Pop-Location }
