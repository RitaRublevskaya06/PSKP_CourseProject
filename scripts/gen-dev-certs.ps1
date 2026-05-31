$ErrorActionPreference = "Stop"
$certsDir = (Resolve-Path (Join-Path $PSScriptRoot "..\nginx\certs")).Path
Push-Location $certsDir
try {
  openssl req -x509 -nodes -days 365 -newkey rsa:2048 `
    -keyout key.pem -out cert.pem `
    -subj "/CN=localhost"
  Write-Host "Wrote cert.pem and key.pem in $certsDir"
} finally {
  Pop-Location
}
