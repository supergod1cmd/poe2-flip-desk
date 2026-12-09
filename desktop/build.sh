#!/bin/sh
# Builds the Windows installer: ./build.sh 1.0.1
# Needs Node 18+, Python 3 and NSIS (makensis). Works on Windows (Git Bash), macOS and Linux.
set -e
V=${1:-1.0.0}
cd "$(dirname "$0")"
python3 ../web/build.py
python3 make_app.py
npm pkg set version="$V"
npm install --no-audit --no-fund
npx electron-builder --win dir --x64
node set-icon.mjs "dist/win-unpacked/PoE2 Flip Desk.exe" build-icon.ico "$V"
makensis -V2 -DVERSION="$V" installer.nsi
ls -la dist/*.exe
