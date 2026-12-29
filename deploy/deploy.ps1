param(
  [Parameter(Mandatory = $true)]
  [string]$Server,          # e.g. root@47.xxx.xxx.xxx
  [int]$Port = 22,
  [string]$RemoteDir = "/opt/kuilab",
  [switch]$UploadEnv        # Pass -UploadEnv on first deploy to sync .env.local securely
)

$ErrorActionPreference = "Stop"
$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectDir

Write-Host "==> [1/4] Building production bundle..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build failed" }

$StageDir = Join-Path $env:TEMP ("kuilab-release-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
$Archive = "$StageDir.tar.gz"
New-Item -ItemType Directory -Path $StageDir -Force | Out-Null

try {
  Write-Host "==> [2/4] Staging zero-dependency Node runtime package..." -ForegroundColor Cyan
  # server.mjs uses only Node built-in modules + api/ + shared/ + dist/ (no node_modules needed on server!)
  Copy-Item -Recurse -Force "dist" (Join-Path $StageDir "dist")
  Copy-Item -Recurse -Force "api" (Join-Path $StageDir "api")
  Copy-Item -Recurse -Force "shared" (Join-Path $StageDir "shared")
  Copy-Item -Recurse -Force "deploy" (Join-Path $StageDir "deploy")
  Copy-Item -Force "server.mjs", "package.json", ".env.example" $StageDir

  # Convert setup-server.sh line endings to LF for Linux bash
  $shPath = Join-Path $StageDir "deploy\setup-server.sh"
  $shContent = (Get-Content -Raw $shPath) -replace "`r`n", "`n"
  [System.IO.File]::WriteAllText($shPath, $shContent, [System.Text.UTF8Encoding]::new($false))

  tar -czf $Archive -C $StageDir .
  if ($LASTEXITCODE -ne 0) { throw "tar failed" }

  Write-Host "==> [3/4] Uploading release package to ${Server}:${RemoteDir}..." -ForegroundColor Cyan
  ssh -p $Port $Server "mkdir -p $RemoteDir"
  scp -P $Port $Archive "${Server}:/tmp/kuilab-release.tar.gz"

  if ($UploadEnv -and (Test-Path ".env.local")) {
    Write-Host "==> Uploading .env.local securely..." -ForegroundColor Yellow
    scp -P $Port ".env.local" "${Server}:${RemoteDir}/.env.local"
    ssh -p $Port $Server "chmod 600 ${RemoteDir}/.env.local"
  }

  Write-Host "==> [4/4] Extracting and restarting service on server..." -ForegroundColor Cyan
  ssh -p $Port $Server "tar -xzf /tmp/kuilab-release.tar.gz -C $RemoteDir && rm -f /tmp/kuilab-release.tar.gz && chmod +x $RemoteDir/deploy/setup-server.sh && $RemoteDir/deploy/setup-server.sh"
  Write-Host "==> Deploy succeeded!" -ForegroundColor Green
}
finally {
  if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
  if (Test-Path $Archive) { Remove-Item -Force $Archive }
}
