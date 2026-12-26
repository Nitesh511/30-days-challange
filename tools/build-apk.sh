#!/usr/bin/env bash
# Builds the Android app file on this laptop. Nothing is sent anywhere.
# bash tools/build-apk.sh [workers] [arch]     arch: arm64-v8a (phones, the normal one) or x86_64 (the virtual phone on this laptop)
set -euo pipefail
source /data/android-tools/env.sh
cd "$(dirname "$0")/.."
npx expo prebuild -p android --no-install
cd android
props=gradle.properties
sed -i '/^org.gradle.jvmargs=/d; /^org.gradle.parallel=/d; /^org.gradle.workers.max=/d' $props
printf '\norg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=768m\norg.gradle.parallel=false\norg.gradle.workers.max=%s\n' "${1:-3}" >> $props
CMAKE_BUILD_PARALLEL_LEVEL=${1:-3} nice -n 12 ./gradlew assembleRelease --console=plain -PreactNativeArchitectures="${2:-arm64-v8a}"
mkdir -p ../out
cp app/build/outputs/apk/release/app-release.apk "../out/30-days-${2:-arm64-v8a}.apk"
ls -la ../out
