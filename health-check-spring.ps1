$ErrorActionPreference = 'Stop'
$entries = @(@{service='gateway';port=5100},@{service='identity';port=5101},@{service='enquiry';port=5102},@{service='loan';port=5103},@{service='emi';port=5104},@{service='content';port=5105},@{service='faq';port=5106},@{service='feedback';port=5107},@{service='partner';port=5108},@{service='media';port=5109})
$results = foreach ($entry in $entries) {
  try { $health=Invoke-RestMethod "http://127.0.0.1:$($entry.port)/actuator/health/readiness" -TimeoutSec 4; [pscustomobject]@{service=$entry.service;port=$entry.port;status=$health.status} }
  catch { [pscustomobject]@{service=$entry.service;port=$entry.port;status='DOWN'} }
}
$results | Format-Table -AutoSize
if (@($results | Where-Object status -ne 'UP').Count) { throw 'One or more Spring shadow services are not ready. Check backend/spring-backend/logs.' }
