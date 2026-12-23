$ErrorActionPreference = 'Stop'
$ports = @{gateway=5000;identity=5001;enquiry=5002;loan=5003;emi=5004;content=5005;faq=5006;feedback=5007;partners=5008;media=5009}
$results = foreach ($entry in $ports.GetEnumerator()) {
  try { $body = Invoke-RestMethod -Uri "http://127.0.0.1:$($entry.Value)/ready" -TimeoutSec 3; [pscustomobject]@{service=$entry.Key;port=$entry.Value;ready=$body.ready} }
  catch { [pscustomobject]@{service=$entry.Key;port=$entry.Value;ready=$false} }
}
$results | Format-Table -AutoSize
if ($results.Where({ -not $_.ready }).Count) { throw 'One or more services are not ready. Check backend/logs.' }
$gateway = Invoke-RestMethod http://127.0.0.1:5000/api/v1/health -TimeoutSec 5
Write-Output "Gateway health: $($gateway.services.Count) services responding."
