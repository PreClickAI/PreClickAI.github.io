#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/macos
app="build/macos/VexScan.app"
mkdir -p "$app/Contents/MacOS"
for arch in arm64 x86_64; do
  xcrun swiftc -parse-as-library -O -target "$arch-apple-macos13.0" macos/VexScan.swift -o "build/macos-$arch"
done
lipo -create build/macos-arm64 build/macos-x86_64 -output "$app/Contents/MacOS/VexScan"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>VexScan</string>
<key>CFBundleIdentifier</key><string>ai.preclick.desktop</string>
<key>CFBundleName</key><string>VexScan</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
</dict></plist>
PLIST
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
lipo -verify_arch arm64 x86_64 "$app/Contents/MacOS/VexScan"
ln -sfn /Applications build/macos/Applications
hdiutil create -ov -volname "VexScan" -srcfolder build/macos -format UDZO build/VexScan-macOS.dmg
hdiutil verify build/VexScan-macOS.dmg
