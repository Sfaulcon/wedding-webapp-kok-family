# Build + upload + deploy to your Linux server (PM2 + nginx).
# First time: copy deploy.config.example.json -> deploy.config.json and fill in values.
# Run from project root:  .\deploy.ps1
# Options:  .\deploy.ps1 -SkipBuild   (reuse existing zip)

param(
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
Set-Location $root

$configPath = Join-Path $root "deploy.config.json"
$examplePath = Join-Path $root "deploy.config.example.json"

if (-not (Test-Path $configPath)) {
  Write-Host "Missing deploy.config.json" -ForegroundColor Red
  Write-Host "Copy deploy.config.example.json to deploy.config.json and set your server details." -ForegroundColor Yellow
  exit 1
}

$config = Get-Content $configPath -Raw | ConvertFrom-Json

foreach ($key in @("ApiUrl", "SshHost", "SshUser", "RemotePath", "RemoteZipPath")) {
  if (-not $config.$key -or $config.$key -match "YOUR_") {
    Write-Host "Set '$key' in deploy.config.json before deploying." -ForegroundColor Red
    exit 1
  }
}

$zipName = "francoisandkaitlyn-upload.zip"
$localZip = Join-Path $root "release\$zipName"

if (-not $SkipBuild) {
  Write-Host "Building release..." -ForegroundColor Cyan
  & (Join-Path $root "release.ps1") -ApiUrl $config.ApiUrl
} elseif (-not (Test-Path $localZip)) {
  throw "No zip at $localZip - run without -SkipBuild first."
}

$sshPort = if ($config.SshPort) { $config.SshPort } else { 22 }
$sshTarget = "$($config.SshUser)@$($config.SshHost)"
$sshArgs = @("-p", $sshPort, "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new")
$scpArgs = @("-P", $sshPort, "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new")

if ($config.SshKeyPath -and (Test-Path $config.SshKeyPath)) {
  $sshArgs += @("-i", $config.SshKeyPath)
  $scpArgs += @("-i", $config.SshKeyPath)
}

$remoteScript = Join-Path $root "scripts\server-deploy.sh"
if (-not (Test-Path $remoteScript)) {
  throw "Missing scripts/server-deploy.sh"
}

Write-Host "Uploading zip to $($config.SshHost)..." -ForegroundColor Cyan
& scp @scpArgs $localZip "${sshTarget}:$($config.RemoteZipPath)"

Write-Host "Uploading deploy script..." -ForegroundColor Cyan
$remoteDeployScript = "$($config.RemotePath)/server-deploy.sh"
# Upload with Unix line endings (CRLF breaks bash on Linux)
$lfScript = Join-Path $env:TEMP "server-deploy-lf.sh"
$scriptText = [System.IO.File]::ReadAllText($remoteScript) -replace "`r`n", "`n" -replace "`r", "`n"
[System.IO.File]::WriteAllText($lfScript, $scriptText, [System.Text.UTF8Encoding]::new($false))
& scp @scpArgs $lfScript "${sshTarget}:$remoteDeployScript"
Remove-Item $lfScript -Force -ErrorAction SilentlyContinue

Write-Host "Running deploy on server..." -ForegroundColor Cyan
$wwwPath = if ($config.WwwPath) { $config.WwwPath } else { "$($config.RemotePath)/www" }
$apiPath = if ($config.ApiPath) { $config.ApiPath } else { "$($config.RemotePath)/api" }
$remoteCmd = "sed -i 's/\r$//' '$remoteDeployScript'; chmod +x '$remoteDeployScript'; bash '$remoteDeployScript' '$($config.RemoteZipPath)' '$($config.RemotePath)' '$wwwPath' '$apiPath'"
& ssh @sshArgs $sshTarget $remoteCmd
if ($LASTEXITCODE -ne 0) {
  throw "Server deploy failed (exit code $LASTEXITCODE). Check output above."
}

Write-Host ""
Write-Host "Deploy complete." -ForegroundColor Green
Write-Host "Site: https://$($config.SiteDomain)" -ForegroundColor Green
Write-Host "API:  $($config.ApiUrl)" -ForegroundColor Green
