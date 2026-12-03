# MediScan Android build

The Android application is a small Java WebView shell around the tested files in `../app`. The same OCR, screening, and composition-matching code is therefore used by the browser and APK builds.

## Build

1. Install JDK 17 or newer and Android SDK platform 36 with build-tools 36.0.0.
2. From this folder, run `gradlew.bat assembleDebug`.
3. The installable debug APK is created at `app/build/outputs/apk/debug/app-debug.apk`.

The repository helper `tools/build_android.ps1` performs the local build after the SDK and Gradle wrapper are available.

## Update check

Set `MEDISCAN_UPDATE_URL` in `gradle.properties` to the raw HTTPS URL of `release/update.json` in the final Git repository. For every release:

1. Increase `versionCode` and `versionName` in `app/build.gradle`.
2. Build and sign the APK with the same signing key.
3. Upload the APK to a GitHub release.
4. Update `release/update.json` with the release APK URL and SHA-256 checksum.

MediScan checks this file at startup. When a higher version code is present, it downloads the APK, verifies the checksum, and asks Android to install it. Android may require the user to allow installs from this source. A Play Store publication should use Play-managed updates instead.
