#!/usr/bin/env bash
# 설치용 APK(arm64)를 만들어 dist/에 둔다. ANDROID_HOME에 Android SDK 경로가 있어야 한다.
set -euo pipefail

cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?ANDROID_HOME에 Android SDK 경로를 넣어 주세요}"
export ANDROID_HOME NODE_ENV=production

CI=1 npx expo prebuild --platform android --clean --no-install
(cd android && ./gradlew assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=arm64-v8a)

mkdir -p dist
cp android/app/build/outputs/apk/release/app-release.apk dist/prescription-scan.apk
ls -lh dist/prescription-scan.apk
