# Builds backend + frontend and creates one zip: release\francoisandkaitlyn-upload.zip
# Run from project root:  .\release.ps1
# Optional:  .\release.ps1 -ApiUrl "https://api.yourdomain.com"

param(
  [string]$ApiUrl = "https://api.francoisandkaitlyn.co.za"
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
Set-Location $root

$zipName = "francoisandkaitlyn-upload.zip"
$staging = Join-Path $root "release\staging"
$outZip = Join-Path $root "release\$zipName"

Remove-Item $staging -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $outZip -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $staging -Force | Out-Null

$apiOut = Join-Path $staging "api"
$wwwOut = Join-Path $staging "www"
New-Item -ItemType Directory -Path $apiOut -Force | Out-Null
New-Item -ItemType Directory -Path $wwwOut -Force | Out-Null

Write-Host "Building backend..." -ForegroundColor Cyan
Push-Location (Join-Path $root "backend")
npm install
npm run build
if (-not (Test-Path "dist\index.js")) { throw "Backend build failed: dist\index.js missing" }
Pop-Location

Write-Host "Building frontend ($ApiUrl)..." -ForegroundColor Cyan
Push-Location (Join-Path $root "kait-wedding-webapp-v1")
$env:VITE_API_URL = $ApiUrl
npm install
npm run build
if (-not (Test-Path "dist\index.html")) { throw "Frontend build failed" }
Pop-Location

Write-Host "Assembling package..." -ForegroundColor Cyan
Copy-Item -Path (Join-Path $root "backend\dist") -Destination (Join-Path $apiOut "dist") -Recurse -Force
Copy-Item -Path (Join-Path $root "backend\package.json") -Destination $apiOut -Force
Copy-Item -Path (Join-Path $root "backend\package-lock.json") -Destination $apiOut -Force
Copy-Item -Path (Join-Path $root "backend\.env.example") -Destination $apiOut -Force
Copy-Item -Path (Join-Path $root "backend\ecosystem.config.cjs") -Destination $apiOut -Force

$dataSrc = Join-Path $root "backend\data"
$dataOut = Join-Path $apiOut "data"
if (Test-Path $dataSrc) {
  New-Item -ItemType Directory -Path $dataOut -Force | Out-Null
  # Seed sheet-cache files only; never ship live guest submissions from your dev machine
  $excludeLive = @("rsvps.json", "rsvp_log.json")
  Get-ChildItem $dataSrc -File | Where-Object { $excludeLive -notcontains $_.Name } | ForEach-Object {
    Copy-Item $_.FullName -Destination $dataOut -Force
  }
}

$credOut = Join-Path $apiOut "credentials"
New-Item -ItemType Directory -Path $credOut -Force | Out-Null
Set-Content -Path (Join-Path $credOut "PUT_GOOGLE_KEY_HERE.txt") -Value "Replace this file with google-key.json from Google Cloud (service account)." -Encoding UTF8

Copy-Item -Path (Join-Path $root "kait-wedding-webapp-v1\dist\*") -Destination $wwwOut -Recurse -Force
Copy-Item -Path (Join-Path $root "scripts\server-deploy.sh") -Destination $staging -Force

$install = @"
Wedding site - upload package
=============================

Unzip on your Linux server, then run:

  bash server-deploy.sh francoisandkaitlyn-upload.zip /var/www/francoisandkaitlyn

Or from your PC (after deploy.config.json is set):  .\deploy.ps1

First-time server setup: see DEPLOY.md (nginx + PM2).
"@
Set-Content -Path (Join-Path $staging "INSTALL.txt") -Value $install -Encoding UTF8

# Use tar (not Compress-Archive) so zip paths use forward slashes for Linux unzip.
$outZipFull = (Resolve-Path (Join-Path $root "release")).Path + "\$zipName"
if (Test-Path $outZipFull) { Remove-Item $outZipFull -Force }
Push-Location $staging
& tar -a -cf $outZipFull *
if ($LASTEXITCODE -ne 0) { throw "Failed to create zip at $outZipFull" }
Pop-Location
Remove-Item $staging -Recurse -Force

Write-Host ""
Write-Host "Done: $outZip" -ForegroundColor Green
Write-Host "Deploy: .\deploy.ps1   (after configuring deploy.config.json)" -ForegroundColor Green
Write-Host ""
