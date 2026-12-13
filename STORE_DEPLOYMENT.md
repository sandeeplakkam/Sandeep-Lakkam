# Deploying Daily Jobs to Apple App Store & Google Play Store

Daily Jobs is configured as both a **store-grade Progressive Web App (PWA)** and a **Capacitor-ready native hybrid shell** (`com.dailyjobs.india`).

---

## Included Store-Compliance Assets & Endpoints

| Requirement | Status | Location |
|---|---|---|
| Apple App Store 1024×1024 opaque icon | Ready | `public/app-store-icon-1024.png` |
| iOS Safari 180×180 touch icon | Ready | `public/apple-touch-icon.png` |
| Android 192×192 & 512×512 PNG icons | Ready | `public/pwa-192x192.png`, `public/pwa-512x512.png` |
| Android Maskable Icon (safe-zone padded) | Ready | `public/pwa-maskable-512x512.png` |
| Web App Manifest + Offline Service Worker | Ready | Generated via `vite-plugin-pwa` (`/manifest.webmanifest`, `/sw.js`) |
| Public Privacy Policy URL (no login required) | Ready | `GET /privacy-policy` |
| Public Terms of Service URL | Ready | `GET /terms` |
| Public Account & Data Deletion URL (Google Play + Apple 5.1.1(v)) | Ready | `GET /account-deletion` |
| In-App Account & Data Deletion | Ready | `DELETE /api/user/account` + in-app Delete Account control |
| Android Digital Asset Links (TWA / App Links) | Template ready | `/.well-known/assetlinks.json` |
| Apple Universal Links (AASA) | Template ready | `/.well-known/apple-app-site-association` |

---

## Option A: Native Apple App Store & Google Play Store via Capacitor (Recommended)

Because Daily Jobs includes a live Express backend (`/api/*`), point the native shell to your deployed production HTTPS URL via `CAPACITOR_SERVER_URL` (or build locally with `npm run build`).

### 1. Install Capacitor CLI & Platforms (locally on your dev machine)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npm run build
npx cap add ios
npx cap add android
```

### 2. Point to Your Live HTTPS Backend & Sync
```bash
export CAPACITOR_SERVER_URL="https://YOUR-PRODUCTION-DOMAIN.run.app"
npx cap sync
```

### 3. Apple App Store (Xcode on macOS)
```bash
npx cap open ios
```
In Xcode:
1. Set **Bundle Identifier** to `com.dailyjobs.india` and select your **Apple Developer Team**.
2. Drag `public/app-store-icon-1024.png` into `App/Assets.xcassets/AppIcon`.
3. Add required privacy usage strings to `ios/App/App/Info.plist`:
   - `NSLocationWhenInUseUsageDescription`: `"Daily Jobs uses your location only while active to match verified jobs within 5 km and verify 50m–150m site geofence check-ins."`
   - `NSCameraUsageDescription`: `"Daily Jobs uses the camera to capture eKYC face verification and site safety photos."`
   - `NSMicrophoneUsageDescription`: `"Daily Jobs uses the microphone for multilingual voice job search and live voice dispatch."`
4. Update `public/.well-known/apple-app-site-association` with your 10-character Apple Team ID.
5. In App Store Connect, enter:
   - **Privacy Policy URL**: `https://YOUR-DOMAIN/privacy-policy`
   - **Support URL**: `https://YOUR-DOMAIN/terms`
   - **Account Deletion**: Already available in-app and at `https://YOUR-DOMAIN/account-deletion`.
6. Archive (`Product → Archive`) and upload to **TestFlight / App Store Connect**.

> **Apple Guideline 4.8 Note (Sign in with Apple):** Because the app offers third-party Google Sign-In alongside India +91 Phone OTP, Apple reviewers may require **Sign in with Apple** in Firebase Auth before final App Store approval. Enable Apple as a Sign-in provider in the Firebase Console when preparing your iOS binary.

### 4. Google Play Store (Android Studio — Signed `.aab`)
```bash
npx cap open android
```
In Android Studio:
1. Confirm `applicationId "com.dailyjobs.india"` in `android/app/build.gradle`.
2. Verify `android/app/src/main/AndroidManifest.xml` declares `INTERNET`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `CAMERA`, and `RECORD_AUDIO`.
3. Generate launcher icons from `public/pwa-512x512.png` and `public/pwa-maskable-512x512.png` using **Image Asset Studio**.
4. Build a signed Android App Bundle (`Build → Generate Signed Bundle / APK → Android App Bundle`).
5. Upload `.aab` to **Google Play Console**, copy the **App Signing SHA-256 certificate fingerprint**, and paste it into `public/.well-known/assetlinks.json`.
6. In Google Play Console → **App Content → Data Safety**:
   - **Privacy Policy URL**: `https://YOUR-DOMAIN/privacy-policy`
   - **Delete Account URL**: `https://YOUR-DOMAIN/account-deletion`

---

## Option B: Fast Google Play Store Deployment via Trusted Web Activity (TWA / Bubblewrap)

If you want to publish the live web app directly to Google Play without managing an Android project:
```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest="https://YOUR-DOMAIN/manifest.webmanifest"
bubblewrap build
```
Then replace the placeholder fingerprint in `public/.well-known/assetlinks.json` with your Play App Signing SHA-256 fingerprint and upload the generated `app-release-bundle.aab` to Google Play Console.
