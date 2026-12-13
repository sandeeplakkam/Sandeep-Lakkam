/**
 * Capacitor Native Packaging Configuration for Daily Jobs (iOS App Store & Google Play Store)
 *
 * Usage on your Mac (iOS) or Windows/Mac/Linux (Android):
 *   1. npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
 *   2. npm run build
 *   3. npx cap add ios && npx cap add android
 *   4. npx cap sync
 *   5. npx cap open ios      # Opens Xcode for TestFlight / Apple App Store submission
 *      npx cap open android  # Opens Android Studio for signed .aab Play Store release
 */
export interface DailyJobsCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  server: {
    androidScheme: 'https' | 'http';
    iosScheme?: string;
    cleartext?: boolean;
    url?: string;
    allowNavigation?: string[];
  };
  ios: {
    contentInset: 'automatic' | 'scrollableAxes' | 'never' | 'always';
    allowsLinkPreview: boolean;
    scrollEnabled: boolean;
    backgroundColor: string;
    preferredContentMode: 'mobile' | 'desktop' | 'recommended';
  };
  android: {
    allowMixedContent: boolean;
    captureInput: boolean;
    webContentsDebuggingEnabled: boolean;
    backgroundColor: string;
  };
  plugins: {
    SplashScreen: {
      launchShowDuration: number;
      launchAutoHide: boolean;
      backgroundColor: string;
      androidScaleType: string;
      showSpinner: boolean;
    };
    StatusBar: {
      style: 'DARK' | 'LIGHT';
      backgroundColor: string;
      overlaysWebView: boolean;
    };
  };
}

const PRODUCTION_APP_URL = process.env.CAPACITOR_SERVER_URL?.trim();

const config: DailyJobsCapacitorConfig = {
  appId: 'com.dailyjobs.india',
  appName: 'Daily Jobs',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
    cleartext: false,
    ...(PRODUCTION_APP_URL ? { url: PRODUCTION_APP_URL } : {}),
    allowNavigation: [
      '*.dailyjobs.in',
      '*.run.app',
      'accounts.google.com',
      '*.firebaseapp.com',
      '*.googleapis.com',
      'maps.google.com',
    ],
  },
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: false,
    scrollEnabled: true,
    backgroundColor: '#F7F7F5',
    preferredContentMode: 'mobile',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#F7F7F5',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#F7F7F5',
      androidScaleType: 'CENTER_INSIDE',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0B224B',
      overlaysWebView: false,
    },
  },
};

export default config;
