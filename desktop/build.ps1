# Builds the Windows installer on Windows.
#   powershell -ExecutionPolicy Bypass -File desktop\build.ps1 -Version 1.0.2
# Needs Node.js 18+, Python 3 and NSIS 3 (makensis). See README.md -> "Building on Windows".
param([string]$Version = '')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Step([string]$What, [scriptblock]$Do) {
  Write-Host "==> $What" -ForegroundColor Cyan
  & $Do
  if ($LASTEXITCODE -ne 0) { throw "$What failed (exit code $LASTEXITCODE)" }
}

function Find-Python {
  # 'py' is the official launcher; 'python' may be the Microsoft Store stub, so test it.
  foreach ($c in @('py', 'python', 'python3')) {
    $g = Get-Command $c -ErrorAction SilentlyContinue
    if ($g) {
      & $g.Source -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" 2>$null
      if ($LASTEXITCODE -eq 0) { return $g.Source }
    }
  }
  throw 'Python 3 was not found. Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH") or: winget install Python.Python.3.12'
}

function Find-Makensis {
  $g = Get-Command makensis -ErrorAction SilentlyContinue
  if ($g) { return $g.Source }
  foreach ($p in @("${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe")) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  throw 'NSIS was not found. Install it from https://nsis.sourceforge.io/Download or: winget install NSIS.NSIS'
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js was not found. Install the LTS version from https://nodejs.org or: winget install OpenJS.NodeJS.LTS'
}
$py = Find-Python
$nsis = Find-Makensis
if (-not $Version) { $Version = (Get-Content package.json -Raw | ConvertFrom-Json).version }
$Version = $Version -replace '^[vV]\.?', ''
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "Version must look like 1.2.3 (got '$Version')" }
Write-Host "Building PoE2 Flip Desk $Version" -ForegroundColor Green

Invoke-Step 'Build the web app'           { & $py ..\web\build.py }
Invoke-Step 'Copy it into the desktop app' { & $py make_app.py }
if (Test-Path package-lock.json) {
  Invoke-Step 'Install dependencies (npm ci)' { npm ci --no-audit --no-fund }
} else {
  Invoke-Step 'Install dependencies' { npm install --no-audit --no-fund }
}
Invoke-Step 'Set the version'             { npm pkg set "version=$Version" }
Invoke-Step 'Package the Electron app'     { npx electron-builder --win dir --x64 }
Invoke-Step 'Set the icon and version info' { node set-icon.mjs "dist\win-unpacked\PoE2 Flip Desk.exe" build-icon.ico $Version }
Invoke-Step 'Build the installer (NSIS)'   { & $nsis -V2 "-DVERSION=$Version" installer.nsi }

$out = Join-Path $PSScriptRoot "dist\PoE2 Flip Desk Setup $Version.exe"
if (-not (Test-Path $out)) { throw "Installer not found at $out" }
Write-Host "Done: $out" -ForegroundColor Green
