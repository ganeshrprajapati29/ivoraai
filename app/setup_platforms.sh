#!/usr/bin/env bash
# Generates the android/ and ios/ folders and adds the permissions Ivora AI needs.
# Run once from the app/ folder:  bash setup_platforms.sh
set -e

flutter create --org com.ivoraai --project-name ivora_ai --platforms=android,ios .
flutter pub get
rm -f test/widget_test.dart   # template test refers to the counter app

# Newer Android Gradle Plugin rejects 'proguard-android.txt' used by some plugins (e.g. flutter_inappwebview).
PUB_CACHE_DIR="${PUB_CACHE:-$HOME/.pub-cache}"
find "$PUB_CACHE_DIR/hosted" -path '*/android/build.gradle*' -type f 2>/dev/null \
  -exec grep -l "proguard-android.txt" {} + 2>/dev/null \
  | while read -r f; do sed -i.bak "s/proguard-android\.txt/proguard-android-optimize.txt/g" "$f"; echo "✔ patched $f"; done

MANIFEST=android/app/src/main/AndroidManifest.xml
if ! grep -q RECORD_AUDIO "$MANIFEST"; then
  # Insert permissions right after the opening <manifest ...> tag
  perl -0pi -e 's|(<manifest[^>]*>)|$1\n    <uses-permission android:name="android.permission.INTERNET"/>\n    <uses-permission android:name="android.permission.RECORD_AUDIO"/>\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/>\n    <uses-permission android:name="android.permission.WAKE_LOCK"/>|' "$MANIFEST"
  # App name shown under the icon
  perl -pi -e 's|android:label="[^"]*"|android:label="Ivora AI"|' "$MANIFEST"
  echo "✔ Android permissions added"
fi

# Android: minSdk 24 for WebRTC in WebView
GRADLE=android/app/build.gradle.kts
[ -f "$GRADLE" ] || GRADLE=android/app/build.gradle
perl -pi -e 's/minSdk\s*=\s*flutter\.minSdkVersion/minSdk = 24/; s/minSdkVersion\s+flutter\.minSdkVersion/minSdkVersion 24/' "$GRADLE"
echo "✔ minSdk set to 24 in $GRADLE"

PLIST=ios/Runner/Info.plist
if ! grep -q NSMicrophoneUsageDescription "$PLIST"; then
  perl -0pi -e 's|<dict>|<dict>\n\t<key>NSMicrophoneUsageDescription</key>\n\t<string>Ivora needs your microphone so you can talk with your AI English coach.</string>\n\t<key>NSPhotoLibraryUsageDescription</key>\n\t<string>Choose a profile photo for your Ivora account.</string>\n\t<key>NSCameraUsageDescription</key>\n\t<string>Take a profile photo for your Ivora account.</string>|' "$PLIST"
  perl -0pi -e 's|(<key>CFBundleDisplayName</key>\s*<string>)[^<]*(</string>)|${1}Ivora AI${2}|' "$PLIST"
  echo "✔ iOS microphone permission added"
fi

echo "NOTE (iOS only): add PERMISSION_MICROPHONE=1 to ios/Podfile — see README step 'iOS extra'."
echo "Done. Now run: flutter run --dart-define=API_BASE_URL=https://your-backend-url"
