#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MACOS_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$MACOS_DIR/.." && pwd)"

APP_NAME="词根拼词"
APP_BUNDLE="${MACOS_DIR}/dist/${APP_NAME}.app"
CONTENTS="${APP_BUNDLE}/Contents"
EXEC_DIR="${CONTENTS}/MacOS"
RESOURCES="${CONTENTS}/Resources"
BACKEND_DIR="${RESOURCES}/backend"

echo "==> 1. Building frontend (React + Tailwind + shadcn/ui)..."
if [ -d "$REPO_ROOT/frontend" ] && command -v npm >/dev/null 2>&1; then
  cd "$REPO_ROOT/frontend"
  [ -d node_modules ] || npm install --no-audit --no-fund
  npm run build
  cp -R dist/* "$REPO_ROOT/web/"
fi

echo "==> 2. Building native Swift macOS shell..."
cd "$MACOS_DIR"
swift build -c release --disable-sandbox

echo "==> 3. Creating .app bundle structure..."
rm -rf "$APP_BUNDLE"
mkdir -p "$EXEC_DIR" "$BACKEND_DIR"

cp "$MACOS_DIR/.build/release/EngWordsMac" "$EXEC_DIR/EngWordsMac"
chmod +x "$EXEC_DIR/EngWordsMac"

echo "==> 4. Bundling Python engine, dictionary, and frontend..."
cp "$REPO_ROOT/server.py" "$BACKEND_DIR/"
cp -R "$REPO_ROOT/app" "$BACKEND_DIR/app"
cp -R "$REPO_ROOT/words" "$BACKEND_DIR/words"
cp -R "$REPO_ROOT/web" "$BACKEND_DIR/web"

echo "==> 5. Generating AppIcon.icns..."
ICON_PNG="/tmp/engwords_icon_1024.png"
rm -f "$ICON_PNG"
swift "$MACOS_DIR/scripts/make_icon.swift" "$ICON_PNG"
python3 -c "
import struct, pathlib
png = pathlib.Path('$ICON_PNG').read_bytes()
chunk = b'ic10' + struct.pack('>I', len(png) + 8) + png
icns = b'icns' + struct.pack('>I', len(chunk) + 8) + chunk
pathlib.Path('$RESOURCES/AppIcon.icns').write_bytes(icns)
"
rm -f "$ICON_PNG"

echo "==> 6. Writing Info.plist..."
cat > "$CONTENTS/Info.plist" << 'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key>
    <string>zh_CN</string>
    <key>CFBundleDisplayName</key>
    <string>词根拼词</string>
    <key>CFBundleExecutable</key>
    <string>EngWordsMac</string>
    <key>CFBundleIconFile</key>
    <string>AppIcon</string>
    <key>CFBundleIdentifier</key>
    <string>com.local.engwords.mac</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleName</key>
    <string>词根拼词</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>2.0.0</string>
    <key>CFBundleVersion</key>
    <string>2</string>
    <key>LSMinimumSystemVersion</key>
    <string>13.0</string>
    <key>NSHighResolutionCapable</key>
    <true/>
    <key>NSAppTransportSecurity</key>
    <dict>
        <key>NSAllowsLocalNetworking</key>
        <true/>
    </dict>
</dict>
</plist>
PLIST

echo "==> 7. Ad-hoc signing app bundle..."
codesign --force --deep --sign - "$APP_BUNDLE" >/dev/null 2>&1 || true

echo "==> Done! App bundle created at: $APP_BUNDLE"
du -sh "$APP_BUNDLE"
