#!/usr/bin/env bash
# Generates the android/ and ios/ folders and adds the permissions Ivora AI needs.
# Run once from the app/ folder:  bash setup_platforms.sh
set -e

flutter create --org com.ivoraai --project-name ivora_ai --platforms=android,ios .
flutter pub get
rm -f test/widget_test.dart   # template test refers to the counter app

# Our MainActivity: routes live-call audio to the loudspeaker (see native/MainActivity.kt)
KT_DIR=android/app/src/main/kotlin/com/ivoraai/ivora_ai
mkdir -p "$KT_DIR" && cp native/MainActivity.kt "$KT_DIR/MainActivity.kt"
find android/app/src/main/java -name 'MainActivity.java' -delete 2>/dev/null || true

# Newer Android Gradle Plugin rejects 'proguard-android.txt' used by some plugins (e.g. flutter_inappwebview).
PUB_CACHE_DIR="${PUB_CACHE:-$HOME/.pub-cache}"
find "$PUB_CACHE_DIR/hosted" -path '*/android/build.gradle*' -type f 2>/dev/null \
  -exec grep -l "proguard-android.txt" {} + 2>/dev/null \
  | while read -r f; do sed -i.bak "s/proguard-android\.txt/proguard-android-optimize.txt/g" "$f"; echo "✔ patched $f"; done

MANIFEST=android/app/src/main/AndroidManifest.xml
if ! grep -q RECORD_AUDIO "$MANIFEST"; then
  # Insert permissions right after the opening <manifest ...> tag
  perl -0pi -e 's|(<manifest[^>]*>)|$1\n    <uses-permission android:name="android.permission.INTERNET"/>\n    <uses-permission android:name="android.permission.RECORD_AUDIO"/>\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/>\n    <uses-permission android:name="android.permission.WAKE_LOCK"/>\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>\n    <uses-permission android:name="android.permission.VIBRATE"/>|' "$MANIFEST"
  # App name shown under the icon
  perl -pi -e 's|android:label="[^"]*"|android:label="Ivora AI"|' "$MANIFEST"
  echo "✔ Android permissions added"
fi
# Phone speech recognition + text-to-speech (Android 11+ needs these queries)
if ! grep -q 'android.speech.RecognitionService' "$MANIFEST"; then
  perl -0pi -e 's|(<application)|<queries>\n        <intent><action android:name="android.speech.RecognitionService"/></intent>\n        <intent><action android:name="android.intent.action.TTS_SERVICE"/></intent>\n    </queries>\n    $1|' "$MANIFEST"
  echo "✔ speech queries added"
fi
if ! grep -q ScheduledNotificationReceiver "$MANIFEST"; then
  perl -0pi -e 's|</application>|    <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationReceiver" />\n        <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationBootReceiver">\n            <intent-filter>\n                <action android:name="android.intent.action.BOOT_COMPLETED"/>\n                <action android:name="android.intent.action.MY_PACKAGE_REPLACED"/>\n                <action android:name="android.intent.action.QUICKBOOT_POWERON"/>\n            </intent-filter>\n        </receiver>\n    </application>|' "$MANIFEST"
  echo "✔ reminder receivers added"
fi

# Android: minSdk 24 for WebRTC in WebView
GRADLE=android/app/build.gradle.kts
[ -f "$GRADLE" ] || GRADLE=android/app/build.gradle
perl -pi -e 's/minSdk\s*=\s*flutter\.minSdkVersion/minSdk = 24/; s/minSdkVersion\s+flutter\.minSdkVersion/minSdkVersion 24/' "$GRADLE"
echo "✔ minSdk set to 24 in $GRADLE"

# Notifications plugin needs Java 8+ API desugaring
if [[ "$GRADLE" == *.kts ]]; then
  if ! grep -q isCoreLibraryDesugaringEnabled "$GRADLE"; then
    perl -0pi -e 's|compileOptions \{|compileOptions {\n        isCoreLibraryDesugaringEnabled = true|' "$GRADLE"
    printf '\ndependencies {\n    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")\n}\n' >> "$GRADLE"
  fi
else
  if ! grep -q coreLibraryDesugaringEnabled "$GRADLE"; then
    perl -0pi -e 's|compileOptions \{|compileOptions {\n        coreLibraryDesugaringEnabled true|' "$GRADLE"
    printf '\ndependencies {\n    coreLibraryDesugaring "com.android.tools:desugar_jdk_libs:2.1.4"\n}\n' >> "$GRADLE"
  fi
fi
echo "✔ desugaring enabled"

# Firebase (push notifications): only when google-services.json is provided
# (GitHub secret GOOGLE_SERVICES_JSON, or the file committed at app/firebase/google-services.json)
if [ -z "${GOOGLE_SERVICES_JSON:-}" ] && [ -f firebase/google-services.json ]; then
  GOOGLE_SERVICES_JSON="$(cat firebase/google-services.json)"
fi
if [ -n "${GOOGLE_SERVICES_JSON:-}" ]; then
  printf '%s' "$GOOGLE_SERVICES_JSON" > android/app/google-services.json
  SETTINGS=android/settings.gradle.kts
  if [ -f "$SETTINGS" ] && ! grep -q google-services "$SETTINGS"; then
    perl -0pi -e 's|(id\("com.android.application"\)[^\n]*\n)|$1    id("com.google.gms.google-services") version "4.4.2" apply false\n|' "$SETTINGS"
    perl -0pi -e 's|(plugins \{[^}]*)\}|$1    id("com.google.gms.google-services")\n}|' "$GRADLE"
  fi
  echo "✔ Firebase google-services configured"
else
  echo "ℹ GOOGLE_SERVICES_JSON not set — building without Firebase push (local reminders still work)"
fi

# Keep Gradle + Kotlin within the CI machine's memory (the default 8 GB heap can get the build killed)
GP=android/gradle.properties
if [ -f "$GP" ]; then
  sed -i '/^org.gradle.jvmargs=/d;/^kotlin.daemon.jvmargs=/d;/^android.lint/d' "$GP"
  printf '%s\n' 'org.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g -XX:+HeapDumpOnOutOfMemoryError' 'kotlin.daemon.jvmargs=-Xmx2g' >> "$GP"
  echo "✔ Gradle memory limits set"
fi

PLIST=ios/Runner/Info.plist
if ! grep -q NSMicrophoneUsageDescription "$PLIST"; then
  perl -0pi -e 's|<dict>|<dict>\n\t<key>NSMicrophoneUsageDescription</key>\n\t<string>Ivora needs your microphone so you can talk with your AI English coach.</string>\n\t<key>NSPhotoLibraryUsageDescription</key>\n\t<string>Choose a profile photo for your Ivora account.</string>\n\t<key>NSCameraUsageDescription</key>\n\t<string>Take a profile photo for your Ivora account.</string>|' "$PLIST"
  perl -0pi -e 's|(<key>CFBundleDisplayName</key>\s*<string>)[^<]*(</string>)|${1}Ivora AI${2}|' "$PLIST"
  echo "✔ iOS microphone permission added"
fi

echo "NOTE (iOS only): add PERMISSION_MICROPHONE=1 to ios/Podfile — see README step 'iOS extra'."
echo "Done. Now run: flutter run --dart-define=API_BASE_URL=https://your-backend-url"
