#!/bin/sh
# Builds the Windows installer on Linux or macOS: ./build.sh 1.0.2
# Needs Node 18+ and NSIS (makensis): apt install nsis / brew install makensis
set -e
V=${1:-$(node -p "require('./package.json').version")}
V=$(echo "$V" | sed -E 's/^[vV]\.?//')
cd "$(dirname "$0")"
npm ci --no-audit --no-fund
node make-app.mjs
npm pkg set version="$V"
npx electron-builder --win dir --x64
node set-icon.mjs "dist/win-unpacked/PoE2 Flip Desk.exe" build-icon.ico "$V"
makensis -V2 -DVERSION="$V" installer.nsi
ls -la dist/*.exe
