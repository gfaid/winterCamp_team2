#!/usr/bin/env bash
# 설치용 APK를 만들어 dist/에 둔다. ANDROID_HOME에 Android SDK 경로가 있어야 한다.
# 휴대폰용은 arm64다. 에뮬레이터에서 시험할 때는 ARCHS=x86_64로 만든다.
set -euo pipefail

cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?ANDROID_HOME에 Android SDK 경로를 넣어 주세요}"
export ANDROID_HOME NODE_ENV=production

CI=1 npx expo prebuild --platform android --clean --no-install
# 코드 줄이기(R8)는 끈다. 켜려면 휴대폰에서 촬영부터 다시 확인한다.
(cd android && ./gradlew assembleRelease --no-daemon --console=plain \
  -PreactNativeArchitectures="${ARCHS:-arm64-v8a}" -Pandroid.enableMinifyInReleaseBuilds=false)

mkdir -p dist
cp android/app/build/outputs/apk/release/app-release.apk dist/prescription-scan.apk
ls -lh dist/prescription-scan.apk
